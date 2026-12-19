import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export type CalendarItem = {
  id: string;
  summary: string;
  description: string;
  start: string;
  end: string;
  htmlLink?: string;
};

type GEvent = {
  id: string;
  summary?: string;
  description?: string;
  htmlLink?: string;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
  organizer?: { self?: boolean };
  creator?: { self?: boolean };
};

export async function GET(req: NextRequest) {
  const token = await getToken({ req });
  if (!token?.accessToken) return Response.json({ error: "unauthorized" }, { status: 401 });

  const now = Date.now();
  const params = new URLSearchParams({
    timeMin: new Date(now - 24 * 3600e3).toISOString(),
    timeMax: new Date(now + 14 * 24 * 3600e3).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "100",
  });
  const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
    headers: { Authorization: `Bearer ${token.accessToken}` },
    cache: "no-store",
  });
  if (!r.ok) {
    return Response.json({ error: `Google Calendar ${r.status}` }, { status: r.status === 401 ? 401 : 502 });
  }
  const data = (await r.json()) as { items?: GEvent[] };

  const items: CalendarItem[] = (data.items ?? [])
    // Güvenlik: sadece kullanıcının kendi oluşturduğu etkinlikler işlem olabilir.
    // Dışarıdan gelen davetler otomatik finansal yetki oluşturamaz.
    .filter((e) => e.organizer?.self === true || e.creator?.self === true)
    .filter((e) => e.start?.dateTime) // tüm gün etkinliklerini atla
    .map((e) => ({
      id: e.id,
      summary: e.summary ?? "",
      description: e.description ?? "",
      start: e.start!.dateTime!,
      end: e.end?.dateTime ?? e.start!.dateTime!,
      htmlLink: e.htmlLink,
    }));

  return Response.json({ items });
}
