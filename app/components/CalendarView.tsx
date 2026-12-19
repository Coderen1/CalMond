"use client";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import monarchTheme from "@fullcalendar/react/themes/monarch";
import trLocale from "@fullcalendar/react/locales/tr";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/monarch/theme.css";
import "@fullcalendar/react/themes/monarch/palettes/purple.css";

export type CalEvent = {
  id: string;
  title: string;
  start: string | number;
  end?: string | number;
  color: string;
  /** Tıklanınca seçilecek takvim etkinliği id'si (varsa). */
  calendarId?: string;
  /** Tıklanınca seçilecek ödeme id'si (varsa). */
  paymentId?: string;
};

type Props = {
  events: CalEvent[];
  onSelect: (e: { calendarId?: string; paymentId?: string }) => void;
};

export default function CalendarView({ events, onSelect }: Props) {
  return (
    <div className="monday-cal rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3" data-color-scheme="dark">
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, monarchTheme]}
        locale={trLocale}
        colorScheme="dark"
        initialView="timeGridWeek"
        headerToolbar={{ start: "prev,next today", center: "title", end: "dayGridMonth,timeGridWeek,timeGridDay" }}
        height={560}
        nowIndicator
        allDaySlot={false}
        slotMinTime="07:00:00"
        firstDay={1}
        dayMaxEvents={3}
        eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
        events={events.map((e) => ({
          id: e.id,
          title: e.title,
          start: e.start,
          end: e.end,
          color: e.color,
          contrastColor: "#ffffff",
          extendedProps: { calendarId: e.calendarId, paymentId: e.paymentId },
        }))}
        eventClick={(info) => {
          const p = info.event.extendedProps as { calendarId?: string; paymentId?: string };
          onSelect(p);
        }}
      />
    </div>
  );
}
