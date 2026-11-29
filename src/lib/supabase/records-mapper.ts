import type {
  AppNotification,
  CalendarEvent,
  Contact,
  Task,
} from "@/lib/types/records";
import type { RecordsSnapshot } from "@/lib/records-storage";

type TaskRow = {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  due_date: string | null;
  start_target: unknown;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

type ContactRow = {
  id: string;
  workspace_id: string;
  full_name: string;
  organization: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type NotificationRow = {
  id: string;
  workspace_id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  created_at: string;
};

type EventRow = {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  location: string | null;
  start_at: string;
  end_at: string;
  all_day: boolean;
  calendar_label: string | null;
  custom_category: string | null;
  recurrence: string | null;
  reminder_minutes: number | null;
  attendees: unknown;
  created_at: string;
  updated_at: string;
};

function taskDetails(task: Task) {
  const details: Record<string, unknown> = {};
  if (task.subtasks?.length) details.subtasks = task.subtasks;
  if (task.blockedById) details.blockedById = task.blockedById;
  if (task.recurrence && task.recurrence !== "none") details.recurrence = task.recurrence;
  if (task.assigneeRole) details.assigneeRole = task.assigneeRole;
  if (task.activity?.length) details.activity = task.activity.slice(-30);
  return details;
}

function taskFromRow(r: TaskRow): Task {
  const raw =
    r.start_target && typeof r.start_target === "object"
      ? (r.start_target as Record<string, unknown>)
      : null;
  const packed =
    raw?.pouDetails && typeof raw.pouDetails === "object"
      ? (raw.pouDetails as Partial<Task>)
      : {};
  const startTarget =
    raw && typeof raw.kind === "string"
      ? (Object.fromEntries(Object.entries(raw).filter(([key]) => key !== "pouDetails")) as Task["startTarget"])
      : undefined;
  return {
    id: r.id,
    workspaceId: r.workspace_id,
    title: r.title,
    description: r.description ?? undefined,
    status: r.status as Task["status"],
    priority: r.priority as Task["priority"],
    dueDate: r.due_date ?? undefined,
    startTarget,
    subtasks: packed.subtasks,
    blockedById: packed.blockedById,
    recurrence: packed.recurrence,
    assigneeRole: packed.assigneeRole,
    activity: packed.activity,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    completedAt: r.completed_at ?? undefined,
  };
}

function taskToRow(t: Task): TaskRow {
  const details = taskDetails(t);
  const start = t.startTarget ? { ...t.startTarget } : {};
  const start_target =
    t.startTarget || Object.keys(details).length
      ? { ...start, ...(Object.keys(details).length ? { pouDetails: details } : {}) }
      : null;
  return {
    id: t.id,
    workspace_id: t.workspaceId,
    title: t.title,
    description: t.description ?? null,
    status: t.status,
    priority: t.priority,
    due_date: t.dueDate ?? null,
    start_target,
    created_at: t.createdAt,
    updated_at: t.updatedAt,
    completed_at: t.completedAt ?? null,
  };
}

function contactFromRow(r: ContactRow): Contact {
  return {
    id: r.id,
    workspaceId: r.workspace_id,
    fullName: r.full_name,
    organization: r.organization ?? undefined,
    jobTitle: r.job_title ?? undefined,
    email: r.email ?? undefined,
    phone: r.phone ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function contactToRow(c: Contact): ContactRow {
  return {
    id: c.id,
    workspace_id: c.workspaceId,
    full_name: c.fullName,
    organization: c.organization ?? null,
    job_title: c.jobTitle ?? null,
    email: c.email ?? null,
    phone: c.phone ?? null,
    notes: c.notes ?? null,
    created_at: c.createdAt,
    updated_at: c.updatedAt,
  };
}

function notificationFromRow(r: NotificationRow): AppNotification {
  return {
    id: r.id,
    workspaceId: r.workspace_id,
    kind: r.kind as AppNotification["kind"],
    title: r.title,
    body: r.body ?? undefined,
    href: r.href ?? undefined,
    read: r.read,
    createdAt: r.created_at,
  };
}

function notificationToRow(n: AppNotification): NotificationRow {
  return {
    id: n.id,
    workspace_id: n.workspaceId,
    kind: n.kind,
    title: n.title,
    body: n.body ?? null,
    href: n.href ?? null,
    read: n.read,
    created_at: n.createdAt,
  };
}

function eventFromRow(r: EventRow): CalendarEvent {
  return {
    id: r.id,
    workspaceId: r.workspace_id,
    title: r.title,
    description: r.description ?? undefined,
    location: r.location ?? undefined,
    startAt: r.start_at,
    endAt: r.end_at,
    allDay: r.all_day,
    calendarLabel: r.calendar_label ?? undefined,
    customCategory: r.custom_category ?? undefined,
    recurrence: (r.recurrence as CalendarEvent["recurrence"]) ?? undefined,
    reminderMinutes: r.reminder_minutes ?? undefined,
    attendees: (r.attendees as CalendarEvent["attendees"]) ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function eventToRow(e: CalendarEvent): EventRow {
  return {
    id: e.id,
    workspace_id: e.workspaceId,
    title: e.title,
    description: e.description ?? null,
    location: e.location ?? null,
    start_at: e.startAt,
    end_at: e.endAt,
    all_day: e.allDay,
    calendar_label: e.calendarLabel ?? null,
    custom_category: e.customCategory ?? null,
    recurrence: e.recurrence ?? null,
    reminder_minutes: e.reminderMinutes ?? null,
    attendees: e.attendees ?? null,
    created_at: e.createdAt,
    updated_at: e.updatedAt,
  };
}

export function snapshotFromRows(input: {
  tasks: TaskRow[];
  contacts: ContactRow[];
  notifications: NotificationRow[];
  events: EventRow[];
}): RecordsSnapshot {
  return {
    tasks: input.tasks.map(taskFromRow),
    contacts: input.contacts.map(contactFromRow),
    notifications: input.notifications.map(notificationFromRow),
    events: input.events.map(eventFromRow),
  };
}

export function rowsFromSnapshot(snapshot: RecordsSnapshot) {
  return {
    tasks: snapshot.tasks.map(taskToRow),
    contacts: snapshot.contacts.map(contactToRow),
    notifications: snapshot.notifications.map(notificationToRow),
    events: snapshot.events.map(eventToRow),
  };
}