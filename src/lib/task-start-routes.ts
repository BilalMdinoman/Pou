import type { Task, TaskStartTarget } from "@/lib/types/records";
import { workspaceMailMessages } from "@/lib/mail-messages-storage";

export function resolveTaskStartTarget(
  task: Task,
  workspaceId: string,
): TaskStartTarget {
  if (task.startTarget) return task.startTarget;

  const hay = `${task.title} ${task.description ?? ""}`.toLowerCase();

  if (
    hay.includes("partnership") ||
    hay.includes("john davis") ||
    (hay.includes("email") && hay.includes("thread"))
  ) {
    const msgs = workspaceMailMessages(workspaceId);
    const match =
      msgs.find((m) => m.threadId === "thread-partnership") ??
      msgs.find((m) => m.subject.toLowerCase().includes("partnership"));
    if (match) {
      return {
        kind: "mail_thread",
        threadId: match.threadId,
        messageId: match.id,
      };
    }
  }

  if (hay.includes("vendor") || hay.includes("redline") || hay.includes("invoice")) {
    return { kind: "mail_thread", threadId: "thread-invoice" };
  }

  if (
    hay.includes("schedule") ||
    hay.includes("calendar") ||
    hay.includes("ops review") ||
    hay.includes("slides") ||
    hay.includes("board prep")
  ) {
    return { kind: "calendar", date: task.dueDate };
  }

  if (hay.includes("thank") || (hay.includes("send") && hay.includes("note"))) {
    return { kind: "mail_compose", subject: task.title };
  }

  if (hay.includes("privacy") || hay.includes("investor")) {
    return {
      kind: "agent",
      prompt: `Help me complete this task: ${task.title}. ${task.description ?? ""}`.trim(),
    };
  }

  return {
    kind: "agent",
    prompt: `Help me work on: ${task.title}${task.description ? `\n\n${task.description}` : ""}`,
  };
}

export function hrefForTaskStart(target: TaskStartTarget): string {
  switch (target.kind) {
    case "mail_thread": {
      const q = new URLSearchParams({ thread: target.threadId });
      if (target.messageId) q.set("msg", target.messageId);
      return `/mail?${q.toString()}`;
    }
    case "mail_compose": {
      const q = new URLSearchParams({ compose: "1" });
      if (target.to) q.set("to", target.to);
      if (target.subject) q.set("subject", target.subject);
      return `/mail?${q.toString()}`;
    }
    case "calendar":
      if (target.date) return `/calendar?date=${target.date}`;
      return "/calendar";
    case "calendar_new":
      return "/calendar?new=1";
    case "agent":
      return `/agent?prompt=${encodeURIComponent(target.prompt ?? "Help with this task")}`;
  }
}

export function labelForTaskStart(target: TaskStartTarget): string {
  switch (target.kind) {
    case "mail_thread":
      return "Open mail thread";
    case "mail_compose":
      return "Compose email";
    case "calendar":
    case "calendar_new":
      return "Open calendar";
    case "agent":
      return "Ask Pöü";
  }
}