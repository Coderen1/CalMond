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
import { walletErrorText } from "@/lib/errors";
import { ArrowUpRight, CircleCheck, Fuel, Loader2, Lock, TriangleAlert } from "lucide-react";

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

  const base = "mt-4 rounded-full px-5 py-2.5 text-sm font-medium text-white";
  const disabled = `${base} bg-accent opacity-50`;

  if (!contractReady) return <button disabled className={disabled}>Kontrat deploy bekleniyor…</button>;
  if (!intent.recipientAddress) return <button disabled className={disabled}>Alıcı adresi çözülemedi</button>;
  if (!isConnected) return <button disabled className={disabled}>Önce MetaMask&apos;ı bağla</button>;
  if (chainId !== monadTestnet.id)
    return (
      <button onClick={() => switchChain({ chainId: monadTestnet.id })} className={`${base} bg-warn`}>
        Monad Testnet&apos;e geç
      </button>
    );

  if (hash) {
    return (
      <div className="mt-4 space-y-1 text-sm">
        {receipt.isLoading && (
          <p className="flex items-center gap-2 text-accent">
            <Loader2 size={15} className="animate-spin" /> İşlem zincirde onaylanıyor…
          </p>
        )}
        {receipt.isSuccess && receipt.data.status === "success" && (
          <p className="flex items-center gap-2 font-medium text-ok">
            <CircleCheck size={16} /> Planlandı: fonlar kontratta kilitli.
          </p>
        )}
        {(receipt.isError || receipt.data?.status === "reverted") && (
          <p className="text-danger">İşlem zincirde tamamlanamadı. Bakiyeni ve zamanı kontrol edip tekrar dene.</p>
        )}
        <a href={explorerTx(hash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
          Explorer&apos;da gör <ArrowUpRight size={14} />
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
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
        <Fuel size={13} /> Tahmini ağ ücreti:{" "}
        {fee !== null ? (
          <span className="font-mono text-ink">≈ {Number(formatEther(fee)).toPrecision(3)} MON</span>
        ) : gas.error ? (
          <span className="text-danger" title={gas.error.message}>
            hesaplanamadı. {walletErrorText(gas.error)}
          </span>
        ) : (
          "hesaplanıyor…"
        )}
      </p>
      {isPast && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-warn">
          <TriangleAlert size={13} /> Bu zaman geçmiş: onaylarsan executor ödemeyi hemen gerçekleştirir.
        </p>
      )}
      <button
        onClick={submit}
        disabled={isPending}
        className={`${base} flex items-center gap-2 bg-accent shadow-sm hover:bg-accent-hover hover:shadow-md disabled:opacity-60`}
      >
        {isPending ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
        {isPending ? "Cüzdanda onay bekleniyor…" : `Cüzdanla onayla ve ${intent.amount} MON kilitle`}
      </button>
      {error && (
        <p className="mt-2 text-xs text-danger" title={error.message}>
          {walletErrorText(error)}{" "}
          <button onClick={() => reset()} className="font-medium underline">Tekrar dene</button>
        </p>
      )}
    </div>
  );
}
