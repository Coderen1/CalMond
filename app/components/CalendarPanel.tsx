"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import type { CalendarItem } from "@/app/api/calendar/route";
import type { ParsedIntent } from "@/lib/intent";
import { saveLink, type Link } from "@/lib/links";
import { STATUS_META, type Payment } from "@/lib/payments";
import Countdown from "./Countdown";
import ScheduleButton, { EXPIRY_WINDOW_SEC } from "./ScheduleButton";

type ParseState = { loading?: boolean; error?: string; intent?: ParsedIntent };

export const fmt = (iso: string | number) =>
  new Date(iso).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });

type Props = {
  events: CalendarItem[] | undefined;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  links: Record<string, Link>;
  paymentsById: Map<string, Payment>;
  selectedId: string | null;
  onScheduled: () => void;
};

export default function CalendarPanel({
  events,
  loading,
  error,
  onRefresh,
  links,
  paymentsById,
  selectedId,
  onScheduled,
}: Props) {
  const [parsed, setParsed] = useState<Record<string, ParseState>>({});

  async function parse(ev: CalendarItem) {
    setParsed((p) => ({ ...p, [ev.id]: { loading: true } }));
    try {
      const text = [ev.summary, ev.description].filter(Boolean).join("\n");
      const r = await fetch("/api/parse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, eventStart: ev.start }),
      });
      const j = await r.json();
      setParsed((p) => ({ ...p, [ev.id]: r.ok ? { intent: j } : { error: j.error ?? "Hata" } }));
    } catch (e) {
      setParsed((p) => ({ ...p, [ev.id]: { error: String(e) } }));
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Takvim etkinlikleri</h2>
          <p className="text-sm text-zinc-400">Önümüzdeki 14 gün, sadece senin oluşturduğun etkinlikler.</p>
        </div>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="rounded-lg border border-violet-500/40 px-3 py-1.5 text-xs text-violet-200 hover:bg-violet-500/10 disabled:opacity-60"
        >
          {loading ? "Taranıyor…" : "Takvimi tara"}
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {events && events.length === 0 && <p className="text-sm text-zinc-500">Önümüzdeki 14 günde etkinlik yok.</p>}

      <ul className="space-y-3">
        {events?.map((ev, i) => {
          const st = parsed[ev.id];
          const link = links[ev.id];
          const payment = link ? paymentsById.get(link.paymentId) : undefined;
          const meta = payment ? STATUS_META[payment.status] : undefined;
          return (
            <motion.li
              key={ev.id}
              id={`ev-${ev.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.04 }}
              className={`rounded-2xl border bg-zinc-900/60 p-4 transition-colors ${
                selectedId === ev.id ? "border-violet-400 ring-1 ring-violet-400/50" : "border-zinc-800"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-medium">{ev.summary || "(başlıksız)"}</div>
                  <div className="text-sm text-zinc-400">
                    {fmt(ev.start)} · <Countdown to={ev.start} />
                  </div>
                </div>
                {link ? (
                  <StatusText color={meta?.color ?? STATUS_META[0].color} label={meta?.label ?? "Planlandı"} />
                ) : (
                  <button
                    onClick={() => parse(ev)}
                    disabled={st?.loading}
                    className="shrink-0 rounded-lg border border-violet-500/40 px-3 py-1.5 text-sm text-violet-200 hover:bg-violet-500/10 disabled:opacity-60"
                  >
                    {st?.loading ? "Analiz ediliyor…" : "AI ile analiz et"}
                  </button>
                )}
              </div>

              {!link && st?.error && <p className="mt-3 text-sm text-red-400">{st.error}</p>}
              {!link && st?.intent && (
                <IntentCard
                  intent={st.intent}
                  onScheduled={(paymentId, txHash) => {
                    saveLink(ev.id, { paymentId: paymentId.toString(), txHash });
                    onScheduled();
                  }}
                />
              )}
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}

function IntentCard({
  intent,
  onScheduled,
}: {
  intent: ParsedIntent;
  onScheduled: (paymentId: bigint, txHash: `0x${string}`) => void;
}) {
  const rows: [string, React.ReactNode][] = [
    ["Tutar", <span key="a" className="text-base font-semibold text-violet-200">{intent.amount} {intent.token}</span>],
    ["Alıcı", intent.recipient],
    [
      "Adres",
      intent.recipientAddress ? (
        <span className="break-all font-mono text-xs">{intent.recipientAddress}</span>
      ) : (
        <span className="text-amber-400">Adres defterinde yok, işlem yapılamaz</span>
      ),
    ],
    ["Zaman", fmt(intent.executionTime)],
    [
      "Son geçerlilik",
      <span key="exp" className="text-zinc-400">
        {fmt(new Date(intent.executionTime).getTime() + EXPIRY_WINDOW_SEC * 1000)} (çalışmazsa fon geri çekilebilir)
      </span>,
    ],
    ["Tekrarlı", intent.recurring ? "Evet" : "Hayır"],
    ["Gerekli onay", intent.requiredApprovals],
  ];
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      className="mt-4 overflow-hidden rounded-xl border border-violet-500/30 bg-violet-500/5 p-4"
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-zinc-400">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <ScheduleButton intent={intent} onScheduled={onScheduled} />
    </motion.div>
  );
}

export function StatusText({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex shrink-0 items-center gap-2 text-sm text-zinc-200">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}
