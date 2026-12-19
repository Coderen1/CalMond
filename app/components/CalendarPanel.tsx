"use client";
import { useState } from "react";
import { useSession } from "next-auth/react";
import type { CalendarItem } from "@/app/api/calendar/route";
import type { ParsedIntent } from "@/lib/intent";
import Countdown from "./Countdown";
import ScheduleButton, { EXPIRY_WINDOW_SEC } from "./ScheduleButton";

type ParseState = { loading?: boolean; error?: string; intent?: ParsedIntent };

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });

export default function CalendarPanel() {
  const { data: session } = useSession();
  const [events, setEvents] = useState<CalendarItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<Record<string, ParseState>>({});

  async function scan() {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/calendar");
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? r.statusText);
      setEvents(j.items);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function parse(ev: CalendarItem) {
    setParsed((p) => ({ ...p, [ev.id]: { loading: true } }));
    const text = [ev.summary, ev.description].filter(Boolean).join("\n");
    const r = await fetch("/api/parse", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, eventStart: ev.start }),
    });
    const j = await r.json();
    setParsed((p) => ({ ...p, [ev.id]: r.ok ? { intent: j } : { error: j.error ?? "Hata" } }));
  }

  if (!session)
    return <p className="text-zinc-400">Takvim etkinliklerini görmek için Google ile giriş yap.</p>;

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <button
          onClick={scan}
          disabled={loading}
          className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium hover:bg-violet-500 disabled:opacity-60"
        >
          {loading ? "Taranıyor…" : "Takvimi tara"}
        </button>
        {error && <span className="text-sm text-red-400">{error}</span>}
      </div>

      {events && events.length === 0 && <p className="text-zinc-500">Yaklaşan etkinlik yok.</p>}

      <ul className="space-y-3">
        {events?.map((ev) => {
          const st = parsed[ev.id];
          return (
            <li key={ev.id} className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-medium">{ev.summary || "(başlıksız)"}</div>
                  <div className="text-sm text-zinc-400">
                    {fmt(ev.start)} · <Countdown to={ev.start} />
                  </div>
                </div>
                <button
                  onClick={() => parse(ev)}
                  disabled={st?.loading}
                  className="shrink-0 rounded-lg border border-violet-500/40 px-3 py-1.5 text-sm text-violet-200 hover:bg-violet-500/10 disabled:opacity-60"
                >
                  {st?.loading ? "Analiz ediliyor…" : "AI ile analiz et"}
                </button>
              </div>

              {st?.error && <p className="mt-3 text-sm text-red-400">{st.error}</p>}
              {st?.intent && <IntentCard intent={st.intent} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function IntentCard({ intent }: { intent: ParsedIntent }) {
  const rows: [string, React.ReactNode][] = [
    ["İşlem", intent.action],
    ["Tutar", `${intent.amount} ${intent.token}`],
    ["Alıcı", intent.recipient],
    [
      "Adres",
      intent.recipientAddress ? (
        <span className="font-mono text-xs">{intent.recipientAddress}</span>
      ) : (
        <span className="text-amber-400">Adres defterinde yok, işlem yapılamaz</span>
      ),
    ],
    ["Zaman", fmt(intent.executionTime)],
    [
      "Son geçerlilik",
      <span key="exp" className="text-zinc-400">
        {fmt(new Date(new Date(intent.executionTime).getTime() + EXPIRY_WINDOW_SEC * 1000).toISOString())}{" "}
        (çalışmazsa fon geri çekilebilir)
      </span>,
    ],
    ["Tekrarlı", intent.recurring ? "Evet" : "Hayır"],
    ["Gerekli onay", intent.requiredApprovals],
  ];
  return (
    <div className="mt-4 rounded-xl border border-violet-500/30 bg-violet-500/5 p-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-zinc-400">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <ScheduleButton intent={intent} />
    </div>
  );
}
