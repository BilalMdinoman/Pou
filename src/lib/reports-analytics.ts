import { taskBoardColumn, type TaskBoardColumn } from "@/lib/task-board-utils";
import type { CalendarEvent, Contact, Task } from "@/lib/types/records";
import type { MailMessage } from "@/lib/mail-messages-storage";

export type ReportRange = "7d" | "30d" | "90d";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function rangeDays(range: ReportRange) {
  return range === "7d" ? 7 : range === "30d" ? 30 : 90;
}

export function inRange(iso: string, start: Date, end: Date) {
  const t = new Date(iso).getTime();
  return t >= start.getTime() && t <= end.getTime();
}

export function periodBounds(range: ReportRange, now = new Date()) {
  const days = rangeDays(range);
  const end = startOfDay(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(end);
  start.setDate(start.getDate() - (days - 1));
  start.setHours(0, 0, 0, 0);
  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);
  prevEnd.setHours(23, 59, 59, 999);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevStart.getDate() - (days - 1));
  prevStart.setHours(0, 0, 0, 0);
  return { start, end, prevStart, prevEnd, days };
}

export function pctChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - previous) / previous) * 100);
}

export function filterTasksInPeriod(
  tasks: Task[],
  start: Date,
  end: Date,
  field: "createdAt" | "updatedAt" = "createdAt",
) {
  return tasks.filter((t) => inRange(t[field], start, end));
}

export function openTasks(tasks: Task[]) {
  return tasks.filter((t) => t.status !== "completed" && t.status !== "cancelled");
}

export function completedTasks(tasks: Task[]) {
  return tasks.filter((t) => t.status === "completed");
}

export type DayPoint = { label: string; day: string; value: number };

function localDayKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function sameInstant(a?: string, b?: string) {
  if (!a || !b) return false;
  const left = new Date(a).getTime();
  const right = new Date(b).getTime();
  return !Number.isNaN(left) && left === right;
}

/** One point per local day in the selected range. Empty days stay at 0. */
export function daySeries(
  range: ReportRange,
  valueFor: (dayStart: Date, dayEnd: Date) => number,
  ref = new Date(),
): DayPoint[] {
  const days = rangeDays(range);
  const full = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
  const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
  const step = days <= 7 ? 1 : days <= 30 ? 5 : 15;
  const points: DayPoint[] = [];
  for (let ago = days - 1; ago >= 0; ago--) {
    const dayStart = startOfDay(ref);
    dayStart.setDate(dayStart.getDate() - ago);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);
    const index = days - 1 - ago;
    const showTick = index === 0 || index === days - 1 || (step > 1 && index % step === 0);
    points.push({
      label: days <= 7 ? weekday.format(dayStart) : showTick ? shortDate.format(dayStart) : "",
      day: full.format(dayStart),
      value: valueFor(dayStart, dayEnd),
    });
  }
  return points;
}

/** Tasks created or completed on each day of the selected range. */
export function taskVolumeByWeekday(
  tasks: Task[],
  range: ReportRange = "7d",
  ref = new Date(),
) {
  return daySeries(
    range,
    (dayStart, dayEnd) => {
      let value = 0;
      for (const task of tasks) {
        if (task.status === "cancelled") continue;
        if (inRange(task.createdAt, dayStart, dayEnd)) value += 1;
        if (
          task.completedAt &&
          !sameInstant(task.completedAt, task.createdAt) &&
          inRange(task.completedAt, dayStart, dayEnd)
        ) {
          value += 1;
        }
      }
      return value;
    },
    ref,
  );
}

/** Events whose local start falls on each day of the selected range. */
export function eventsByWeekday(
  events: CalendarEvent[],
  range: ReportRange = "7d",
  ref = new Date(),
) {
  return daySeries(
    range,
    (dayStart) =>
      events.filter((event) => {
        const start = new Date(event.startAt);
        return !Number.isNaN(start.getTime()) && localDayKey(start) === localDayKey(dayStart);
      }).length,
    ref,
  );
}

export function dailySparkline(
  items: { createdAt: string }[],
  days: number,
  ref = new Date(),
): number[] {
  const series: number[] = [];
  const end = startOfDay(ref);
  for (let i = days - 1; i >= 0; i--) {
    const dayStart = new Date(end);
    dayStart.setDate(end.getDate() - i);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);
    series.push(
      items.filter((x) => inRange(x.createdAt, dayStart, dayEnd)).length,
    );
  }
  return series;
}

export type BoardSlice = {
  id: TaskBoardColumn;
  label: string;
  count: number;
  pct: number;
  color: string;
};

export function taskBoardDistribution(tasks: Task[]): BoardSlice[] {
  const active = tasks.filter((t) => t.status !== "cancelled");
  const total = active.length || 1;
  const ids: TaskBoardColumn[] = [
    "pending",
    "in_progress",
    "completed",
    "launched",
  ];
  const labels: Record<TaskBoardColumn, string> = {
    pending: "Pending",
    in_progress: "In Progress",
    completed: "Completed",
    launched: "Launched",
  };
  const colors: Record<TaskBoardColumn, string> = {
    pending: "#6842c2",
    in_progress: "#e8a317",
    completed: "#22c55e",
    launched: "#8b5cf6",
  };
  return ids.map((id) => {
    const count = active.filter((t) => taskBoardColumn(t) === id).length;
    return {
      id,
      label: labels[id],
      count,
      pct: Math.round((count / total) * 1000) / 10,
      color: colors[id],
    };
  });
}

export function mailCountsInPeriod(
  messages: MailMessage[],
  start: Date,
  end: Date,
) {
  const received = messages.filter(
    (m) => m.folder === "inbox" && inRange(m.receivedAt, start, end),
  ).length;
  const sent = messages.filter(
    (m) => m.folder === "sent" && inRange(m.receivedAt, start, end),
  ).length;
  return { received, sent };
}

export type ActivityItem = {
  id: string;
  title: string;
  time: string;
  kind: "mail" | "task" | "event" | "contact" | "report";
};

export function formatActivityTime(iso: string, now = new Date()) {
  const d = new Date(iso);
  const startToday = startOfDay(now);
  const startThat = startOfDay(d);
  const diffDays = Math.round(
    (startToday.getTime() - startThat.getTime()) / 86_400_000,
  );
  if (diffDays === 0) {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(d);
  }
  if (diffDays === 1) return "Yesterday";
  return `${diffDays}d ago`;
}

export function buildRecentActivity(input: {
  messages: MailMessage[];
  tasks: Task[];
  events: CalendarEvent[];
  contacts: Contact[];
}): ActivityItem[] {
  const items: { iso: string; item: Omit<ActivityItem, "time"> }[] = [];

  for (const message of [...input.messages]
    .filter((m) => m.folder === "inbox")
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .slice(0, 3)) {
    items.push({
      iso: message.receivedAt,
      item: {
        id: `act-mail-${message.id}`,
        title: message.subject?.trim() || "Email received",
        kind: "mail",
      },
    });
  }

  for (const task of input.tasks
    .filter((t) => t.status === "completed" && t.completedAt)
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))
    .slice(0, 3)) {
    if (!task.completedAt) continue;
    items.push({
      iso: task.completedAt,
      item: {
        id: `act-task-${task.id}`,
        title: task.title,
        kind: "task",
      },
    });
  }

  for (const event of [...input.events]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3)) {
    items.push({
      iso: event.createdAt,
      item: {
        id: `act-ev-${event.id}`,
        title: event.title,
        kind: "event",
      },
    });
  }

  for (const contact of [...input.contacts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3)) {
    items.push({
      iso: contact.createdAt,
      item: {
        id: `act-ct-${contact.id}`,
        title: contact.fullName,
        kind: "contact",
      },
    });
  }

  return items
    .sort((a, b) => b.iso.localeCompare(a.iso))
    .slice(0, 5)
    .map(({ iso, item }) => ({
      ...item,
      time: formatActivityTime(iso),
    }));
}

/** Normalize series to 0–1 for SVG plotting. */
export function normalizeSeries(values: number[]) {
  const max = Math.max(1, ...values);
  return values.map((v) => v / max);
}