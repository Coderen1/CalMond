"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CalendarDays, RefreshCw, Sparkles } from "lucide-react";
import { parseErrorText } from "@/lib/errors";
import type { CalendarItem } from "@/app/api/calendar/route";
import type { ParsedIntent } from "@/lib/intent";
import { saveLink, type Link } from "@/lib/links";
import { PaymentStatus, STATUS_META, type Payment } from "@/lib/payments";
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
      setParsed((p) => ({ ...p, [ev.id]: r.ok ? { intent: j } : { error: parseErrorText(r.status) } }));
    } catch (e) {
      setParsed((p) => ({ ...p, [ev.id]: { error: e instanceof TypeError ? "Bağlantı kurulamadı. Tekrar dene." : parseErrorText(0) } }));
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-brand">
            <CalendarDays size={19} className="text-accent" /> Takvim etkinlikleri
          </h2>
          <p className="text-sm text-muted">Önümüzdeki 14 gün, sadece senin oluşturduğun etkinlikler.</p>
        </div>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-xs font-medium text-brand shadow-card hover:bg-raised disabled:opacity-60"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          {loading ? "Taranıyor…" : "Takvimi tara"}
        </button>
      </div>
      {error && <ErrorNote text={error} />}
      {events && events.length === 0 && <p className="text-sm text-faint">Önümüzdeki 14 günde etkinlik yok.</p>}

      <ul className="space-y-3">
        {events?.map((ev) => {
          const st = parsed[ev.id];
          const link = links[ev.id];
          const payment = link ? paymentsById.get(link.paymentId) : undefined;
          const meta = payment ? STATUS_META[payment.status] : undefined;
          return (
            <motion.li
              key={ev.id}
              id={`ev-${ev.id}`}
              layout="position"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              className={`rounded-3xl bg-surface p-5 shadow-card transition-shadow ${
                selectedId === ev.id ? "ring-2 ring-accent" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-medium text-brand">{ev.summary || "(başlıksız)"}</div>
                  <div className="text-sm text-muted">
                    {fmt(ev.start)} · <Countdown to={ev.start} />
                  </div>
                </div>
                {link ? (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={meta?.label ?? "linked"}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ type: "spring", stiffness: 500, damping: 34 }}
                    >
                      <StatusText color={meta?.color ?? STATUS_META[0].color} label={meta?.label ?? "Planlandı"} />
                    </motion.span>
                  </AnimatePresence>
                ) : (
                  <button
                    onClick={() => parse(ev)}
                    disabled={st?.loading}
                    className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-accent-hover hover:shadow-md disabled:opacity-60"
                  >
                    <Sparkles size={15} className={st?.loading ? "animate-pulse" : ""} />
                    {st?.loading ? "Analiz ediliyor…" : "AI ile analiz et"}
                  </button>
                )}
              </div>

              {(link || st?.intent || st?.loading) && <Flow payment={payment} linked={!!link} analyzed={!!st?.intent} />}

              {!link && st?.error && <div className="mt-3"><ErrorNote text={st.error} /></div>}
              <AnimatePresence initial={false}>
                {!link && st?.intent && (
                  <IntentCard
                    key="intent"
                    intent={st.intent}
                    onScheduled={(paymentId, txHash) => {
                      saveLink(ev.id, { paymentId: paymentId.toString(), txHash });
                      onScheduled();
                    }}
                  />
                )}
              </AnimatePresence>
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
    ["Tutar", <span key="a" className="text-base font-semibold text-accent-soft">{intent.amount} {intent.token}</span>],
    ["Alıcı", intent.recipient],
    [
      "Adres",
      intent.recipientAddress ? (
        <span className="break-all font-mono text-xs">{intent.recipientAddress}</span>
      ) : (
        <span className="text-warn">Adres defterinde yok, işlem yapılamaz</span>
      ),
    ],
    ["Zaman", fmt(intent.executionTime)],
    [
      "Son geçerlilik",
      <span key="exp" className="text-muted">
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
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      className="mt-4 overflow-hidden rounded-2xl border border-line bg-raised p-4"
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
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
    <span className="flex shrink-0 items-center gap-2 text-sm text-ink">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

const STEPS = ["Takvim", "Analiz", "İmza", "Zincirde"] as const;

/** Etkinlik → ödeme akışı: hangi adımda olduğunu tek çizgide gösterir. */
function Flow({ payment, linked, analyzed }: { payment: Payment | undefined; linked: boolean; analyzed: boolean }) {
  const final = payment && payment.status !== PaymentStatus.Scheduled ? payment.status : null;
  const done = final !== null ? 4 : linked ? 3 : analyzed ? 2 : 1;
  const endColor =
    final === PaymentStatus.Cancelled || final === PaymentStatus.Expired
      ? STATUS_META[final].color
      : final === PaymentStatus.Executed
        ? STATUS_META[PaymentStatus.Executed].color
        : "var(--color-accent)";
  const labels = [...STEPS] as string[];
  if (final !== null && final !== PaymentStatus.Executed) labels[3] = STATUS_META[final].label;
  return (
    <div className="mt-4" aria-label={`Adım ${done}/4: ${labels[done - 1]}`}>
      <div className="relative h-1 overflow-hidden rounded-full bg-line">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          initial={false}
          animate={{ width: `${(done / 4) * 100}%`, backgroundColor: endColor }}
          transition={{ type: "spring", stiffness: 140, damping: 22 }}
        />
      </div>
      <ol className="mt-2 grid grid-cols-4 text-xs">
        {labels.map((l, i) => (
          <li
            key={i}
            className={`transition-colors duration-300 ${i < done ? "text-ink" : "text-faint"} ${
              i === 3 ? "text-right" : i > 0 ? "text-center" : ""
            }`}
          >
            {l}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ErrorNote({ text }: { text: string }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-start gap-2 rounded-2xl bg-danger/[0.07] px-3.5 py-2.5 text-sm text-danger"
    >
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      {text}
    </motion.p>
  );
}
