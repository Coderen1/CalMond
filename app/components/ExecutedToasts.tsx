"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { formatEther } from "viem";
import { nameFor } from "@/lib/addressBook";
import { explorerAddress } from "@/lib/chain";
import { PaymentStatus, type Payment } from "@/lib/payments";

type Toast = { id: string; text: string; recipient: string };

/** Planlandı → Gerçekleşti geçişini yakalayıp kısa bir bildirim gösterir. */
export default function ExecutedToasts({ payments }: { payments: Payment[] }) {
  const prev = useRef<Map<string, PaymentStatus> | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const next = new Map(payments.map((p) => [p.id.toString(), p.status]));
    const before = prev.current;
    prev.current = next;
    if (!before) return; // ilk yüklemede eski ödemeler için bildirim yok
    const fresh = payments
      .filter((p) => p.status === PaymentStatus.Executed && before.get(p.id.toString()) === PaymentStatus.Scheduled)
      .map((p) => ({
        id: p.id.toString(),
        recipient: p.recipient,
        text: `${formatEther(p.amount)} MON → ${nameFor(p.recipient) ?? p.recipient.slice(0, 8)} gönderildi`,
      }));
    if (fresh.length === 0) return;
    const ids = new Set(fresh.map((t) => t.id));
    // Zamanlayıcılar bilerek temizlenmiyor: yeniden render bildirimi yarıda kesmesin.
    setTimeout(() => setToasts((t) => [...t.filter((x) => !ids.has(x.id)), ...fresh]), 0);
    setTimeout(() => setToasts((t) => t.filter((x) => !ids.has(x.id))), 8000);
  }, [payments]);

  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col gap-3">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="pointer-events-auto rounded-2xl bg-surface/90 px-5 py-4 shadow-float backdrop-blur-xl"
          >
            <div className="text-sm font-semibold text-ok">Ödeme gerçekleşti</div>
            <div className="mt-1 text-sm">{t.text}</div>
            <a
              href={explorerAddress(t.recipient)}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-xs text-accent-soft underline"
            >
              Alıcıyı Explorer&apos;da gör
            </a>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
