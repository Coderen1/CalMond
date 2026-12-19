"use client";
import { useCallback, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import type { CalendarItem } from "@/app/api/calendar/route";
import { contractReady } from "@/lib/contract";
import { useLinks } from "@/lib/links";
import { PaymentStatus, STATUS_META, usePayments } from "@/lib/payments";
import CalendarPanel from "./CalendarPanel";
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

  const stats = useMemo(() => {
    const count = (s: PaymentStatus) => payments.filter((p) => p.status === s).length;
    const locked = payments
      .filter((p) => p.status === PaymentStatus.Scheduled)
      .reduce((sum, p) => sum + p.amount, BigInt(0));
    return [
      { label: "Kilitli fon", value: `${Number(formatEther(locked)).toLocaleString("tr-TR", { maximumFractionDigits: 4 })} MON`, color: "#a78bfa" },
      { label: "Planlandı", value: count(PaymentStatus.Scheduled), color: STATUS_META[PaymentStatus.Scheduled].color },
      { label: "Gerçekleşti", value: count(PaymentStatus.Executed), color: STATUS_META[PaymentStatus.Executed].color },
      { label: "İptal / süresi doldu", value: count(PaymentStatus.Cancelled) + count(PaymentStatus.Expired), color: STATUS_META[PaymentStatus.Cancelled].color },
    ];
  }, [payments]);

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
    <div className="space-y-6">
      <ExecutedToasts payments={payments} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{s.value}</div>
          </div>
        ))}
      </div>

      {!contractReady && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-2 text-sm text-amber-300">
          Kontrat adresi henüz yok (shared/addresses.json). Analiz çalışır, cüzdanla onay deploy sonrası açılır.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <CalendarView events={calEvents} onSelect={onSelect} />
          <Legend />
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Zincirdeki ödemeler</h2>
            <PaymentsList
              payments={payments}
              txByPaymentId={txByPaymentId}
              titleByPaymentId={titleByPaymentId}
              selectedId={selected.paymentId ?? null}
              onChanged={refetch}
            />
          </section>
        </div>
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
      </div>
    </div>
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
