import { buildAgentChatContext } from "@/lib/agent-client";
import { loadRecords } from "@/lib/records-storage";
import type { Task } from "@/lib/types/records";

function todayISODate() {
  return new Date().toISOString().slice(0, 10);
}

function isOverdue(task: Task) {
  if (!task.dueDate || task.status === "completed" || task.status === "cancelled") {
    return false;
  }
  return task.dueDate < todayISODate();
}

function isDueToday(task: Task) {
  if (!task.dueDate || task.status === "completed" || task.status === "cancelled") {
    return false;
  }
  return task.dueDate === todayISODate();
}

export function buildAgentContextFromStorage(
  workspaceId: string,
  executiveName: string,
) {
  const rec = loadRecords();
  const tasks = rec.tasks.filter((t) => t.workspaceId === workspaceId);
  const contacts = rec.contacts.filter((c) => c.workspaceId === workspaceId);
  const events = rec.events
    .filter((e) => e.workspaceId === workspaceId)
    .sort((a, b) => a.startAt.localeCompare(b.startAt));

  const notifications = rec.notifications.filter(
    (n) => n.workspaceId === workspaceId,
  );

  const taskStats = {
    dueToday: tasks.filter(isDueToday).length,
    overdue: tasks.filter(isOverdue).length,
    open: tasks.filter(
      (t) => t.status !== "completed" && t.status !== "cancelled",
    ).length,
    completed: tasks.filter((t) => t.status === "completed").length,
    suggested: tasks.filter((t) => t.status === "suggested").length,
  };

  return buildAgentChatContext({
    workspaceId,
    executiveName,
    taskStats,
    tasks,
    contacts,
    events,
    unreadNotifications: notifications.filter((n) => !n.read).length,
  });
}