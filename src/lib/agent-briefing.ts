import {
  enrichThreadHeads,
  mailMessagesForWorkspace,
  workspaceMailMessages,
} from "@/lib/mail-messages-storage";
import { loadRecords } from "@/lib/records-storage";
import type { Task } from "@/lib/types/records";

export const EXECUTIVE_BRIEFING_PROMPT =
  "Give me today's executive briefing. Call get_executive_briefing and use only that data. Cover unread mail, tasks due or overdue, and today's calendar. If a section is empty, say there is nothing there. Keep it to a short brief.";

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

export function buildExecutiveBriefingPayload(workspaceId: string) {
  const rec = loadRecords();
  const tasks = rec.tasks.filter((t) => t.workspaceId === workspaceId);
  const events = rec.events
    .filter((e) => e.workspaceId === workspaceId)
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
  const contacts = rec.contacts.filter((c) => c.workspaceId === workspaceId);
  const notifications = rec.notifications.filter(
    (n) => n.workspaceId === workspaceId && !n.read,
  );
  const mail = workspaceMailMessages(workspaceId);
  const unreadHeads = enrichThreadHeads(
    mailMessagesForWorkspace(workspaceId, "inbox"),
    mail,
  ).filter((m) => m.unread);

  const now = new Date();
  const inSevenDays = new Date(now);
  inSevenDays.setDate(inSevenDays.getDate() + 7);

  const upcomingEvents = events.filter((e) => {
    const start = new Date(e.startAt);
    return start >= now && start <= inSevenDays;
  });

  return {
    generatedAt: now.toISOString(),
    tasksDueToday: tasks
      .filter(isDueToday)
      .map((t) => ({ title: t.title, priority: t.priority })),
    overdueTasks: tasks
      .filter(isOverdue)
      .map((t) => ({ title: t.title, dueDate: t.dueDate })),
    highPriorityOpen: tasks
      .filter(
        (t) =>
          t.priority === "high" &&
          t.status !== "completed" &&
          t.status !== "cancelled",
      )
      .slice(0, 10)
      .map((t) => t.title),
    suggestedByAi: tasks
      .filter((t) => t.status === "suggested")
      .map((t) => t.title),
    upcomingMeetings: upcomingEvents.slice(0, 8).map((e) => ({
      title: e.title,
      startAt: e.startAt,
      location: e.location,
    })),
    unreadNotifications: notifications.slice(0, 8).map((n) => n.title),
    unreadMailThreads: unreadHeads.length,
    recentUnreadMail: unreadHeads.slice(0, 5).map((m) => ({
      from: m.fromName,
      subject: m.subject,
      receivedAt: m.receivedAt,
    })),
    contactCount: contacts.length,
    openTaskCount: tasks.filter(
      (t) => t.status !== "completed" && t.status !== "cancelled",
    ).length,
  };
}