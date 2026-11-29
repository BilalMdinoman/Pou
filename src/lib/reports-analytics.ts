import { taskBoardColumn, type TaskBoardColumn } from "@/lib/task-board-utils";
import type { CalendarEvent, Contact, Task } from "@/lib/types/records";
import type { MailMessage } from "@/lib/mail-messages-storage";

export type ReportRange = "7d" | "30d" | "90d";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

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

/** Last 7 calendar days ending today, bucketed Mon–Sun labels for the current week grid. */
export function taskVolumeByWeekday(tasks: Task[], ref = new Date()) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  const weekStart = startOfDay(ref);
  const dow = weekStart.getDay();
  const toMon = dow === 0 ? -6 : 1 - dow;
  weekStart.setDate(weekStart.getDate() + toMon);
  weekStart.setHours(0, 0, 0, 0);

  for (let i = 0; i < 7; i++) {
    const dayStart = new Date(weekStart);
    dayStart.setDate(weekStart.getDate() + i);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);
    counts[i] = tasks.filter((t) => inRange(t.createdAt, dayStart, dayEnd)).length;
  }

  return DAY_LABELS.map((label, i) => ({ label, value: counts[i] }));
}

export function eventsByWeekday(events: CalendarEvent[], ref = new Date()) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  const weekStart = startOfDay(ref);
  const dow = weekStart.getDay();
  const toMon = dow === 0 ? -6 : 1 - dow;
  weekStart.setDate(weekStart.getDate() + toMon);

  for (let i = 0; i < 7; i++) {
    const dayStart = new Date(weekStart);
    dayStart.setDate(weekStart.getDate() + i);
    const key = dayStart.toISOString().slice(0, 10);
    counts[i] = events.filter((e) => e.startAt.startsWith(key)).length;
  }

  return DAY_LABELS.map((label, i) => ({ label, value: counts[i] }));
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

  const latestMail = [...input.messages]
    .filter((m) => m.folder === "inbox")
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
  if (latestMail) {
    items.push({
      iso: latestMail.receivedAt,
      item: {
        id: `act-mail-${latestMail.id}`,
        title: "New email received",
        kind: "mail",
      },
    });
  }

  const completed = input.tasks
    .filter((t) => t.status === "completed" && t.completedAt)
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))[0];
  if (completed?.completedAt) {
    items.push({
      iso: completed.completedAt,
      item: {
        id: `act-task-${completed.id}`,
        title: "Task completed",
        kind: "task",
      },
    });
  }

  const latestEvent = [...input.events].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )[0];
  if (latestEvent) {
    items.push({
      iso: latestEvent.createdAt,
      item: {
        id: `act-ev-${latestEvent.id}`,
        title: "New event added",
        kind: "event",
      },
    });
  }

  const latestContact = [...input.contacts].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )[0];
  if (latestContact) {
    items.push({
      iso: latestContact.createdAt,
      item: {
        id: `act-ct-${latestContact.id}`,
        title: "New contact added",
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