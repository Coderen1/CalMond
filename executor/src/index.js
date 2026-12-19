// MonDay executor: zamanı gelen ödemeler için MonDayCore.executePayment(id) çağırır.
// Kullanıcı fonlarına dokunamaz; alıcı/tutar kontrat tarafından zorlanır. Sadece tetikler.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  fallback,
  formatEther,
  http,
  BaseError,
  ContractFunctionRevertedError,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { monadTestnet } from "viem/chains";

// ---------------------------------------------------------------- config
const sharedDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "shared");
const abi = JSON.parse(readFileSync(join(sharedDir, "MonDayCore.abi.json"), "utf8"));
const addresses = JSON.parse(readFileSync(join(sharedDir, "addresses.json"), "utf8"));

const CONTRACT = process.env.MONDAY_CORE_ADDRESS || addresses.MonDayCore;
// Virgülle ayrılmış liste; ilki hata verir/limit aşılırsa sıradakine geçilir.
// Varsayılan Ankr önde: resmi RPC (20 rps, IP başına) aynı ağdaki app ile paylaşılıp limite takılıyor.
const RPC_URLS = (process.env.MONAD_RPC_URL || "https://rpc.ankr.com/monad_testnet,https://testnet-rpc.monad.xyz")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const PRIVATE_KEY = process.env.EXECUTOR_PRIVATE_KEY;
const POLL_MS = Number(process.env.POLL_INTERVAL_MS || 3000);
const MAX_RETRIES = Number(process.env.MAX_RETRIES || 5);
const EXPLORER = process.env.EXPLORER_URL || "https://testnet.monadvision.com";

if (!CONTRACT) fail("Kontrat adresi yok: shared/addresses.json boş ya da MONDAY_CORE_ADDRESS verilmedi.");
if (!PRIVATE_KEY) fail("EXECUTOR_PRIVATE_KEY yok (.env dosyasına yaz, commit etme).");
if (!abi.length) fail("shared/MonDayCore.abi.json boş. contracts/ içinde `npm run build && npm run export-abi` çalıştır.");

const Status = { Scheduled: 0, PendingApproval: 1, Executed: 2, Cancelled: 3, Expired: 4 };
const STATUS_NAME = Object.fromEntries(Object.entries(Status).map(([k, v]) => [v, k]));

const account = privateKeyToAccount(PRIVATE_KEY);
const transport = fallback(RPC_URLS.map((url) => http(url, { retryCount: 1 })));
const publicClient = createPublicClient({ chain: monadTestnet, transport });
const walletClient = createWalletClient({ chain: monadTestnet, transport, account });
const core = { address: CONTRACT, abi };

// ---------------------------------------------------------------- state
/** id -> { payment, attempts, nextTryAt, inFlight } */
const queue = new Map();
let scannedUpTo = 0n; // bu id'ye kadar (dahil) zincirden okundu

// ---------------------------------------------------------------- logging
function ts() {
  return new Date().toISOString().slice(11, 19);
}
function log(icon, msg) {
  console.log(`[${ts()}] ${icon} ${msg}`);
}
function fail(msg) {
  console.error(`✖ ${msg}`);
  process.exit(1);
}
function describe(p) {
  return `#${p.id} ${formatEther(p.amount)} MON -> ${p.recipient} @ ${new Date(Number(p.executeAfter) * 1000).toLocaleString()}`;
}

// ---------------------------------------------------------------- chain reads
async function readPayment(id) {
  return publicClient.readContract({ ...core, functionName: "getPaymentDetails", args: [id] });
}

function enqueue(p) {
  if (p.status !== Status.Scheduled || queue.has(p.id)) return;
  queue.set(p.id, { payment: p, attempts: 0, nextTryAt: 0, inFlight: false });
  log("📥", `kuyruğa eklendi ${describe(p)}`);
}

/** Restart'ta ve periyodik olarak: yeni id'leri zincirden oku. */
async function syncFromChain() {
  const next = await publicClient.readContract({ ...core, functionName: "nextPaymentId" });
  for (let id = scannedUpTo + 1n; id < next; id++) {
    enqueue(await readPayment(id));
    scannedUpTo = id;
  }
}

// ---------------------------------------------------------------- execution
async function tryExecute(id, entry, now) {
  const p = entry.payment;
  entry.inFlight = true;
  try {
    // Zincirdeki güncel durumu kontrol et (iptal / başkası çalıştırmış olabilir).
    const fresh = await readPayment(id);
    if (fresh.status !== Status.Scheduled) {
      log("⏭️", `#${id} artık ${STATUS_NAME[fresh.status]}, kuyruktan çıkarıldı`);
      queue.delete(id);
      return;
    }

    // Simülasyon: revert edecekse işlem göndermeden yakala.
    const { request } = await publicClient.simulateContract({
      ...core,
      functionName: "executePayment",
      args: [id],
      account,
    });
    // Monad'da ücret gas LIMIT üzerinden alınır -> tahmini %20 payla sınırla.
    const estimate = await publicClient.estimateContractGas({ ...core, functionName: "executePayment", args: [id], account });
    const gas = (estimate * 120n) / 100n;

    log("🚀", `çalıştırılıyor ${describe(p)} (gas limit ${gas})`);
    const hash = await walletClient.writeContract({ ...request, gas });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });

    if (receipt.status === "success") {
      log("✅", `#${id} gönderildi · ${EXPLORER}/tx/${hash}`);
      queue.delete(id);
    } else {
      throw new Error(`işlem revert etti: ${hash}`);
    }
  } catch (err) {
    const reason = revertName(err);
    if (reason === "NotScheduled" || reason === "PaymentHasExpired") {
      log("⏭️", `#${id} çalıştırılamaz (${reason}), kuyruktan çıkarıldı`);
      queue.delete(id);
      return;
    }
    entry.attempts++;
    if (entry.attempts >= MAX_RETRIES) {
      log("🛑", `#${id} ${MAX_RETRIES} denemede başarısız, bırakıldı: ${reason ?? shortMsg(err)}`);
      queue.delete(id);
      return;
    }
    const backoff = Math.min(60, 2 ** entry.attempts) * 1000;
    entry.nextTryAt = Date.now() + backoff;
    log("⚠️", `#${id} deneme ${entry.attempts}/${MAX_RETRIES} başarısız (${reason ?? shortMsg(err)}), ${backoff / 1000}s sonra tekrar`);
  } finally {
    entry.inFlight = false;
  }
}

function revertName(err) {
  if (err instanceof BaseError) {
    const r = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (r instanceof ContractFunctionRevertedError) return r.data?.errorName;
  }
  return undefined;
}
function shortMsg(err) {
  return (err?.shortMessage || err?.message || String(err)).split("\n")[0];
}

async function tick() {
  try {
    await syncFromChain();
    const block = await publicClient.getBlock();
    const now = block.timestamp; // zincir zamanı, yerel saat değil

    for (const [id, entry] of queue) {
      const p = entry.payment;
      if (entry.inFlight || Date.now() < entry.nextTryAt) continue;
      if (now >= p.expiresAt) {
        log("⌛", `#${id} süresi doldu, kuyruktan çıkarıldı (sahibi withdrawAvailableFunds ile geri alabilir)`);
        queue.delete(id);
        continue;
      }
      if (now >= p.executeAfter) await tryExecute(id, entry, now);
    }
  } catch (err) {
    log("⚠️", `tur hatası: ${shortMsg(err)}`);
  } finally {
    setTimeout(tick, POLL_MS);
  }
}

// ---------------------------------------------------------------- main
async function main() {
  const chainId = await publicClient.getChainId();
  if (chainId !== monadTestnet.id) fail(`Yanlış ağ: chainId ${chainId}, beklenen ${monadTestnet.id}`);
  const balance = await publicClient.getBalance({ address: account.address });

  console.log("──────────────── MonDay Executor ────────────────");
  log("🔗", `RPC ${RPC_URLS.join(" → ")} (chainId ${chainId})`);
  log("📄", `MonDayCore ${CONTRACT}`);
  log("👛", `executor ${account.address} · bakiye ${formatEther(balance)} MON`);
  if (balance === 0n) log("⚠️", "executor cüzdanında MON yok, gas ödenemez (faucet.monad.xyz)");

  await syncFromChain();
  log("🔄", `zincirden yüklendi: ${queue.size} bekleyen ödeme`);

  // Anlık bildirim için tüm eventleri TEK filtreyle dinle (RPC limitini korumak için);
  // kaçan olursa periyodik sync zaten yakalar.
  publicClient.watchContractEvent({
    ...core,
    pollingInterval: POLL_MS,
    onLogs: (logs) => {
      for (const l of logs) {
        if (l.eventName === "PaymentScheduled") {
          log("🔔", `PaymentScheduled #${l.args.id} (${formatEther(l.args.amount)} MON)`);
        } else if (l.eventName === "PaymentCancelled" || l.eventName === "PaymentExecuted") {
          if (queue.delete(l.args.id)) log("🔔", `${l.eventName} #${l.args.id}, kuyruktan çıkarıldı`);
        }
      }
    },
    onError: (err) => log("⚠️", `event dinleme hatası: ${shortMsg(err)}`),
  });

  tick();
}

main().catch((err) => fail(shortMsg(err)));
