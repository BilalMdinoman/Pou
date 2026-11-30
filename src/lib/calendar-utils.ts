import type { CalendarEvent, EventRecurrence } from "@/lib/types/records";

export type EventCategory =
  | "meeting"
  | "project"
  | "education"
  | "event"
  | "review"
  | "other";

export const RECURRENCE_OPTIONS: { id: EventRecurrence; label: string }[] = [
  { id: "none", label: "Does not repeat" },
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

export const REMINDER_OPTIONS: { minutes: number | null; label: string }[] = [
  { minutes: null, label: "No reminder" },
  { minutes: 15, label: "15 minutes before" },
  { minutes: 30, label: "30 minutes before" },
  { minutes: 60, label: "1 hour before" },
  { minutes: 1440, label: "1 day before" },
];

export function formatRecurrence(r?: EventRecurrence) {
  return RECURRENCE_OPTIONS.find((o) => o.id === (r ?? "none"))?.label ?? "Does not repeat";
}

export function formatReminder(minutes?: number) {
  if (minutes == null) {
    return REMINDER_OPTIONS[0].label;
  }
  return (
    REMINDER_OPTIONS.find((o) => o.minutes === minutes)?.label ??
  `${minutes} minutes before`
  );
}

export function eventCategoryDisplay(ev: CalendarEvent): string {
  if (ev.customCategory?.trim()) return ev.customCategory.trim();
  if (ev.calendarLabel?.trim()) return ev.calendarLabel.trim();
  return "Meeting";
}

export const EVENT_CATEGORIES: {
  id: EventCategory;
  label: string;
  chip: string;
  block: string;
  bar: string;
}[] = [
  {
    id: "meeting",
    label: "Meeting",
    chip: "bg-emerald-100 text-emerald-800 border-emerald-200",
    block: "bg-emerald-100/90 border-emerald-200/80 text-emerald-950",
    bar: "bg-emerald-500",
  },
  {
    id: "project",
    label: "Project",
    chip: "bg-sky-100 text-sky-800 border-sky-200",
    block: "bg-sky-100/90 border-sky-200/80 text-sky-950",
    bar: "bg-sky-500",
  },
  {
    id: "education",
    label: "Education",
    chip: "bg-amber-100 text-amber-900 border-amber-200",
    block: "bg-amber-100/90 border-amber-200/80 text-amber-950",
    bar: "bg-amber-500",
  },
  {
    id: "event",
    label: "Event",
    chip: "bg-fuchsia-100 text-fuchsia-900 border-fuchsia-200",
    block: "bg-fuchsia-100/90 border-fuchsia-200/80 text-fuchsia-950",
    bar: "bg-fuchsia-500",
  },
  {
    id: "review",
    label: "Review",
    chip: "bg-violet-100 text-violet-900 border-violet-200",
    block: "bg-violet-100/90 border-violet-200/80 text-violet-950",
    bar: "bg-violet-500",
  },
  {
    id: "other",
    label: "Other",
    chip: "bg-slate-100 text-slate-800 border-slate-200",
    block: "bg-slate-100/90 border-slate-200/80 text-slate-950",
    bar: "bg-slate-400",
  },
];

export function categoryFromLabel(label?: string): EventCategory {
  const raw = (label ?? "").toLowerCase();
  if (raw.includes("review")) return "review";
  if (raw.includes("project")) return "project";
  if (raw.includes("education")) return "education";
  if (raw.includes("event")) return "event";
  return "meeting";
}

export function categoryForEvent(ev: CalendarEvent): EventCategory {
  if (ev.customCategory?.trim()) return "other";
  const label = (ev.calendarLabel ?? "").toLowerCase();
  const preset = EVENT_CATEGORIES.find(
    (c) => c.label.toLowerCase() === label,
  );
  if (preset) return preset.id;
  if (label && !EVENT_CATEGORIES.some((c) => c.label.toLowerCase() === label))
    return "other";
  const raw = label;
  const title = ev.title.toLowerCase();
  const hay = `${raw} ${title}`;
  if (hay.includes("review")) return "review";
  if (hay.includes("project") || hay.includes("redesign") || hay.includes("roadmap"))
    return "project";
  if (hay.includes("train") || hay.includes("education") || hay.includes("learn"))
    return "education";
  if (hay.includes("event") || hay.includes("dinner") || hay.includes("party"))
    return "event";
  return "meeting";
}

export function categoryStyle(id: EventCategory) {
  return EVENT_CATEGORIES.find((c) => c.id === id) ?? EVENT_CATEGORIES[0]!;
}

export function startOfWeek(date: Date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function dateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatEventDateLong(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatTimeRange(startAt: string, endAt: string, allDay: boolean) {
  if (allDay) return "All day";
  const fmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${fmt.format(new Date(startAt))} – ${fmt.format(new Date(endAt))}`;
}

export function formatHourLabel(hour: number) {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
  }).format(d);
}

function meetingHost(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

/** Zoom or Google Meet when a real link is present. Other links stay unlabeled. */
export function meetingProvider(event: {
  meetingUrl?: string;
  url?: string;
  location?: string;
  description?: string;
}): "zoom" | "meet" | null {
  const blobs = [event.meetingUrl, event.url, event.location, event.description].filter(
    (value): value is string => Boolean(value?.trim()),
  );
  for (const blob of blobs) {
    const links = blob.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? [];
    for (const link of links) {
      const host = meetingHost(link);
      if (!host) continue;
      if (
        host === "zoom.us" ||
        host === "zoom.com" ||
        host.endsWith(".zoom.us") ||
        host.endsWith(".zoom.com")
      ) {
        return "zoom";
      }
      if (host === "meet.google.com") return "meet";
    }
  }
  return null;
}

export const GRID_HOUR_START = 7;
export const GRID_HOUR_END = 20;
export const GRID_ROW_PX = 52;