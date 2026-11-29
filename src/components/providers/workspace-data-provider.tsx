"use client";

import {
  newId,
  type RecordsSnapshot,
} from "@/lib/records-storage";
import {
  fetchRecordsRemote,
  persistRecordsRemote,
} from "@/lib/records-remote";
import { APP_STORAGE_PURGED } from "@/lib/production-storage";
import type {
  AppNotification,
  CalendarEvent,
  Contact,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/lib/types/records";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { applyTaskChanges } from "@/lib/task-followup";
import { reconcileNotifications } from "@/lib/notification-sync";
import { applyGoogleLinks } from "@/lib/calendar-google-links";
import {
  deleteGoogleCalendarEvent,
  mergeGoogleEvents,
  pullGoogleCalendar,
  pushGoogleCalendarEvent,
} from "@/lib/calendar-google-client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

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

type WorkspaceDataContextValue = {
  hydrated: boolean;
  tasksForWorkspace: Task[];
  contactsForWorkspace: Contact[];
  notificationsForWorkspace: AppNotification[];
  unreadNotificationCount: number;
  taskStats: {
    dueToday: number;
    overdue: number;
    open: number;
    completed: number;
    suggested: number;
  };
  eventsForWorkspace: CalendarEvent[];
  reportSummary: {
    tasksTotal: number;
    tasksCompleted: number;
    contactsTotal: number;
    eventsUpcoming: number;
  };
  addTask: (input: {
    title: string;
    description?: string;
    priority?: TaskPriority;
    dueDate?: string;
    status?: TaskStatus;
  }) => Task;
  updateTaskStatus: (id: string, status: TaskStatus) => void;
  updateTask: (
    id: string,
    patch: Partial<
      Pick<
        Task,
        | "title"
        | "description"
        | "priority"
        | "dueDate"
        | "status"
        | "completedAt"
        | "startTarget"
        | "subtasks"
        | "blockedById"
        | "recurrence"
        | "assigneeRole"
      >
    >,
  ) => void;
  addEvent: (input: {
    title: string;
    description?: string;
    location?: string;
    startAt: string;
    endAt: string;
    allDay?: boolean;
    calendarLabel?: string;
    customCategory?: string;
    recurrence?: CalendarEvent["recurrence"];
    reminderMinutes?: number;
    attendees?: CalendarEvent["attendees"];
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
        | "calendarLabel"
        | "customCategory"
        | "recurrence"
        | "reminderMinutes"
        | "attendees"
      >
    >,
  ) => void;
  deleteEvent: (id: string) => void;
  syncGoogleCalendar: () => Promise<{
    reconnect: boolean;
    error: string | null;
    count: number;
    nextStart: string | null;
  }>;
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
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;
  searchRecords: (query: string) => {
    tasks: Task[];
    contacts: Contact[];
  };
};

const WorkspaceDataContext = createContext<WorkspaceDataContextValue | null>(
  null,
);

export function WorkspaceDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { activeWorkspace, workspaces } = useWorkspace();
  const [snapshot, setSnapshot] = useState<RecordsSnapshot>({
    tasks: [],
    contacts: [],
    notifications: [],
    events: [],
  });
  const [hydrated, setHydrated] = useState(false);
  const [useSupabase, setUseSupabase] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void fetchRecordsRemote()
        .then(({ snapshot, source }) => {
          if (cancelled) return;
          setSnapshot({
            ...snapshot,
            events: applyGoogleLinks(snapshot.events),
          });
          setUseSupabase(source === "supabase");
          setHydrated(true);
        })
        .catch(() => {
          if (cancelled) return;
          setSnapshot({ tasks: [], contacts: [], notifications: [], events: [] });
          setHydrated(true);
        });
    };
    load();
    window.addEventListener(APP_STORAGE_PURGED, load);
    return () => {
      cancelled = true;
      window.removeEventListener(APP_STORAGE_PURGED, load);
    };
  }, []);

  const persist = useCallback(
    (next: RecordsSnapshot) => {
      setSnapshot(next);
      if (useSupabase) {
        void persistRecordsRemote(next).catch((err) => {
          console.error("[records] Supabase persist failed", err);
        });
      }
    },
    [useSupabase],
  );

  useEffect(() => {
    if (!hydrated) return;
    const notifications = reconcileNotifications(snapshot, (id) =>
      workspaces.find((workspace) => workspace.id === id)?.preferences,
    );
    if (notifications === snapshot.notifications) return;
    persist({ ...snapshot, notifications });
  }, [hydrated, snapshot, workspaces, persist]);

  const workspaceId = activeWorkspace.id;

  const tasksForWorkspace = useMemo(
    () => snapshot.tasks.filter((t) => t.workspaceId === workspaceId),
    [snapshot.tasks, workspaceId],
  );

  const contactsForWorkspace = useMemo(
    () => snapshot.contacts.filter((c) => c.workspaceId === workspaceId),
    [snapshot.contacts, workspaceId],
  );

  const eventsForWorkspace = useMemo(
    () =>
      snapshot.events
        .filter((e) => e.workspaceId === workspaceId)
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
    [snapshot.events, workspaceId],
  );

  const notificationsForWorkspace = useMemo(
    () =>
      snapshot.notifications
        .filter((n) => n.workspaceId === workspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [snapshot.notifications, workspaceId],
  );

  const unreadNotificationCount = useMemo(
    () => notificationsForWorkspace.filter((n) => !n.read).length,
    [notificationsForWorkspace],
  );

  const taskStats = useMemo(
    () => ({
      dueToday: tasksForWorkspace.filter(isDueToday).length,
      overdue: tasksForWorkspace.filter(isOverdue).length,
      open: tasksForWorkspace.filter(
        (t) => t.status !== "completed" && t.status !== "cancelled",
      ).length,
      completed: tasksForWorkspace.filter((t) => t.status === "completed").length,
      suggested: tasksForWorkspace.filter((t) => t.status === "suggested").length,
    }),
    [tasksForWorkspace],
  );

  const reportSummary = useMemo(
    () => ({
      tasksTotal: tasksForWorkspace.length,
      tasksCompleted: taskStats.completed,
      contactsTotal: contactsForWorkspace.length,
      eventsUpcoming: eventsForWorkspace.length,
    }),
    [
      contactsForWorkspace.length,
      eventsForWorkspace.length,
      taskStats.completed,
      tasksForWorkspace.length,
    ],
  );

  const addTask = useCallback(
    (input: {
      title: string;
      description?: string;
      priority?: TaskPriority;
      dueDate?: string;
      status?: TaskStatus;
    }) => {
      const now = new Date().toISOString();
      const task: Task = {
        id: newId("tsk"),
        workspaceId,
        title: input.title.trim(),
        description: input.description?.trim() || undefined,
        status: input.status ?? "pending",
        priority: input.priority ?? "medium",
        dueDate: input.dueDate,
        assigneeRole: "executive",
        activity: [{ at: now, text: "Created" }],
        createdAt: now,
        updatedAt: now,
      };
      persist({
        ...snapshot,
        tasks: [...snapshot.tasks, task],
      });

      return task;
    },
    [persist, snapshot, workspaceId],
  );

  const updateTaskStatus = useCallback(
    (id: string, status: TaskStatus) => {
      const now = new Date().toISOString();
      const nextTasks = applyTaskChanges(snapshot.tasks, id, { status }, now, () =>
        newId("tsk"),
      );
      persist({ ...snapshot, tasks: nextTasks });
    },
    [persist, snapshot],
  );

  const updateTask = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          Task,
          | "title"
          | "description"
          | "priority"
          | "dueDate"
          | "status"
          | "completedAt"
          | "startTarget"
          | "subtasks"
          | "blockedById"
          | "recurrence"
          | "assigneeRole"
        >
      >,
    ) => {
      const now = new Date().toISOString();
      const nextTasks = applyTaskChanges(snapshot.tasks, id, patch, now, () =>
        newId("tsk"),
      );
      persist({ ...snapshot, tasks: nextTasks });
    },
    [persist, snapshot],
  );

  const addEvent = useCallback(
    (input: {
      title: string;
      description?: string;
      location?: string;
      startAt: string;
      endAt: string;
      allDay?: boolean;
      calendarLabel?: string;
      customCategory?: string;
      recurrence?: CalendarEvent["recurrence"];
      reminderMinutes?: number;
      attendees?: CalendarEvent["attendees"];
    }) => {
      const now = new Date().toISOString();
      const event: CalendarEvent = {
        id: newId("evt"),
        workspaceId,
        title: input.title.trim(),
        description: input.description?.trim() || undefined,
        location: input.location?.trim() || undefined,
        startAt: input.startAt,
        endAt: input.endAt,
        allDay: input.allDay ?? false,
        calendarLabel: input.calendarLabel?.trim() || "Executive calendar",
        customCategory: input.customCategory?.trim() || undefined,
        recurrence:
          input.recurrence && input.recurrence !== "none"
            ? input.recurrence
            : undefined,
        reminderMinutes: input.reminderMinutes,
        attendees:
          input.attendees && input.attendees.length > 0
            ? input.attendees
            : undefined,
        createdAt: now,
        updatedAt: now,
      };
      persist({ ...snapshot, events: [...snapshot.events, event] });
      void pushGoogleCalendarEvent(workspaceId, event);
      return event;
    },
    [persist, snapshot, workspaceId],
  );

  const updateEvent = useCallback(
    (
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
          | "calendarLabel"
          | "customCategory"
          | "recurrence"
          | "reminderMinutes"
          | "attendees"
        >
      >,
    ) => {
      const now = new Date().toISOString();
      const next = snapshot.events.map((e) =>
        e.id === id
          ? {
              ...e,
              ...patch,
              title: patch.title?.trim() ?? e.title,
              updatedAt: now,
            }
          : e,
      );
      persist({ ...snapshot, events: next });
      const saved = next.find((event) => event.id === id);
      if (saved) void pushGoogleCalendarEvent(workspaceId, saved);
    },
    [persist, snapshot, workspaceId],
  );

  const deleteEvent = useCallback(
    (id: string) => {
      const event = snapshot.events.find((item) => item.id === id);
      if (event) void deleteGoogleCalendarEvent(workspaceId, event);
      persist({
        ...snapshot,
        events: snapshot.events.filter((e) => e.id !== id),
      });
    },
    [persist, snapshot, workspaceId],
  );

  const syncGoogleCalendar = useCallback(async () => {
    const pulled = await pullGoogleCalendar(workspaceId);
    if (!pulled.ok) {
      return { reconnect: pulled.reconnect, error: pulled.error, count: 0, nextStart: null };
    }
    if (!pulled.connected) {
      return {
        reconnect: false,
        error: "Connect Google on this workspace first.",
        count: 0,
        nextStart: null,
      };
    }
    let count = 0;
    let nextStart: string | null = null;
    setSnapshot((prev) => {
      const events = mergeGoogleEvents(prev.events, pulled.events, workspaceId);
      const mine = events
        .filter((event) => event.workspaceId === workspaceId)
        .sort((a, b) => a.startAt.localeCompare(b.startAt));
      count = mine.length;
      const nowIso = new Date().toISOString();
      nextStart = mine.find((event) => event.startAt >= nowIso)?.startAt ?? mine[0]?.startAt ?? null;
      const next = { ...prev, events };
      if (useSupabase) {
        void persistRecordsRemote(next).catch((err) => {
          console.error("[records] Supabase persist failed", err);
        });
      }
      return next;
    });
    return { reconnect: false, error: null as string | null, count, nextStart };
  }, [useSupabase, workspaceId]);

  const addContact = useCallback(
    (input: {
      fullName: string;
      organization?: string;
      jobTitle?: string;
      email?: string;
      phone?: string;
      notes?: string;
    }) => {
      const now = new Date().toISOString();
      const contact: Contact = {
        id: newId("ctc"),
        workspaceId,
        fullName: input.fullName.trim(),
        organization: input.organization?.trim() || undefined,
        jobTitle: input.jobTitle?.trim() || undefined,
        email: input.email?.trim() || undefined,
        phone: input.phone?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      persist({ ...snapshot, contacts: [...snapshot.contacts, contact] });
      return contact;
    },
    [persist, snapshot, workspaceId],
  );

  const updateContact = useCallback(
    (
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
    ) => {
      const now = new Date().toISOString();
      const next = snapshot.contacts.map((c) =>
        c.id === id
          ? {
              ...c,
              ...patch,
              fullName: patch.fullName?.trim() ?? c.fullName,
              updatedAt: now,
            }
          : c,
      );
      persist({ ...snapshot, contacts: next });
    },
    [persist, snapshot],
  );

  const deleteContact = useCallback(
    (id: string) => {
      persist({
        ...snapshot,
        contacts: snapshot.contacts.filter((c) => c.id !== id),
      });
    },
    [persist, snapshot],
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      persist({
        ...snapshot,
        notifications: snapshot.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n,
        ),
      });
    },
    [persist, snapshot],
  );

  const markAllNotificationsRead = useCallback(() => {
    persist({
      ...snapshot,
      notifications: snapshot.notifications.map((n) =>
        n.workspaceId === workspaceId ? { ...n, read: true } : n,
      ),
    });
  }, [persist, snapshot, workspaceId]);

  const dismissNotification = useCallback(
    (id: string) => {
      persist({
        ...snapshot,
        notifications: snapshot.notifications.filter((n) => n.id !== id),
      });
    },
    [persist, snapshot],
  );

  const searchRecords = useCallback(
    (query: string) => {
      const q = query.trim().toLowerCase();
      if (!q) return { tasks: [], contacts: [] };
      const tasks = tasksForWorkspace.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description?.toLowerCase().includes(q) ?? false),
      );
      const contacts = contactsForWorkspace.filter(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          (c.organization?.toLowerCase().includes(q) ?? false) ||
          (c.email?.toLowerCase().includes(q) ?? false),
      );
      return { tasks, contacts };
    },
    [contactsForWorkspace, tasksForWorkspace],
  );

  const value = useMemo(
    () => ({
      hydrated,
      tasksForWorkspace,
      contactsForWorkspace,
      notificationsForWorkspace,
      unreadNotificationCount,
      taskStats,
      eventsForWorkspace,
      reportSummary,
      addTask,
      updateTaskStatus,
      updateTask,
      addEvent,
      updateEvent,
      deleteEvent,
      syncGoogleCalendar,
      addContact,
      updateContact,
      deleteContact,
      markNotificationRead,
      markAllNotificationsRead,
      dismissNotification,
      searchRecords,
    }),
    [
      hydrated,
      tasksForWorkspace,
      contactsForWorkspace,
      notificationsForWorkspace,
      unreadNotificationCount,
      taskStats,
      eventsForWorkspace,
      reportSummary,
      addTask,
      updateTaskStatus,
      updateTask,
      addEvent,
      updateEvent,
      deleteEvent,
      syncGoogleCalendar,
      addContact,
      updateContact,
      deleteContact,
      markNotificationRead,
      markAllNotificationsRead,
      dismissNotification,
      searchRecords,
    ],
  );

  return (
    <WorkspaceDataContext.Provider value={value}>
      {children}
    </WorkspaceDataContext.Provider>
  );
}

export function useWorkspaceData() {
  const ctx = useContext(WorkspaceDataContext);
  if (!ctx) {
    throw new Error(
      "useWorkspaceData must be used within WorkspaceDataProvider",
    );
  }
  return ctx;
}