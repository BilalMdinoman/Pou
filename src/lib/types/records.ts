export type TaskStatus =
  | "suggested"
  | "pending"
  | "in_progress"
  | "waiting"
  | "completed"
  | "cancelled";

export type TaskPriority = "low" | "medium" | "high";

export type TaskStartTarget =
  | { kind: "mail_thread"; threadId: string; messageId?: string }
  | { kind: "mail_compose"; to?: string; subject?: string }
  | { kind: "calendar"; date?: string }
  | { kind: "calendar_new" }
  | { kind: "agent"; prompt?: string };

export type TaskRole = "operator" | "executive";
export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly";

export type TaskSubtask = {
  id: string;
  title: string;
  done: boolean;
};

export type TaskActivity = {
  at: string;
  text: string;
};

export type Task = {
  id: string;
  workspaceId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string;
  startTarget?: TaskStartTarget;
  subtasks?: TaskSubtask[];
  blockedById?: string;
  recurrence?: TaskRecurrence;
  assigneeRole?: TaskRole;
  activity?: TaskActivity[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
};

export type Contact = {
  id: string;
  workspaceId: string;
  fullName: string;
  organization?: string;
  jobTitle?: string;
  email?: string;
  phone?: string;
  notes?: string;
  /** Saved portrait, when the contact record has one. */
  photoUrl?: string;
  createdAt: string;
  updatedAt: string;
};

export type NotificationKind =
  | "task_reminder"
  | "task_overdue"
  | "info"
  | "integration";

export type EventRecurrence =
  | "none"
  | "daily"
  | "weekly"
  | "monthly"
  | "yearly";

export type EventAttendee = {
  email: string;
  name?: string;
};

export type CalendarEvent = {
  id: string;
  workspaceId: string;
  title: string;
  description?: string;
  location?: string;
  /** Zoom, Google Meet, or other conference URL when the calendar provides one. */
  meetingUrl?: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  calendarLabel?: string;
  /** When category is Other — shown like Google Calendar custom type */
  customCategory?: string;
  recurrence?: EventRecurrence;
  /** Minutes before start (e.g. 15, 60). Synced with Google later. */
  reminderMinutes?: number;
  attendees?: EventAttendee[];
  googleCalendarId?: string;
  googleEventId?: string;
  createdAt: string;
  updatedAt: string;
};

export type AppNotification = {
  id: string;
  workspaceId: string;
  kind: NotificationKind;
  title: string;
  body?: string;
  href?: string;
  read: boolean;
  createdAt: string;
};