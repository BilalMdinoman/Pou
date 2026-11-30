import {
  forgetGoogleLink,
  googleLinkFor,
  rememberGoogleLink,
} from "@/lib/calendar-google-links";
import type { CalendarEvent } from "@/lib/types/records";

export type CalendarSyncResult =
  | { ok: true; events: CalendarEvent[]; connected: boolean }
  | { ok: false; reconnect: boolean; error: string };

export async function pullGoogleCalendar(workspaceId: string): Promise<CalendarSyncResult> {
  const res = await fetch("/api/calendar/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspaceId, action: "pull" }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    connected?: boolean;
    events?: CalendarEvent[];
    reconnect?: boolean;
    error?: string;
  };
  if (!res.ok || data.ok === false) {
    return {
      ok: false,
      reconnect: Boolean(data.reconnect),
      error: data.error ?? "Calendar sync failed",
    };
  }
  return { ok: true, connected: data.connected !== false, events: data.events ?? [] };
}

export function mergeGoogleEvents(
  existing: CalendarEvent[],
  incoming: CalendarEvent[],
  workspaceId: string,
) {
  const others = existing.filter((event) => event.workspaceId !== workspaceId);
  const mine = existing.filter((event) => event.workspaceId === workspaceId);
  const byGoogle = new Map<string, CalendarEvent>();
  for (const event of mine) {
    const link = googleLinkFor(event);
    if (link) byGoogle.set(`${link.calendarId}\n${link.eventId}`, event);
  }
  const used = new Set<string>();
  const merged: CalendarEvent[] = [];
  for (const event of incoming) {
    const key = `${event.googleCalendarId}\n${event.googleEventId}`;
    const prev = byGoogle.get(key);
    if (prev) {
      used.add(prev.id);
      const localNewer = !prev.id.startsWith("gcal~") && prev.updatedAt > event.updatedAt;
      merged.push(
        localNewer
          ? {
              ...prev,
              meetingUrl: event.meetingUrl ?? prev.meetingUrl,
              googleCalendarId: event.googleCalendarId,
              googleEventId: event.googleEventId,
            }
          : { ...event, id: prev.id, createdAt: prev.createdAt },
      );
      if (event.googleCalendarId && event.googleEventId) {
        rememberGoogleLink(prev.id, {
          calendarId: event.googleCalendarId,
          eventId: event.googleEventId,
        });
      }
    } else {
      merged.push(event);
    }
  }
  for (const event of mine) {
    if (used.has(event.id)) continue;
    if (event.id.startsWith("gcal~") || event.googleEventId) continue;
    merged.push(event);
  }
  return [...others, ...merged];
}

export async function pushGoogleCalendarEvent(workspaceId: string, event: CalendarEvent) {
  const link = googleLinkFor(event);
  const res = await fetch("/api/calendar/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspaceId, action: "push", event, link }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    link?: { calendarId: string; eventId: string };
  };
  if (!res.ok || !data.ok || !data.link) return null;
  rememberGoogleLink(event.id, data.link);
  return data.link;
}

export async function deleteGoogleCalendarEvent(workspaceId: string, event: CalendarEvent) {
  const link = googleLinkFor(event);
  if (!link) return;
  forgetGoogleLink(event.id);
  await fetch("/api/calendar/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspaceId, action: "delete", link }),
  });
}
