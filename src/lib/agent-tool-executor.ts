import { logAgentAction } from "@/lib/agent-audit-log";
import { buildExecutiveBriefingPayload } from "@/lib/agent-briefing";
import { searchMailForAgent } from "@/lib/mail-agent-search";
import type { AgentToolName } from "@/lib/agent-tools-schema";
import type {
  CalendarEvent,
  Contact,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/lib/types/records";

export type AgentToolExecutor = {
  workspaceId: string;
  addTask: (input: {
    title: string;
    description?: string;
    priority?: TaskPriority;
    dueDate?: string;
    status?: TaskStatus;
  }) => Task;
  updateTask: (
    id: string,
    patch: Partial<
      Pick<Task, "title" | "description" | "priority" | "dueDate" | "status">
    >,
  ) => void;
  addContact: (input: {
    fullName: string;
    organization?: string;
    jobTitle?: string;
    email?: string;
    phone?: string;
    notes?: string;
  }) => Contact;
  updateContact: (
    id: string,
    patch: Partial<
      Pick<
        Contact,
        | "fullName"
        | "organization"
        | "jobTitle"
        | "email"
        | "phone"
        | "notes"
      >
    >,
  ) => void;
  deleteContact: (id: string) => void;
  addEvent: (input: {
    title: string;
    description?: string;
    location?: string;
    startAt: string;
    endAt: string;
    allDay?: boolean;
  }) => CalendarEvent;
  updateEvent: (
    id: string,
    patch: Partial<
      Pick<
        CalendarEvent,
        | "title"
        | "description"
        | "location"
        | "startAt"
        | "endAt"
        | "allDay"
      >
    >,
  ) => void;
  deleteEvent: (id: string) => void;
  saveMailDraft: (input: {
    to: string;
    subject: string;
    body: string;
  }) => { savedAt: string };
  markAllNotificationsRead: () => void;
  tasks: Task[];
  contacts: Contact[];
  events: CalendarEvent[];
  notifications: { id: string; title: string; read: boolean }[];
  searchRecords: (query: string) => { tasks: Task[]; contacts: Contact[] };
  emailAccountCount: number;
};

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

function findTaskByTitle(tasks: Task[], title: string) {
  const q = title.trim().toLowerCase();
  return (
    tasks.find((t) => t.title.toLowerCase() === q) ??
    tasks.find((t) => t.title.toLowerCase().includes(q))
  );
}

function findContactByName(contacts: Contact[], name: string) {
  const q = name.trim().toLowerCase();
  return (
    contacts.find((c) => c.fullName.toLowerCase() === q) ??
    contacts.find((c) => c.fullName.toLowerCase().includes(q))
  );
}

function findEventByTitle(events: CalendarEvent[], title: string) {
  const q = title.trim().toLowerCase();
  return (
    events.find((e) => e.title.toLowerCase() === q) ??
    events.find((e) => e.title.toLowerCase().includes(q))
  );
}

function parseArgs(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function audit(exec: AgentToolExecutor, tool: string, ok: boolean, summary: string) {
  logAgentAction(exec.workspaceId, tool, ok, summary);
}

export async function executeAgentTool(
  name: AgentToolName,
  argsJson: string,
  exec: AgentToolExecutor,
): Promise<string> {
  const args = parseArgs(argsJson);

  try {
    let result: { ok: boolean; error?: string; [key: string]: unknown };

    switch (name) {
      case "create_task": {
        const title = String(args.title ?? "").trim();
        if (!title) {
          result = { ok: false, error: "title is required" };
          break;
        }
        const task = exec.addTask({
          title,
          description: args.description
            ? String(args.description).trim()
            : undefined,
          priority: args.priority as TaskPriority | undefined,
          dueDate: args.dueDate ? String(args.dueDate) : undefined,
          status: (args.status as TaskStatus | undefined) ?? "pending",
        });
        result = {
          ok: true,
          task: { id: task.id, title: task.title, dueDate: task.dueDate },
        };
        audit(exec, name, true, `Created task ${task.title}`);
        break;
      }
      case "suggest_task": {
        const title = String(args.title ?? "").trim();
        if (!title) {
          result = { ok: false, error: "title is required" };
          break;
        }
        const desc = [
          args.description ? String(args.description) : "",
          args.sourceNote ? `Source: ${args.sourceNote}` : "",
        ]
          .filter(Boolean)
          .join("\n");
        const task = exec.addTask({
          title,
          description: desc || undefined,
          priority: args.priority as TaskPriority | undefined,
          dueDate: args.dueDate ? String(args.dueDate) : undefined,
          status: "suggested",
        });
        result = { ok: true, suggested: true, taskId: task.id, title: task.title };
        audit(exec, name, true, `Suggested task ${task.title}`);
        break;
      }
      case "approve_suggested_task": {
        const taskTitle = String(args.taskTitle ?? "").trim();
        const match = findTaskByTitle(exec.tasks, taskTitle);
        if (!match) {
          result = { ok: false, error: `No task matching "${taskTitle}"` };
          break;
        }
        exec.updateTask(match.id, { status: "pending" });
        result = { ok: true, taskId: match.id, title: match.title, status: "pending" };
        audit(exec, name, true, `Approved task ${match.title}`);
        break;
      }
      case "update_task": {
        const taskTitle = String(args.taskTitle ?? "").trim();
        const match = findTaskByTitle(exec.tasks, taskTitle);
        if (!match) {
          result = { ok: false, error: `No task matching "${taskTitle}"` };
          break;
        }
        exec.updateTask(match.id, {
          title: args.title ? String(args.title).trim() : undefined,
          description: args.description
            ? String(args.description).trim()
            : undefined,
          priority: args.priority as TaskPriority | undefined,
          dueDate: args.dueDate ? String(args.dueDate) : undefined,
          status: args.status as TaskStatus | undefined,
        });
        result = { ok: true, taskId: match.id, title: match.title };
        audit(exec, name, true, `Updated task ${match.title}`);
        break;
      }
      case "complete_task": {
        const taskTitle = String(args.taskTitle ?? "").trim();
        const match = findTaskByTitle(exec.tasks, taskTitle);
        if (!match) {
          result = { ok: false, error: `No task matching "${taskTitle}"` };
          break;
        }
        exec.updateTask(match.id, { status: "completed" });
        result = { ok: true, taskId: match.id, title: match.title };
        audit(exec, name, true, `Completed task ${match.title}`);
        break;
      }
      case "cancel_task": {
        const taskTitle = String(args.taskTitle ?? "").trim();
        const match = findTaskByTitle(exec.tasks, taskTitle);
        if (!match) {
          result = { ok: false, error: `No task matching "${taskTitle}"` };
          break;
        }
        exec.updateTask(match.id, { status: "cancelled" });
        result = { ok: true, taskId: match.id, title: match.title };
        audit(exec, name, true, `Cancelled task ${match.title}`);
        break;
      }
      case "list_tasks": {
        const filter = String(args.filter ?? "open");
        let list = exec.tasks;
        if (filter === "open") {
          list = exec.tasks.filter(
            (t) => t.status !== "completed" && t.status !== "cancelled",
          );
        } else if (filter === "overdue") {
          list = exec.tasks.filter(isOverdue);
        } else if (filter === "due_today") {
          list = exec.tasks.filter(isDueToday);
        } else if (filter === "suggested") {
          list = exec.tasks.filter((t) => t.status === "suggested");
        } else if (filter === "high_priority") {
          list = exec.tasks.filter(
            (t) =>
              t.priority === "high" &&
              t.status !== "completed" &&
              t.status !== "cancelled",
          );
        } else if (filter === "completed") {
          list = exec.tasks.filter((t) => t.status === "completed");
        }
        result = {
          ok: true,
          filter,
          tasks: list.slice(0, 30).map((t) => ({
            title: t.title,
            status: t.status,
            dueDate: t.dueDate,
            priority: t.priority,
          })),
        };
        break;
      }
      case "create_contact": {
        const fullName = String(args.fullName ?? "").trim();
        if (!fullName) {
          result = { ok: false, error: "fullName is required" };
          break;
        }
        const c = exec.addContact({
          fullName,
          email: args.email ? String(args.email) : undefined,
          organization: args.organization ? String(args.organization) : undefined,
          jobTitle: args.jobTitle ? String(args.jobTitle) : undefined,
          phone: args.phone ? String(args.phone) : undefined,
          notes: args.notes ? String(args.notes) : undefined,
        });
        result = { ok: true, contactId: c.id, fullName: c.fullName };
        audit(exec, name, true, `Created contact ${c.fullName}`);
        break;
      }
      case "update_contact": {
        const contactName = String(args.contactName ?? "").trim();
        const match = findContactByName(exec.contacts, contactName);
        if (!match) {
          result = { ok: false, error: `No contact matching "${contactName}"` };
          break;
        }
        exec.updateContact(match.id, {
          fullName: args.fullName ? String(args.fullName).trim() : undefined,
          email: args.email ? String(args.email) : undefined,
          organization: args.organization ? String(args.organization) : undefined,
          jobTitle: args.jobTitle ? String(args.jobTitle) : undefined,
          phone: args.phone ? String(args.phone) : undefined,
          notes: args.notes ? String(args.notes) : undefined,
        });
        result = { ok: true, contactId: match.id, fullName: match.fullName };
        audit(exec, name, true, `Updated contact ${match.fullName}`);
        break;
      }
      case "delete_contact": {
        const contactName = String(args.contactName ?? "").trim();
        const match = findContactByName(exec.contacts, contactName);
        if (!match) {
          result = { ok: false, error: `No contact matching "${contactName}"` };
          break;
        }
        exec.deleteContact(match.id);
        result = { ok: true, fullName: match.fullName };
        audit(exec, name, true, `Deleted contact ${match.fullName}`);
        break;
      }
      case "list_contacts": {
        const query = String(args.query ?? "").trim().toLowerCase();
        let list = exec.contacts;
        if (query) {
          list = list.filter(
            (c) =>
              c.fullName.toLowerCase().includes(query) ||
              (c.email?.toLowerCase().includes(query) ?? false) ||
              (c.organization?.toLowerCase().includes(query) ?? false),
          );
        }
        result = {
          ok: true,
          contacts: list.slice(0, 40).map((c) => ({
            fullName: c.fullName,
            email: c.email,
            organization: c.organization,
          })),
        };
        break;
      }
      case "create_calendar_event": {
        const title = String(args.title ?? "").trim();
        const startAt = String(args.startAt ?? "");
        const endAt = String(args.endAt ?? "");
        if (!title || !startAt || !endAt) {
          result = {
            ok: false,
            error: "title, startAt, and endAt are required",
          };
          break;
        }
        const e = exec.addEvent({
          title,
          description: args.description ? String(args.description) : undefined,
          location: args.location ? String(args.location) : undefined,
          startAt,
          endAt,
          allDay: Boolean(args.allDay),
        });
        result = { ok: true, eventId: e.id, title: e.title };
        audit(exec, name, true, `Created event ${e.title}`);
        break;
      }
      case "update_calendar_event": {
        const eventTitle = String(args.eventTitle ?? "").trim();
        const match = findEventByTitle(exec.events, eventTitle);
        if (!match) {
          result = { ok: false, error: `No event matching "${eventTitle}"` };
          break;
        }
        exec.updateEvent(match.id, {
          title: args.title ? String(args.title).trim() : undefined,
          description: args.description ? String(args.description) : undefined,
          location: args.location ? String(args.location) : undefined,
          startAt: args.startAt ? String(args.startAt) : undefined,
          endAt: args.endAt ? String(args.endAt) : undefined,
        });
        result = { ok: true, eventId: match.id, title: match.title };
        audit(exec, name, true, `Updated event ${match.title}`);
        break;
      }
      case "delete_calendar_event": {
        const eventTitle = String(args.eventTitle ?? "").trim();
        const match = findEventByTitle(exec.events, eventTitle);
        if (!match) {
          result = { ok: false, error: `No event matching "${eventTitle}"` };
          break;
        }
        exec.deleteEvent(match.id);
        result = { ok: true, title: match.title };
        audit(exec, name, true, `Deleted event ${match.title}`);
        break;
      }
      case "list_calendar_events": {
        const filter = String(args.filter ?? "upcoming");
        const now = new Date();
        const today = todayISODate();
        let list = exec.events;
        if (filter === "upcoming") {
          list = exec.events.filter((e) => new Date(e.startAt) >= now);
        } else if (filter === "today") {
          list = exec.events.filter((e) => e.startAt.slice(0, 10) === today);
        }
        result = {
          ok: true,
          events: list.slice(0, 25).map((e) => ({
            title: e.title,
            startAt: e.startAt,
            endAt: e.endAt,
            location: e.location,
          })),
        };
        break;
      }
      case "search_mail": {
        const query = String(args.query ?? "").trim();
        if (!query) {
          result = { ok: false, error: "query is required" };
          break;
        }
        result = await searchMailForAgent(exec.workspaceId, query);
        break;
      }
      case "search_workspace": {
        const query = String(args.query ?? "").trim();
        const { tasks, contacts } = exec.searchRecords(query);
        result = {
          ok: true,
          query,
          tasks: tasks.slice(0, 15).map((t) => t.title),
          contacts: contacts.slice(0, 15).map((c) => c.fullName),
        };
        break;
      }
      case "save_email_draft": {
        const subject = String(args.subject ?? "").trim();
        const body = String(args.body ?? "").trim();
        if (!subject || !body) {
          result = { ok: false, error: "subject and body are required" };
          break;
        }
        const saved = exec.saveMailDraft({
          to: String(args.to ?? "").trim(),
          subject,
          body,
        });
        result = {
          ok: true,
          draftSaved: true,
          subject,
          savedAt: saved.savedAt,
          note: "Draft saved in Mail → Drafts. Not sent.",
        };
        audit(exec, name, true, `Draft: ${subject}`);
        break;
      }
      case "get_executive_briefing": {
        result = {
          ok: true,
          briefing: buildExecutiveBriefingPayload(exec.workspaceId),
        };
        break;
      }
      case "workspace_operational_summary": {
        result = {
          ok: true,
          summary: {
            openTasks: exec.tasks.filter(
              (t) => t.status !== "completed" && t.status !== "cancelled",
            ).length,
            suggestedTasks: exec.tasks.filter((t) => t.status === "suggested")
              .length,
            overdueTasks: exec.tasks.filter(isOverdue).length,
            dueToday: exec.tasks.filter(isDueToday).length,
            contacts: exec.contacts.length,
            upcomingEvents: exec.events.filter(
              (e) => new Date(e.startAt) >= new Date(),
            ).length,
            unreadNotifications: exec.notifications.filter((n) => !n.read)
              .length,
            connectedMailAccounts: exec.emailAccountCount,
          },
        };
        break;
      }
      case "list_notifications": {
        const unreadOnly = args.unreadOnly !== false;
        let list = exec.notifications;
        if (unreadOnly) list = list.filter((n) => !n.read);
        result = {
          ok: true,
          notifications: list.slice(0, 20).map((n) => ({
            id: n.id,
            title: n.title,
            read: n.read,
          })),
        };
        break;
      }
      case "mark_all_notifications_read": {
        exec.markAllNotificationsRead();
        result = { ok: true };
        audit(exec, name, true, "Marked all notifications read");
        break;
      }
      default:
        result = { ok: false, error: `Unknown tool: ${name}` };
    }

    if (!result.ok && "error" in result) {
      audit(exec, name, false, String(result.error));
    }

    return JSON.stringify(result);
  } catch (e) {
    const err = e instanceof Error ? e.message : "Tool failed";
    audit(exec, name, false, err);
    return JSON.stringify({ ok: false, error: err });
  }
}