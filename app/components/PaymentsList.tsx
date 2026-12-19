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
import { walletErrorText } from "@/lib/errors";
import { ArrowUpRight, Ban, Inbox, Undo2 } from "lucide-react";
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
      <div className="flex flex-col items-center gap-2 rounded-[28px] border border-dashed border-line-strong px-6 py-8 text-center text-sm text-muted">
        <Inbox size={22} className="text-faint" />
        Henüz zincirde planlanmış ödeme yok. Soldaki bir etkinliği AI ile analiz edip cüzdanla onayla.
      </div>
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
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -1 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-surface px-4 py-3.5 shadow-card hover:shadow-md sm:px-5 ${selectedId === id ? "ring-2 ring-accent" : ""}`}
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold"
              style={{ background: `color-mix(in oklab, ${meta.color} 18%, white)`, color: "#073b32" }}
            >
              #{id}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-brand">
                {formatEther(p.amount)} MON → {nameFor(p.recipient) ?? `${p.recipient.slice(0, 6)}…${p.recipient.slice(-4)}`}
              </div>
              <div className="truncate text-xs text-muted">
                {titleByPaymentId.get(id) ?? fmt(due)}
                {titleByPaymentId.has(id) && ` · ${fmt(due)}`}
              </div>
            </div>
            {p.status === PaymentStatus.Scheduled && (
              <span className="text-xs">
                <Countdown to={new Date(due).toISOString()} />
              </span>
            )}
            <span className="flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1 text-xs font-medium text-ink/80">
              <span className="h-2 w-2 rounded-full" style={{ background: meta.color }} />
              {meta.label}
            </span>
            {tx && (
              <a href={explorerTx(tx)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs font-medium text-accent hover:underline">
                Explorer <ArrowUpRight size={13} />
              </a>
            )}
            {p.status === PaymentStatus.Scheduled && (
              <ActionButton id={p.id} fn="cancelPayment" label="İptal et" icon={<Ban size={13} />} onDone={onChanged} />
            )}
            {p.status === PaymentStatus.Expired && (
              <ActionButton id={p.id} fn="withdrawAvailableFunds" label="Fonu geri çek" icon={<Undo2 size={13} />} onDone={onChanged} />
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
  icon,
  onDone,
}: {
  icon: React.ReactNode;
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
        className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-line-strong hover:bg-raised disabled:opacity-50"
      >
        {icon}
        {isPending ? "Cüzdanda…" : receipt.isLoading ? "Onaylanıyor…" : label}
      </button>
      {error && (
        <span className="max-w-56 text-xs text-danger" title={error.message}>
          {walletErrorText(error)}
        </span>
      )}
    </span>
  );
}
