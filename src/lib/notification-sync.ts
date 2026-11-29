import type { AppNotification, Task } from "@/lib/types/records";
import type { RecordsSnapshot } from "@/lib/records-storage";

type Prefs = {
  dueSoon: boolean;
  overdue: boolean;
  meetings: boolean;
  suggestions: boolean;
};

const DEFAULT_PREFS: Prefs = {
  dueSoon: true,
  overdue: true,
  meetings: true,
  suggestions: true,
};

function dayKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function wantedId(kind: string, entityId: string) {
  return `auto-${kind}-${entityId}`;
}

export function reconcileNotifications(
  snapshot: RecordsSnapshot,
  prefsFor: (workspaceId: string) => Prefs | undefined,
): AppNotification[] {
  const today = new Date();
  const todayKey = dayKey(today);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowKey = dayKey(tomorrow);
  const soon = today.getTime() + 36 * 60 * 60 * 1000;
  const nowIso = today.toISOString();
  const wanted = new Map<string, AppNotification>();

  const open = (task: Task) =>
    task.status !== "completed" && task.status !== "cancelled";

  for (const task of snapshot.tasks) {
    const prefs = { ...DEFAULT_PREFS, ...prefsFor(task.workspaceId) };
    if (prefs.suggestions && task.status === "suggested") {
      const id = wantedId("suggestion", task.id);
      wanted.set(id, {
        id,
        workspaceId: task.workspaceId,
        kind: "info",
        title: "Pöü suggested a task",
        body: task.title,
        href: "/tasks",
        read: false,
        createdAt: nowIso,
      });
    }
    if (prefs.dueSoon && open(task) && (task.dueDate === todayKey || task.dueDate === tomorrowKey)) {
      const id = wantedId("due", task.id);
      wanted.set(id, {
        id,
        workspaceId: task.workspaceId,
        kind: "task_reminder",
        title: task.dueDate === todayKey ? "Task due today" : "Task due tomorrow",
        body: task.title,
        href: "/tasks",
        read: false,
        createdAt: nowIso,
      });
    }
    if (prefs.overdue && open(task) && task.dueDate && task.dueDate < todayKey) {
      const id = wantedId("overdue", task.id);
      wanted.set(id, {
        id,
        workspaceId: task.workspaceId,
        kind: "task_overdue",
        title: "Task overdue",
        body: task.title,
        href: "/tasks",
        read: false,
        createdAt: nowIso,
      });
    }
  }

  for (const event of snapshot.events) {
    const prefs = { ...DEFAULT_PREFS, ...prefsFor(event.workspaceId) };
    const start = new Date(event.startAt).getTime();
    if (!prefs.meetings || Number.isNaN(start)) continue;
    if (start < today.getTime() || start > soon) continue;
    const id = wantedId("meeting", event.id);
    wanted.set(id, {
      id,
      workspaceId: event.workspaceId,
      kind: "info",
      title: "Meeting coming up",
      body: event.title,
      href: "/calendar",
      read: false,
      createdAt: nowIso,
    });
  }

  const kept = snapshot.notifications.filter((note) => {
    if (!note.id.startsWith("auto-")) return true;
    return wanted.has(note.id);
  });
  const keptIds = new Set(kept.map((note) => note.id));
  const additions = [...wanted.values()].filter((note) => !keptIds.has(note.id));
  if (!additions.length && kept.length === snapshot.notifications.length) {
    return snapshot.notifications;
  }
  const readById = new Map(snapshot.notifications.map((note) => [note.id, note.read]));
  const merged = [
    ...additions.map((note) => ({ ...note, read: readById.get(note.id) ?? false })),
    ...kept.map((note) =>
      wanted.has(note.id) ? { ...note, ...wanted.get(note.id)!, read: note.read, createdAt: note.createdAt } : note,
    ),
  ];
  return merged;
}
