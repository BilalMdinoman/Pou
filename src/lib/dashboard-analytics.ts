import { inRange, normalizeSeries } from "@/lib/reports-analytics";
import type { MailMessage } from "@/lib/mail-messages-storage";
import type { CalendarEvent, Contact, Task } from "@/lib/types/records";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function weekBounds(ref = new Date()) {
  const end = startOfDay(ref);
  end.setHours(23, 59, 59, 999);
  const thisStart = new Date(end);
  thisStart.setDate(thisStart.getDate() - 6);
  const prevEnd = new Date(thisStart);
  prevEnd.setDate(prevEnd.getDate() - 1);
  prevEnd.setHours(23, 59, 59, 999);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevStart.getDate() - 6);
  prevStart.setHours(0, 0, 0, 0);
  return { end, thisStart, prevStart, prevEnd };
}

export function weekOverWeekCreated<T extends { createdAt: string }>(
  items: T[],
  ref = new Date(),
) {
  const { end, thisStart, prevStart, prevEnd } = weekBounds(ref);
  const thisWeek = items.filter((t) =>
    inRange(t.createdAt, thisStart, end),
  ).length;
  const prevWeek = items.filter((t) =>
    inRange(t.createdAt, prevStart, prevEnd),
  ).length;
  return thisWeek - prevWeek;
}

export function weekOverWeekTaskDelta(tasks: Task[], ref = new Date()) {
  const active = tasks.filter((t) => t.status !== "cancelled");
  return weekOverWeekCreated(active, ref);
}

function localDayKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function onLocalDay(iso: string, dayStart: Date) {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return false;
  return localDayKey(parsed) === localDayKey(dayStart);
}

/** Last 7 local days, ending today. Empty days stay at 0. */
export function workspaceActivityByWeekday(
  tasks: Task[],
  events: CalendarEvent[],
  messages: MailMessage[],
  contacts: Contact[],
  ref = new Date(),
) {
  void messages;
  const points: { label: string; value: number }[] = [];
  for (let ago = 6; ago >= 0; ago--) {
    const dayStart = startOfDay(ref);
    dayStart.setDate(dayStart.getDate() - ago);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);
    const tasksCreated = tasks.filter((t) =>
      inRange(t.createdAt, dayStart, dayEnd),
    ).length;
    const tasksCompleted = tasks.filter(
      (t) => t.completedAt && inRange(t.completedAt, dayStart, dayEnd),
    ).length;
    const eventN = events.filter((e) => onLocalDay(e.startAt, dayStart)).length;
    const contactsAdded = contacts.filter((c) =>
      inRange(c.createdAt, dayStart, dayEnd),
    ).length;
    points.push({
      label: WEEKDAY[dayStart.getDay()]!,
      value: tasksCreated + tasksCompleted + eventN + contactsAdded,
    });
  }
  return points;
}

export function sparklineFromCounts(counts: number[]) {
  const series = counts.length ? counts : [0, 0, 0, 0, 0, 0, 0, 0];
  return normalizeSeries(series);
}

export function priorityTasks(tasks: Task[], limit = 3) {
  const rank: Record<Task["priority"], number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  return tasks
    .filter((t) => t.status !== "completed" && t.status !== "cancelled")
    .sort((a, b) => {
      const pr = rank[a.priority] - rank[b.priority];
      if (pr !== 0) return pr;
      return b.updatedAt.localeCompare(a.updatedAt);
    })
    .slice(0, limit);
}