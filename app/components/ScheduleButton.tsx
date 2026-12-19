"use client";
import { useEffect, useRef, useState } from "react";
import {
  useAccount,
  useEstimateGas,
  useGasPrice,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { encodeFunctionData, formatEther, parseEther, parseEventLogs } from "viem";
import type { ParsedIntent } from "@/lib/intent";
import { contractReady, monDayAbi, monDayAddress } from "@/lib/contract";
import { explorerTx, monadTestnet } from "@/lib/chain";

/** Çalışma penceresi: executeAfter'dan sonra bu kadar süre içinde çalışmazsa fon sahibine çekilebilir. */
export const EXPIRY_WINDOW_SEC = 24 * 3600;

/** 0.1 gibi sayıları float gürültüsü olmadan wei'ye çevirir. */
function toWei(amount: number): bigint {
  const s = String(amount);
  return parseEther(s.includes("e") ? amount.toFixed(18) : s);
}

type Props = {
  intent: ParsedIntent;
  /** İşlem onaylanınca zincirdeki ödeme id'si ile çağrılır. */
  onScheduled?: (paymentId: bigint, txHash: `0x${string}`) => void;
};

export default function ScheduleButton({ intent, onScheduled }: Props) {
  const { isConnected, chainId, address } = useAccount();
  const { switchChain } = useSwitchChain();

  const executeAfter = BigInt(Math.floor(new Date(intent.executionTime).getTime() / 1000));
  const args = intent.recipientAddress
    ? ([intent.recipientAddress, executeAfter, executeAfter + BigInt(EXPIRY_WINDOW_SEC)] as const)
    : null;
  const value = toWei(intent.amount);
  const canEstimate = contractReady && !!args && isConnected && chainId === monadTestnet.id;
  // Monad gas limiti üzerinden ücret keser: tahmin ≈ cüzdanın koyacağı limit × gas fiyatı.
  const gas = useEstimateGas({
    to: monDayAddress ?? undefined,
    data: args ? encodeFunctionData({ abi: monDayAbi, functionName: "schedulePayment", args }) : undefined,
    value,
    account: address,
    chainId: monadTestnet.id,
    query: { enabled: canEstimate },
  });
  const gasPrice = useGasPrice({ chainId: monadTestnet.id, query: { enabled: canEstimate } });
  const fee = gas.data && gasPrice.data ? gas.data * gasPrice.data : null;
  const [shownAt] = useState(() => Date.now());
  const isPast = Number(executeAfter) * 1000 <= shownAt;
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash, chainId: monadTestnet.id });

  const receiptData = receipt.data;
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!receiptData || receiptData.status !== "success" || !onScheduled) return;
    if (handled.current === receiptData.transactionHash) return; // her işlem bir kez
    handled.current = receiptData.transactionHash;
    const [log] = parseEventLogs({ abi: monDayAbi, logs: receiptData.logs, eventName: "PaymentScheduled" });
    const id = (log?.args as { id?: bigint } | undefined)?.id;
    if (id !== undefined) onScheduled(id, receiptData.transactionHash);
  }, [receiptData, onScheduled]);

  const base = "mt-4 rounded-xl px-4 py-2 text-sm font-medium";
  const disabled = `${base} bg-violet-600 opacity-50`;

  if (!contractReady) return <button disabled className={disabled}>Kontrat deploy bekleniyor…</button>;
  if (!intent.recipientAddress) return <button disabled className={disabled}>Alıcı adresi çözülemedi</button>;
  if (!isConnected) return <button disabled className={disabled}>Önce MetaMask&apos;ı bağla</button>;
  if (chainId !== monadTestnet.id)
    return (
      <button onClick={() => switchChain({ chainId: monadTestnet.id })} className={`${base} bg-amber-500 text-black`}>
        Monad Testnet&apos;e geç
      </button>
    );

  if (hash) {
    return (
      <div className="mt-4 space-y-1 text-sm">
        {receipt.isLoading && <p className="text-violet-300">İşlem onay bekliyor…</p>}
        {receipt.isSuccess && receipt.data.status === "success" && (
          <p className="text-emerald-400">Planlandı: fonlar kontratta kilitli.</p>
        )}
        {(receipt.isError || receipt.data?.status === "reverted") && (
          <p className="text-red-400">İşlem başarısız oldu.</p>
        )}
        <a href={explorerTx(hash)} target="_blank" rel="noreferrer" className="text-violet-300 underline">
          Explorer&apos;da gör
        </a>
      </div>
    );
  }

  function submit() {
    writeContract({
      abi: monDayAbi,
      address: monDayAddress!,
      functionName: "schedulePayment",
      args: args!,
      value,
      chainId: monadTestnet.id,
    });
  }

  return (
    <div>
      <p className="mt-3 text-xs text-zinc-400">
        Tahmini ağ ücreti:{" "}
        {fee !== null ? (
          <span className="font-mono text-zinc-200">≈ {Number(formatEther(fee)).toPrecision(3)} MON</span>
        ) : gas.error ? (
          <span className="text-red-400">
            hesaplanamadı ({(gas.error as { shortMessage?: string }).shortMessage ?? "işlem başarısız olabilir"})
          </span>
        ) : (
          "hesaplanıyor…"
        )}
      </p>
      {isPast && (
        <p className="mt-1 text-xs text-amber-300">
          Bu zaman geçmiş: onaylarsan executor ödemeyi hemen gerçekleştirir.
        </p>
      )}
      <button
        onClick={submit}
        disabled={isPending}
        className={`${base} bg-violet-600 hover:bg-violet-500 disabled:opacity-60`}
      >
        {isPending ? "Cüzdanda onay bekleniyor…" : `Cüzdanla onayla ve ${intent.amount} MON kilitle`}
      </button>
      {error && (
        <p className="mt-2 text-xs text-red-400">
          {(error as { shortMessage?: string }).shortMessage ?? error.message.slice(0, 160)}{" "}
          <button onClick={() => reset()} className="underline">tekrar dene</button>
        </p>
      )}
    </div>
  );
}
