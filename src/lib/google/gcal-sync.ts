import type { CalendarEvent, EventRecurrence } from "@/lib/types/records";
import {
  googleEventId,
  recurrenceToRrule,
  rruleToRecurrence,
  type GoogleEventLink,
} from "@/lib/calendar-google-links";

type GCalList = {
  id: string;
  summary?: string;
  primary?: boolean;
  selected?: boolean;
  accessRole?: string;
};

type GCalEvent = {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  status?: string;
  created?: string;
  updated?: string;
  recurrence?: string[];
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  attendees?: { email?: string; displayName?: string }[];
  reminders?: { overrides?: { minutes?: number }[] };
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: { entryPointType?: string; uri?: string }[];
  };
};

function conferenceUrl(item: GCalEvent): string | undefined {
  const points = item.conferenceData?.entryPoints ?? [];
  const video =
    points.find((point) => point.entryPointType === "video" && point.uri)?.uri ??
    points.find((point) => point.uri && /zoom\.(us|com)|meet\.google\.com/i.test(point.uri))
      ?.uri ??
    item.hangoutLink;
  const url = video?.trim();
  return url || undefined;
}

function googleBody(event: CalendarEvent) {
  const allDay = event.allDay;
  const startDate = event.startAt.slice(0, 10);
  let endDate = event.endAt.slice(0, 10);
  if (allDay && endDate <= startDate) {
    const next = new Date(`${startDate}T12:00:00`);
    next.setDate(next.getDate() + 1);
    endDate = next.toISOString().slice(0, 10);
  }
  return {
    summary: event.title,
    description: event.description,
    location: event.location,
    start: allDay ? { date: startDate } : { dateTime: event.startAt },
    end: allDay ? { date: endDate } : { dateTime: event.endAt },
    recurrence: recurrenceToRrule(event.recurrence),
    attendees: event.attendees?.map((person) => ({
      email: person.email,
      displayName: person.name,
    })),
    reminders: event.reminderMinutes
      ? { useDefault: false, overrides: [{ method: "popup", minutes: event.reminderMinutes }] }
      : undefined,
  };
}

async function googleFetch(accessToken: string, url: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 204) return { ok: true as const, data: null };
  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string; status?: string };
  };
  if (!res.ok) {
    const message = data.error?.message ?? `Calendar request failed (${res.status})`;
    const reconnect = res.status === 403;
    return { ok: false as const, message, reconnect };
  }
  return { ok: true as const, data };
}

export async function listWritableCalendars(accessToken: string) {
  const result = await googleFetch(
    accessToken,
    "https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=20",
  );
  if (!result.ok) return result;
  const items = ((result.data as { items?: GCalList[] } | null)?.items ?? []).filter(
    (calendar) =>
      calendar.selected !== false &&
      (calendar.accessRole === "owner" || calendar.accessRole === "writer"),
  );
  const calendars = items.length ? items.slice(0, 6) : [{ id: "primary", summary: "Calendar", primary: true }];
  return { ok: true as const, calendars };
}

function toLocalEvent(
  workspaceId: string,
  calendar: GCalList,
  item: GCalEvent,
): CalendarEvent | null {
  if (item.status === "cancelled" || !item.id || !item.start) return null;
  const allDay = Boolean(item.start.date && !item.start.dateTime);
  const startAt = allDay ? `${item.start.date}T00:00:00.000Z` : item.start.dateTime;
  const endAt = allDay ? `${item.end?.date ?? item.start.date}T00:00:00.000Z` : item.end?.dateTime;
  if (!startAt || !endAt) return null;
  const calendarId = calendar.id;
  return {
    id: googleEventId(calendarId, item.id),
    workspaceId,
    title: item.summary?.trim() || "(No title)",
    description: item.description,
    location: item.location,
    meetingUrl: conferenceUrl(item),
    startAt,
    endAt,
    allDay,
    calendarLabel: calendar.summary || "Google Calendar",
    recurrence: rruleToRecurrence(item.recurrence) as EventRecurrence | undefined,
    reminderMinutes: item.reminders?.overrides?.find((item) => item.minutes)?.minutes,
    attendees: item.attendees
      ?.filter((person) => person.email)
      .map((person) => ({ email: person.email!, name: person.displayName })),
    googleCalendarId: calendarId,
    googleEventId: item.id,
    createdAt: item.created ?? new Date().toISOString(),
    updatedAt: item.updated ?? new Date().toISOString(),
  };
}

export async function pullGoogleEvents(accessToken: string, workspaceId: string) {
  const listed = await listWritableCalendars(accessToken);
  const calendars = listed.ok
    ? listed.calendars.some((calendar) => calendar.primary || calendar.id === "primary")
      ? listed.calendars
      : [{ id: "primary", summary: "Calendar", primary: true }, ...listed.calendars]
    : [{ id: "primary", summary: "Calendar", primary: true }];
  const timeMin = new Date(Date.now() - 60 * 86400000).toISOString();
  const timeMax = new Date(Date.now() + 365 * 86400000).toISOString();
  const events: CalendarEvent[] = [];
  for (const calendar of calendars) {
    let pageToken = "";
    for (let page = 0; page < 4; page++) {
      const url = new URL(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events`,
      );
      url.searchParams.set("singleEvents", "true");
      url.searchParams.set("orderBy", "startTime");
      url.searchParams.set("timeMin", timeMin);
      url.searchParams.set("timeMax", timeMax);
      url.searchParams.set("maxResults", "100");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      const result = await googleFetch(accessToken, url.toString());
      if (!result.ok) return result;
      const body = result.data as { items?: GCalEvent[]; nextPageToken?: string } | null;
      for (const item of body?.items ?? []) {
        const local = toLocalEvent(workspaceId, calendar, item);
        if (local) events.push(local);
      }
      pageToken = body?.nextPageToken ?? "";
      if (!pageToken) break;
    }
  }
  return { ok: true as const, events };
}

export async function pushGoogleEvent(
  accessToken: string,
  event: CalendarEvent,
  link: GoogleEventLink | null,
) {
  const calendarId = link?.calendarId || event.googleCalendarId || "primary";
  const existingId = link?.eventId || event.googleEventId;
  const url = existingId
    ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(existingId)}`
    : `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
  const result = await googleFetch(accessToken, url, {
    method: existingId ? "PATCH" : "POST",
    body: JSON.stringify(googleBody(event)),
  });
  if (!result.ok) return result;
  const saved = result.data as GCalEvent | null;
  if (!saved?.id) return { ok: false as const, message: "Calendar did not return an event", reconnect: false };
  return {
    ok: true as const,
    link: { calendarId, eventId: saved.id },
  };
}

export async function deleteGoogleEvent(
  accessToken: string,
  link: { calendarId: string; eventId: string },
) {
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(link.calendarId)}/events/${encodeURIComponent(link.eventId)}`;
  const result = await googleFetch(accessToken, url, { method: "DELETE" });
  if (!result.ok && result.message.includes("404")) return { ok: true as const };
  return result.ok ? { ok: true as const } : result;
}
