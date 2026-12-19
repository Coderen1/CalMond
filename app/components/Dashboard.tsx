"use client";
import { useCallback, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import type { CalendarItem } from "@/app/api/calendar/route";
import { contractReady } from "@/lib/contract";
import { useLinks } from "@/lib/links";
import { PaymentStatus, STATUS_META, usePayments, type Payment } from "@/lib/payments";
import { nameFor } from "@/lib/addressBook";
import CalendarPanel, { fmt } from "./CalendarPanel";
import Countdown from "./Countdown";
import CalendarView, { type CalEvent } from "./CalendarView";
import PaymentsList from "./PaymentsList";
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
  if (!r.ok) throw new HttpError(r.status, j.error ?? r.statusText);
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
          Takviminiz, <span className="text-violet-400">zincirde.</span>
        </h2>
        <p className="mt-4 text-zinc-400">
          Google Takvim&apos;e &ldquo;Cuma 10:00 Ozan&apos;a 5 MON gönder&rdquo; yaz. MonDay etkinliği okur, sen cüzdanınla onaylarsın,
          zamanı gelince Monad üzerinde otomatik çalışır.
        </p>
        <p className="mt-6 text-sm text-zinc-500">Başlamak için sağ üstten Google ile giriş yap ve MetaMask&apos;ı bağla.</p>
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
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-2 text-sm text-amber-300">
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
                <h2 className="text-lg font-semibold">Takvim</h2>
                <p className="text-sm text-zinc-400">Etkinliğin rengi, bağlı ödemenin zincirdeki durumunu gösterir.</p>
              </div>
              <Legend />
            </div>
            <CalendarView events={calEvents} onSelect={onSelect} />
          </section>
          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold">Zincirdeki ödemeler</h2>
              <p className="text-sm text-zinc-400">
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
  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/50 px-6 py-6 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="text-sm text-zinc-400">
            {next ? "Sıradaki ödeme" : lastDone ? "Son gerçekleşen ödeme" : "Henüz planlanmış ödeme yok"}
          </p>
          {p ? (
            <>
              <p className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
                {formatEther(p.amount)} MON <span className="text-zinc-500">→</span> {who}
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                {title ? `${title} · ` : ""}
                {fmt(Number(p.executeAfter) * 1000)}
              </p>
            </>
          ) : (
            <p className="mt-1 max-w-xl text-lg text-zinc-300">
              Google Takvim&apos;e &ldquo;Ozan&apos;a 0.01 MON gönder&rdquo; gibi bir etkinlik ekle, aşağıdan analiz et ve cüzdanınla onayla.
            </p>
          )}
        </div>
        {next ? (
          <div className="text-right">
            <p className="text-sm text-zinc-400">Kalan süre</p>
            <p className="text-4xl font-semibold sm:text-5xl">
              <Countdown to={new Date(Number(next.executeAfter) * 1000).toISOString()} />
            </p>
          </div>
        ) : lastDone ? (
          <p className="flex items-center gap-2 text-lg text-emerald-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Gerçekleşti
          </p>
        ) : null}
      </div>
      <p className="mt-5 border-t border-zinc-800 pt-4 text-sm text-zinc-400">
        <span className="text-zinc-200">{summary.locked} MON</span> kilitli ·{" "}
        <span className="text-zinc-200">{summary.scheduled}</span> planlandı ·{" "}
        <span className="text-zinc-200">{summary.executed}</span> gerçekleşti
        {summary.closed > 0 && (
          <>
            {" "}· <span className="text-zinc-200">{summary.closed}</span> iptal ya da süresi doldu
          </>
        )}
      </p>
    </section>
  );
}

function Legend() {
  const keys = ["calendar", PaymentStatus.Scheduled, PaymentStatus.Executed, PaymentStatus.Cancelled, PaymentStatus.Expired];
  return (
    <div className="flex flex-wrap gap-4 text-xs text-zinc-400">
      {keys.map((k) => (
        <span key={k} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_META[k].color }} />
          {STATUS_META[k].label}
        </span>
      ))}
    </div>
  );
}
