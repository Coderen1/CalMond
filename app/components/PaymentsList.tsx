"use client";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { formatEther } from "viem";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { monDayAbi, monDayAddress } from "@/lib/contract";
import { explorerTx, monadTestnet } from "@/lib/chain";
import { nameFor } from "@/lib/addressBook";
import { PaymentStatus, STATUS_META, type Payment } from "@/lib/payments";
import Countdown from "./Countdown";
import { fmt } from "./CalendarPanel";

type Props = {
  payments: Payment[];
  txByPaymentId: Map<string, string>;
  titleByPaymentId: Map<string, string>;
  selectedId: string | null;
  onChanged: () => void;
};

export default function PaymentsList({ payments, txByPaymentId, titleByPaymentId, selectedId, onChanged }: Props) {
  if (payments.length === 0)
    return (
      <p className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
        Henüz zincirde planlanmış ödeme yok. Sağdaki bir etkinliği AI ile analiz edip cüzdanla onayla.
      </p>
    );

  return (
    <ul className="space-y-2">
      {payments.map((p) => {
        const id = p.id.toString();
        const meta = STATUS_META[p.status];
        const due = Number(p.executeAfter) * 1000;
        const tx = txByPaymentId.get(id);
        return (
          <motion.li
            key={id}
            id={`pay-${id}`}
            layout
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-zinc-900/60 px-4 py-3 ${
              selectedId === id ? "border-violet-400 ring-1 ring-violet-400/50" : "border-zinc-800"
            }`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: meta.color }} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">
                {formatEther(p.amount)} MON → {nameFor(p.recipient) ?? `${p.recipient.slice(0, 6)}…${p.recipient.slice(-4)}`}
              </div>
              <div className="truncate text-xs text-zinc-400">
                #{id} · {titleByPaymentId.get(id) ?? fmt(due)}
                {titleByPaymentId.has(id) && ` · ${fmt(due)}`}
              </div>
            </div>
            {p.status === PaymentStatus.Scheduled && (
              <span className="text-xs">
                <Countdown to={new Date(due).toISOString()} />
              </span>
            )}
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${meta.pill}`}>{meta.label}</span>
            {tx && (
              <a href={explorerTx(tx)} target="_blank" rel="noreferrer" className="text-xs text-violet-300 underline">
                Explorer
              </a>
            )}
            {p.status === PaymentStatus.Scheduled && (
              <ActionButton id={p.id} fn="cancelPayment" label="İptal et" onDone={onChanged} />
            )}
            {p.status === PaymentStatus.Expired && (
              <ActionButton id={p.id} fn="withdrawAvailableFunds" label="Fonu geri çek" onDone={onChanged} />
            )}
          </motion.li>
        );
      })}
    </ul>
  );
}

function ActionButton({
  id,
  fn,
  label,
  onDone,
}: {
  id: bigint;
  fn: "cancelPayment" | "withdrawAvailableFunds";
  label: string;
  onDone: () => void;
}) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash, chainId: monadTestnet.id });
  const ok = receipt.data?.status === "success";
  const handled = useRef(false);
  useEffect(() => {
    if (!ok || handled.current) return; // her işlem bir kez
    handled.current = true;
    onDone();
  }, [ok, onDone]);

  const busy = isPending || receipt.isLoading;
  return (
    <span className="flex items-center gap-2">
      <button
        onClick={() =>
          writeContract({ abi: monDayAbi, address: monDayAddress!, functionName: fn, args: [id], chainId: monadTestnet.id })
        }
        disabled={busy || ok}
        className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
      >
        {isPending ? "Cüzdanda…" : receipt.isLoading ? "Onaylanıyor…" : label}
      </button>
      {error && (
        <span className="max-w-40 truncate text-xs text-red-400" title={error.message}>
          {(error as { shortMessage?: string }).shortMessage ?? "Hata"}
        </span>
      )}
    </span>
  );
}
