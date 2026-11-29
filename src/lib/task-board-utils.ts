import type { Task, TaskStatus } from "@/lib/types/records";

export type TaskBoardColumn =
  | "pending"
  | "in_progress"
  | "completed"
  | "launched";

const LAUNCHED_AFTER_DAYS = 4;

export function todayDateKey() {
  return new Date().toISOString().slice(0, 10);
}

export function taskBoardColumn(task: Task): TaskBoardColumn {
  if (task.status === "suggested" || task.status === "pending") return "pending";
  if (task.status === "in_progress" || task.status === "waiting")
    return "in_progress";
  if (task.status === "completed") {
    if (task.completedAt) {
      const days =
        (Date.now() - new Date(task.completedAt).getTime()) / 86_400_000;
      if (days >= LAUNCHED_AFTER_DAYS) return "launched";
    }
    return "completed";
  }
  return "pending";
}

export function isTaskOverdue(task: Task) {
  if (!task.dueDate) return false;
  if (task.status === "completed" || task.status === "cancelled") return false;
  return task.dueDate < todayDateKey();
}

export function formatTaskDueLabel(task: Task) {
  if (!task.dueDate) return null;
  const d = new Date(`${task.dueDate}T09:00:00`);
  const date = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
  }).format(d);
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
  return `${date} - ${time}`;
}

export function taskProgressPercent(task: Task) {
  if (task.status !== "in_progress" && task.status !== "waiting") return 0;
  let hash = 0;
  for (let i = 0; i < task.id.length; i++) {
    hash = (hash + task.id.charCodeAt(i) * (i + 3)) % 997;
  }
  return 35 + (hash % 55);
}

export function patchForBoardColumn(
  col: TaskBoardColumn,
): { status: import("@/lib/types/records").TaskStatus; completedAt?: string } {
  const now = new Date().toISOString();
  const launched = new Date(Date.now() - 6 * 86_400_000).toISOString();
  switch (col) {
    case "pending":
      return { status: "pending", completedAt: undefined };
    case "in_progress":
      return { status: "in_progress", completedAt: undefined };
    case "completed":
      return { status: "completed", completedAt: now };
    case "launched":
      return { status: "completed", completedAt: launched };
  }
}

export function defaultStatusForColumn(col: TaskBoardColumn): TaskStatus {
  switch (col) {
    case "pending":
      return "pending";
    case "in_progress":
      return "in_progress";
    case "completed":
    case "launched":
      return "completed";
  }
}

export const BOARD_COLUMNS: {
  id: TaskBoardColumn;
  title: string;
  pill: string;
  dot: string;
}[] = [
  {
    id: "pending",
    title: "Pending",
    pill: "border-slate-200 bg-slate-50 text-slate-700",
    dot: "bg-slate-300",
  },
  {
    id: "in_progress",
    title: "In Progress",
    pill: "border-amber-200/80 bg-amber-50 text-amber-900",
    dot: "bg-amber-400",
  },
  {
    id: "completed",
    title: "Completed",
    pill: "border-emerald-200/80 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
  },
  {
    id: "launched",
    title: "Launched",
    pill: "border-violet-200/80 bg-violet-50 text-violet-800",
    dot: "bg-violet-500",
  },
];