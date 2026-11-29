import type { CalendarEvent, EventRecurrence } from "@/lib/types/records";

const KEY = "pou-gcal-links-v1";

export type GoogleEventLink = {
  calendarId: string;
  eventId: string;
};

function loadMap(): Record<string, GoogleEventLink> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, GoogleEventLink>) : {};
  } catch {
    return {};
  }
}

export function rememberGoogleLink(localId: string, link: GoogleEventLink) {
  if (typeof window === "undefined") return;
  const map = loadMap();
  map[localId] = link;
  localStorage.setItem(KEY, JSON.stringify(map));
}

export function forgetGoogleLink(localId: string) {
  if (typeof window === "undefined") return;
  const map = loadMap();
  delete map[localId];
  localStorage.setItem(KEY, JSON.stringify(map));
}

export function googleEventId(calendarId: string, eventId: string) {
  return `gcal~${encodeURIComponent(calendarId)}~${encodeURIComponent(eventId)}`;
}

export function parseGoogleEventId(id: string): GoogleEventLink | null {
  if (!id.startsWith("gcal~")) return null;
  const rest = id.slice(5);
  const split = rest.indexOf("~");
  if (split < 0) return null;
  try {
    return {
      calendarId: decodeURIComponent(rest.slice(0, split)),
      eventId: decodeURIComponent(rest.slice(split + 1)),
    };
  } catch {
    return null;
  }
}

export function googleLinkFor(event: CalendarEvent): GoogleEventLink | null {
  if (event.googleCalendarId && event.googleEventId) {
    return { calendarId: event.googleCalendarId, eventId: event.googleEventId };
  }
  return parseGoogleEventId(event.id) ?? loadMap()[event.id] ?? null;
}

export function applyGoogleLinks(events: CalendarEvent[]): CalendarEvent[] {
  const map = loadMap();
  return events.map((event) => {
    const link = event.googleEventId
      ? null
      : parseGoogleEventId(event.id) ?? map[event.id];
    if (!link || event.googleEventId) return event;
    return { ...event, googleCalendarId: link.calendarId, googleEventId: link.eventId };
  });
}

export function recurrenceToRrule(recurrence: EventRecurrence | undefined) {
  if (!recurrence || recurrence === "none") return undefined;
  const freq = {
    daily: "DAILY",
    weekly: "WEEKLY",
    monthly: "MONTHLY",
    yearly: "YEARLY",
  }[recurrence];
  return [`RRULE:FREQ=${freq}`];
}

export function rruleToRecurrence(rules: string[] | undefined): EventRecurrence | undefined {
  const rule = rules?.find((line) => line.startsWith("RRULE:"));
  if (!rule) return undefined;
  if (rule.includes("FREQ=DAILY")) return "daily";
  if (rule.includes("FREQ=WEEKLY")) return "weekly";
  if (rule.includes("FREQ=MONTHLY")) return "monthly";
  if (rule.includes("FREQ=YEARLY")) return "yearly";
  return undefined;
}
