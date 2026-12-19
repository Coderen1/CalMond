"use client";
import { useCallback, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { formatEther } from "viem";
import type { CalendarItem } from "@/app/api/calendar/route";
import { contractReady } from "@/lib/contract";
import { useLinks } from "@/lib/links";
import { PaymentStatus, STATUS_META, usePayments, type Payment } from "@/lib/payments";
import { nameFor } from "@/lib/addressBook";
import { calendarErrorText } from "@/lib/errors";
import CalendarPanel, { fmt } from "./CalendarPanel";
import RollingCountdown from "./RollingCountdown";
import { ArrowRight, CalendarPlus, CalendarRange, CircleCheck, CircleSlash, Clock3, Link2, Lock } from "lucide-react";
import CalendarView, { type CalEvent } from "./CalendarView";
import PaymentsList from "./PaymentsList";
import TrustPanel from "./TrustPanel";
import ExecutedToasts from "./ExecutedToasts";

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function fetchCalendar(): Promise<CalendarItem[]> {
  const r = await fetch("/api/calendar");
  const j = await r.json();
  if (r.status === 401) throw new HttpError(401, "Google oturumunun süresi doldu: çıkış yapıp tekrar giriş yap.");
  if (!r.ok) throw new HttpError(r.status, calendarErrorText(r.status));
  return j.items;
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const cal = useQuery({
    queryKey: ["calendar"],
    queryFn: fetchCalendar,
    enabled: !!session && !session.error,
    retry: (n, e) => !(e instanceof HttpError && e.status === 401) && n < 2,
  });
  const { payments, refetch } = usePayments();
  const links = useLinks();
  const [selected, setSelected] = useState<{ calendarId?: string; paymentId?: string }>({});

  const paymentsById = useMemo(() => new Map(payments.map((p) => [p.id.toString(), p])), [payments]);

  const { calEvents, txByPaymentId, titleByPaymentId } = useMemo(() => {
    const tx = new Map<string, string>();
    const titles = new Map<string, string>();
    const linkedEvent = new Map<string, string>();
    for (const [eventId, l] of Object.entries(links)) {
      tx.set(l.paymentId, l.txHash);
      linkedEvent.set(l.paymentId, eventId);
    }
    const out: CalEvent[] = [];
    for (const ev of cal.data ?? []) {
      const pid = links[ev.id]?.paymentId;
      const p = pid ? paymentsById.get(pid) : undefined;
      if (pid) titles.set(pid, ev.summary);
      out.push({
        id: `cal-${ev.id}`,
        title: ev.summary || "(başlıksız)",
        start: ev.start,
        end: ev.end,
        color: p ? STATUS_META[p.status].color : pid ? STATUS_META[PaymentStatus.Scheduled].color : STATUS_META.calendar.color,
        calendarId: ev.id,
        paymentId: pid,
      });
    }
    // Takvimde karşılığı görünmeyen zincir ödemeleri de göster.
    const shown = new Set((cal.data ?? []).map((e) => e.id));
    for (const p of payments) {
      const id = p.id.toString();
      const ev = linkedEvent.get(id);
      if (ev && shown.has(ev)) continue;
      const start = Number(p.executeAfter) * 1000;
      out.push({
        id: `pay-${id}`,
        title: `${formatEther(p.amount)} MON`,
        start,
        end: start + 30 * 60 * 1000,
        color: STATUS_META[p.status].color,
        paymentId: id,
      });
    }
    return { calEvents: out, txByPaymentId: tx, titleByPaymentId: titles };
  }, [cal.data, links, payments, paymentsById]);

  const summary = useMemo(() => {
    const count = (st: PaymentStatus) => payments.filter((p) => p.status === st).length;
    const locked = payments
      .filter((p) => p.status === PaymentStatus.Scheduled)
      .reduce((sum, p) => sum + p.amount, BigInt(0));
    return {
      locked: Number(formatEther(locked)).toLocaleString("tr-TR", { maximumFractionDigits: 4 }),
      scheduled: count(PaymentStatus.Scheduled),
      executed: count(PaymentStatus.Executed),
      closed: count(PaymentStatus.Cancelled) + count(PaymentStatus.Expired),
    };
  }, [payments]);

  const next = payments.find((p) => p.status === PaymentStatus.Scheduled);
  const lastDone = [...payments].reverse().find((p) => p.status === PaymentStatus.Executed);

  const onSelect = useCallback((s: { calendarId?: string; paymentId?: string }) => {
    setSelected(s);
    const el = document.getElementById(s.calendarId ? `ev-${s.calendarId}` : `pay-${s.paymentId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  if (status === "loading") return null;
  if (!session)
    return (
      <div className="mx-auto mt-24 max-w-lg text-center">
        <h2 className="text-3xl font-semibold">
          Takviminiz, <span className="text-accent">zincirde.</span>
        </h2>
        <p className="mt-4 text-muted">
          Google Takvim&apos;e &ldquo;Cuma 10:00 Ozan&apos;a 5 MON gönder&rdquo; yaz. MonDay etkinliği okur, sen cüzdanınla onaylarsın,
          zamanı gelince Monad üzerinde otomatik çalışır.
        </p>
        <p className="mt-6 text-sm text-faint">Başlamak için sağ üstten Google ile giriş yap ve MetaMask&apos;ı bağla.</p>
      </div>
    );

  return (
    <div className="space-y-8">
      <ExecutedToasts payments={payments} />

      <NextUp
        next={next}
        lastDone={lastDone}
        title={next ? titleByPaymentId.get(next.id.toString()) : lastDone ? titleByPaymentId.get(lastDone.id.toString()) : undefined}
        summary={summary}
      />

      {!contractReady && (
        <p className="rounded-2xl bg-warn/10 px-4 py-2.5 text-sm text-warn">
          Kontrat adresi henüz yok (shared/addresses.json). Analiz çalışır, cüzdanla onay deploy sonrası açılır.
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[420px_minmax(0,1fr)]">
        <CalendarPanel
          events={cal.data}
          loading={cal.isFetching}
          error={
            session.error
              ? "Google oturumunun süresi doldu: çıkış yapıp tekrar giriş yap."
              : cal.error
                ? String(cal.error.message)
                : null
          }
          onRefresh={() => cal.refetch()}
          links={links}
          paymentsById={paymentsById}
          selectedId={selected.calendarId ?? null}
          onScheduled={refetch}
        />
        <div className="min-w-0 space-y-8">
          <section className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold text-brand">
                  <CalendarRange size={19} className="text-accent" /> Takvim
                </h2>
                <p className="text-sm text-muted">Etkinliğin rengi, bağlı ödemenin zincirdeki durumunu gösterir.</p>
              </div>
              <Legend />
            </div>
            <CalendarView events={calEvents} onSelect={onSelect} />
          </section>
          <section className="space-y-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-brand">
                <Link2 size={19} className="text-accent" /> Zincirdeki ödemeler
              </h2>
              <p className="text-sm text-muted">
                Cüzdanınla kilitlediğin ödemeler. Zamanı gelmeden iptal edebilirsin; çalışmazsa süre dolunca geri çekersin.
              </p>
            </div>
            <PaymentsList
              payments={payments}
              txByPaymentId={txByPaymentId}
              titleByPaymentId={titleByPaymentId}
              selectedId={selected.paymentId ?? null}
              onChanged={refetch}
            />
          </section>
        </div>
      </div>

      <TrustPanel />
    </div>
  );
}

function NextUp({
  next,
  lastDone,
  title,
  summary,
}: {
  next: Payment | undefined;
  lastDone: Payment | undefined;
  title: string | undefined;
  summary: { locked: string; scheduled: number; executed: number; closed: number };
}) {
  const p = next ?? lastDone;
  const who = p ? (nameFor(p.recipient) ?? `${p.recipient.slice(0, 6)}…${p.recipient.slice(-4)}`) : null;
  const stateKey = p ? `${p.id}-${p.status}` : "empty";
  const stats = [
    { icon: Lock, label: "Kilitli", value: `${summary.locked} MON` },
    { icon: Clock3, label: "Planlandı", value: summary.scheduled },
    { icon: CircleCheck, label: "Gerçekleşti", value: summary.executed },
    ...(summary.closed > 0 ? [{ icon: CircleSlash, label: "İptal / süresi doldu", value: summary.closed }] : []),
  ];
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-brand px-6 py-7 text-white shadow-float sm:px-9 sm:py-9">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-mint/10 blur-3xl"
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={stateKey}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-6"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium text-white/70">
              {next ? <Clock3 size={16} className="text-mint" /> : lastDone ? <CircleCheck size={16} className="text-mint" /> : <CalendarPlus size={16} className="text-mint" />}
              {next ? "Sıradaki ödeme" : lastDone ? "Son gerçekleşen ödeme" : "Henüz planlanmış ödeme yok"}
            </p>
            {p ? (
              <>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                  {formatEther(p.amount)} MON
                  <ArrowRight className="text-mint" size={28} strokeWidth={2.25} />
                  {who}
                </p>
                <p className="mt-2 text-sm text-white/60">
                  {title ? `${title} · ` : ""}
                  {fmt(Number(p.executeAfter) * 1000)}
                </p>
              </>
            ) : (
              <p className="mt-2 max-w-xl text-lg text-white/80">
                Google Takvim&apos;e &ldquo;Ozan&apos;a 0.01 MON gönder&rdquo; gibi bir etkinlik ekle, aşağıdan analiz et ve cüzdanınla onayla.
              </p>
            )}
          </div>
          {next ? (
            <div className="text-left sm:text-right">
              <p className="text-sm font-medium text-white/60">Kalan süre</p>
              <RollingCountdown
                to={new Date(Number(next.executeAfter) * 1000).toISOString()}
                className="mt-1 text-5xl font-semibold text-mint sm:text-6xl"
              />
            </div>
          ) : lastDone ? (
            <motion.p
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-base font-semibold text-brand"
            >
              <CircleCheck size={20} /> Gerçekleşti
            </motion.p>
          ) : null}
        </motion.div>
      </AnimatePresence>
      <div className="relative mt-7 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {stats.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-2 rounded-2xl bg-white/[0.07] px-3.5 py-2 text-sm">
            <Icon size={15} className="text-mint" />
            <span className="text-white/60">{label}</span>
            <span className="ml-auto font-semibold tabular-nums sm:ml-1">{value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Legend() {
  const keys = ["calendar", PaymentStatus.Scheduled, PaymentStatus.Executed, PaymentStatus.Cancelled, PaymentStatus.Expired];
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted">
      {keys.map((k) => (
        <span key={k} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_META[k].color }} />
          {STATUS_META[k].label}
        </span>
      ))}
    </div>
  );
}
