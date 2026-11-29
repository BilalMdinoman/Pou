import type { Task, TaskActivity, TaskRecurrence, TaskSubtask } from "@/lib/types/records";

export function parseSubtasks(text: string): TaskSubtask[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const done = /^\[x\]\s+/i.test(line);
      const title = line.replace(/^\[x\]\s+/i, "").trim();
      return { id: `sub-${title.slice(0, 24)}-${title.length}`, title, done };
    })
    .filter((step) => step.title);
}

export function formatSubtasks(steps: TaskSubtask[] | undefined) {
  return (steps ?? []).map((step) => `${step.done ? "[x] " : ""}${step.title}`).join("\n");
}

export function shiftDueDate(dueDate: string, recurrence: TaskRecurrence) {
  const date = new Date(`${dueDate}T12:00:00`);
  if (recurrence === "daily") date.setDate(date.getDate() + 1);
  if (recurrence === "weekly") date.setDate(date.getDate() + 7);
  if (recurrence === "monthly") date.setMonth(date.getMonth() + 1);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function pushActivity(list: TaskActivity[] | undefined, at: string, text: string) {
  return [...(list ?? []), { at, text }].slice(-30);
}

export function applyTaskChanges(
  tasks: Task[],
  id: string,
  patch: Partial<Task>,
  now: string,
  makeId: () => string,
): Task[] {
  const current = tasks.find((task) => task.id === id);
  if (!current) return tasks;

  let status = patch.status ?? current.status;
  let activity = current.activity ?? [];
  const blockedById = patch.blockedById === undefined ? current.blockedById : patch.blockedById;
  const subtasks = patch.subtasks === undefined ? current.subtasks : patch.subtasks;

  if (status === "completed" && blockedById) {
    const blocker = tasks.find((task) => task.id === blockedById);
    if (blocker && blocker.status !== "completed" && blocker.status !== "cancelled") {
      status = "waiting";
      activity = pushActivity(activity, now, `Waiting on ${blocker.title}`);
    }
  }
  if (status === "completed" && subtasks?.some((step) => !step.done)) {
    status = "in_progress";
    activity = pushActivity(activity, now, "Open steps are still left");
  }
  if (patch.status && status !== current.status) {
    activity = pushActivity(activity, now, `Status is ${status.replace(/_/g, " ")}`);
  } else if (patch.title && patch.title.trim() !== current.title) {
    activity = pushActivity(activity, now, "Edited the task");
  }

  const completedAt =
    status === "completed"
      ? patch.completedAt ?? current.completedAt ?? now
      : patch.status
        ? undefined
        : current.completedAt;

  const updated: Task = {
    ...current,
    ...patch,
    status,
    blockedById: blockedById || undefined,
    subtasks: subtasks?.length ? subtasks : undefined,
    activity,
    title: patch.title?.trim() || current.title,
    updatedAt: now,
    completedAt,
  };

  let next = tasks.map((task) => (task.id === id ? updated : task));
  const recurrence = updated.recurrence;
  if (
    status === "completed" &&
    current.status !== "completed" &&
    recurrence &&
    recurrence !== "none" &&
    updated.dueDate
  ) {
    const copy: Task = {
      ...updated,
      id: makeId(),
      status: "pending",
      dueDate: shiftDueDate(updated.dueDate, recurrence),
      completedAt: undefined,
      subtasks: updated.subtasks?.map((step) => ({ ...step, done: false })),
      activity: [{ at: now, text: `Repeated from ${current.title}` }],
      createdAt: now,
      updatedAt: now,
    };
    next = [...next, copy];
  }
  return next;
}
