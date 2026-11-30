"use client";

import type { AgentAttachment } from "@/lib/agent-attachments";
import {
  buildExecutiveBriefingPayload,
  EXECUTIVE_BRIEFING_PROMPT,
} from "@/lib/agent-briefing";
import {
  AgentRequestError,
  runAgentConversation,
  type AgentApprovalRequest,
} from "@/lib/agent-client";
import { buildAgentContextFromStorage } from "@/lib/agent-context-from-storage";
import { executeAgentTool, type AgentToolExecutor } from "@/lib/agent-tool-executor";
import { loadEmailAccounts } from "@/lib/email-accounts-storage";
import { saveMailDraft } from "@/lib/mail-drafts-storage";
import { loadRecords } from "@/lib/records-storage";
import { sanitizeAgentReply } from "@/lib/agent-sanitize-reply";
import { thinkingStepsForMessage } from "@/lib/agent-thinking-steps";
import {
  createEmptyThread,
  loadActiveThreadId,
  loadThreads,
  saveActiveThreadId,
  saveThreads,
  type AgentChatThread,
  type AgentMessage,
} from "@/lib/agent-chat-storage";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { APP_STORAGE_PURGED } from "@/lib/production-storage";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const SUGGESTED_PROMPTS = [
  "What needs my attention today?",
  "Summarize open tasks for this executive.",
  "Brief me on this week's calendar.",
  "Who are the key contacts in this workspace?",
];

function titleFromFirstUserMessage(msgs: AgentMessage[]) {
  const first = msgs.find((m) => m.role === "user");
  if (!first?.content) return "New chat";
  const t = first.content.trim();
  return t.length > 40 ? `${t.slice(0, 40)}…` : t;
}

function localFallbackReply(
  userText: string,
  attachments: AgentAttachment[],
  context: {
    executive: string;
    openTasks: number;
    dueToday: number;
    overdue: number;
    contacts: number;
    eventsThisWeek: number;
  },
  error?: string,
  rateLimited = false,
): string {
  const prefix = rateLimited
    ? `${error || "Pöü hit a usage limit. Try again in about a minute."}\n\nHere's the latest from this workspace:\n\n`
    : error
      ? `I couldn't reach the AI service (${error}). Here's what I know from your workspace:\n\n`
      : "";

  if (attachments.length > 0) {
    const names = attachments.map((a) => a.name).join(", ");
    return `${prefix}I saved ${attachments.length} attachment(s): ${names}. Connect Groq in .env.local for full analysis.`;
  }

  const lower = userText.toLowerCase();
  if (lower.includes("task") || lower.includes("attention")) {
    return `${prefix}For ${context.executive}: ${context.openTasks} open task(s), ${context.dueToday} due today, ${context.overdue} overdue.`;
  }
  if (lower.includes("meeting") || lower.includes("calendar")) {
    return `${prefix}${context.eventsThisWeek} upcoming event(s) on the calendar for ${context.executive}.`;
  }
  if (lower.includes("contact")) {
    return `${prefix}You have ${context.contacts} contact(s) in this workspace.`;
  }
  return `${prefix}I'm scoped to ${context.executive}. You have ${context.openTasks} open tasks and ${context.contacts} contacts in Pöü.`;
}

type AgentChatContextValue = {
  threads: AgentChatThread[];
  activeThreadId: string | null;
  messages: AgentMessage[];
  thinkingLabel: string | null;
  suggestedPrompts: string[];
  sendMessage: (text: string, attachments?: AgentAttachment[]) => void;
  pendingApprovals: AgentApprovalRequest[];
  resolveApproval: (token: string, approved: boolean) => void;
  startBriefingChat: () => void;
  newChat: () => void;
  selectThread: (id: string) => void;
  renameThread: (id: string, title: string) => void;
  deleteThread: (id: string) => void;
};

const AgentChatContext = createContext<AgentChatContextValue | null>(null);

export function AgentChatProvider({ children }: { children: React.ReactNode }) {
  const { activeWorkspace } = useWorkspace();
  const {
    taskStats,
    tasksForWorkspace,
    contactsForWorkspace,
    eventsForWorkspace,
    addTask,
    updateTask,
    addContact,
    updateContact,
    deleteContact,
    addEvent,
    updateEvent,
    deleteEvent,
    markAllNotificationsRead,
    searchRecords,
  } = useWorkspaceData();
  const [threads, setThreads] = useState<AgentChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [thinkingLabel, setThinkingLabel] = useState<string | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<AgentApprovalRequest[]>([]);
  const buildExecutorRef = useRef<(() => AgentToolExecutor) | null>(null);
  const thinkingTimersRef = useRef<{
    threadId: string;
    timeouts: number[];
    interval: number | null;
    abort: AbortController;
  } | null>(null);

  buildExecutorRef.current = () => {
    const rec = loadRecords();
    const ws = activeWorkspace.id;
    return {
      workspaceId: ws,
      addTask,
      updateTask,
      addContact,
      updateContact,
      deleteContact,
      addEvent,
      updateEvent,
      deleteEvent,
      saveMailDraft: (input) => {
        const d = saveMailDraft({
          workspaceId: ws,
          to: input.to,
          subject: input.subject,
          body: input.body,
        });
        return { savedAt: d?.savedAt ?? new Date().toISOString() };
      },
      markAllNotificationsRead,
      tasks: rec.tasks.filter((t) => t.workspaceId === ws),
      contacts: rec.contacts.filter((c) => c.workspaceId === ws),
      events: rec.events
        .filter((e) => e.workspaceId === ws)
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
      notifications: rec.notifications
        .filter((n) => n.workspaceId === ws)
        .map((n) => ({ id: n.id, title: n.title, read: n.read })),
      emailAccountCount: loadEmailAccounts().filter((a) => a.workspaceId === ws).length,
      searchRecords,
    };
  };

  const clearThinkingTimers = useCallback(() => {
    const t = thinkingTimersRef.current;
    if (!t) return;
    t.abort.abort();
    for (const id of t.timeouts) window.clearTimeout(id);
    if (t.interval != null) window.clearInterval(t.interval);
    thinkingTimersRef.current = null;
  }, []);

  useEffect(() => {
    return () => clearThinkingTimers();
  }, [clearThinkingTimers]);

  useEffect(() => {
    clearThinkingTimers();
    setThinkingLabel(null);
  }, [activeThreadId, activeWorkspace.id, clearThinkingTimers]);

  useEffect(() => {
    const hydrateThreads = () => {
      let loaded = loadThreads(activeWorkspace.id);
      let activeId = loadActiveThreadId(activeWorkspace.id);

      if (!loaded.length) {
        const t = createEmptyThread();
        loaded = [t];
        saveThreads(activeWorkspace.id, loaded);
        activeId = t.id;
        saveActiveThreadId(activeWorkspace.id, activeId);
      } else if (!activeId || !loaded.some((t) => t.id === activeId)) {
        activeId = loaded[0]!.id;
        saveActiveThreadId(activeWorkspace.id, activeId);
      }

      setThreads(loaded);
      setActiveThreadId(activeId);
    };

    hydrateThreads();
    window.addEventListener(APP_STORAGE_PURGED, hydrateThreads);
    return () => window.removeEventListener(APP_STORAGE_PURGED, hydrateThreads);
  }, [activeWorkspace.id]);

  const messages = useMemo(() => {
    const t = threads.find((x) => x.id === activeThreadId);
    return t?.messages ?? [];
  }, [threads, activeThreadId]);

  const persistThreads = useCallback(
    (next: AgentChatThread[]) => {
      setThreads(next);
      saveThreads(activeWorkspace.id, next);
    },
    [activeWorkspace.id],
  );

  const patchActiveMessages = useCallback(
    (msgs: AgentMessage[]) => {
      if (!activeThreadId) return;
      const now = new Date().toISOString();
      setThreads((prev) => {
        const next = prev.map((t) => {
          if (t.id !== activeThreadId) return t;
          const title =
            t.title === "New chat" && msgs.length
              ? titleFromFirstUserMessage(msgs)
              : t.title;
          return { ...t, messages: msgs, updatedAt: now, title };
        });
        saveThreads(activeWorkspace.id, next);
        return next;
      });
    },
    [activeThreadId, activeWorkspace.id],
  );

  const postIntoThread = useCallback(
    (
      threadId: string,
      prior: AgentMessage[],
      text: string,
      attachments: AgentAttachment[] = [],
    ) => {
      const trimmed = text.trim();
      if (!trimmed && attachments.length === 0) return;
      if (!threadId) return;

      clearThinkingTimers();

      const now = new Date().toISOString();
      const userMsg: AgentMessage = {
        id: `msg-${crypto.randomUUID()}`,
        role: "user",
        content: trimmed || (attachments.length ? "Shared attachments" : ""),
        attachments: attachments.length ? attachments : undefined,
        createdAt: now,
      };

      const withUser = [...prior, userMsg];
      setThreads((prev) => {
        const nowStamp = new Date().toISOString();
        const next = prev.map((t) => {
          if (t.id !== threadId) return t;
          const title =
            t.title === "New chat" && withUser.length
              ? titleFromFirstUserMessage(withUser)
              : t.title;
          return { ...t, messages: withUser, updatedAt: nowStamp, title };
        });
        saveThreads(activeWorkspace.id, next);
        return next;
      });

      const steps = thinkingStepsForMessage(trimmed, attachments);
      let stepIndex = 0;
      setThinkingLabel(steps[0] ?? "Thinking");

      const abort = new AbortController();
      const interval = window.setInterval(() => {
        stepIndex += 1;
        if (stepIndex < steps.length) {
          setThinkingLabel(steps[stepIndex]!);
        }
      }, 520);

      thinkingTimersRef.current = {
        threadId,
        timeouts: [],
        interval,
        abort,
      };

      const buildContext = () =>
        buildAgentContextFromStorage(
          activeWorkspace.id,
          activeWorkspace.displayName,
        );

      const getExecutor = () => buildExecutorRef.current!();

      void (async () => {
        let assistantText: string;
        try {
          const { message } = await runAgentConversation({
            context: buildContext(),
            history: prior,
            userText: trimmed,
            attachments,
            getExecutor,
            signal: abort.signal,
            onToolRound: () => setThinkingLabel("Updating workspace…"),
            onNeedsApproval: (request) => {
              setPendingApprovals((prev) =>
                prev.some((item) => item.token === request.token) ? prev : [...prev, request],
              );
            },
            refreshContext: buildContext,
          });
          assistantText = message;
        } catch (e) {
          if (abort.signal.aborted) return;
          const rateLimited =
            e instanceof AgentRequestError && e.code === "rate_limit";
          const err = e instanceof Error ? e.message : "Unknown error";
          const workspaceFallback = () =>
            localFallbackReply(
              trimmed,
              attachments,
              {
                executive: activeWorkspace.displayName,
                openTasks: taskStats.open,
                dueToday: taskStats.dueToday,
                overdue: taskStats.overdue,
                contacts: contactsForWorkspace.length,
                eventsThisWeek: eventsForWorkspace.length,
              },
              err,
              rateLimited,
            );
          if (trimmed.toLowerCase().includes("briefing")) {
            const brief = buildExecutiveBriefingPayload(activeWorkspace.id);
            const briefText = `Today's brief: ${brief.unreadMailThreads} unread mail thread${brief.unreadMailThreads === 1 ? "" : "s"}. ${brief.openTaskCount} open task${brief.openTaskCount === 1 ? "" : "s"}, ${brief.tasksDueToday.length} due today, ${brief.overdueTasks.length} overdue. ${brief.upcomingMeetings.length} meeting${brief.upcomingMeetings.length === 1 ? "" : "s"} in the next 7 days.${brief.recentUnreadMail.length ? ` Latest unread: ${brief.recentUnreadMail.map((m) => `${m.from} — ${m.subject}`).join("; ")}.` : ""}`;
            assistantText = sanitizeAgentReply(
              rateLimited ? `${err}\n\n${briefText}` : briefText,
            );
          } else assistantText = sanitizeAgentReply(workspaceFallback());
        }

        if (thinkingTimersRef.current?.threadId !== threadId) return;
        clearThinkingTimers();
        setThinkingLabel(null);

        const assistantMsg: AgentMessage = {
          id: `msg-${crypto.randomUUID()}`,
          role: "assistant",
          content: assistantText,
          createdAt: new Date().toISOString(),
        };
        setThreads((prev) => {
          const nowStamp = new Date().toISOString();
          const next = prev.map((t) => {
            if (t.id !== threadId) return t;
            const title =
              t.title === "New chat"
                ? titleFromFirstUserMessage([...withUser, assistantMsg])
                : t.title;
            return {
              ...t,
              messages: [...withUser, assistantMsg],
              updatedAt: nowStamp,
              title,
            };
          });
          saveThreads(activeWorkspace.id, next);
          return next;
        });
      })();
    },
    [
      activeWorkspace.displayName,
      activeWorkspace.id,
      clearThinkingTimers,
      contactsForWorkspace,
      eventsForWorkspace,
      taskStats,
      addTask,
      updateTask,
      addContact,
      updateContact,
      deleteContact,
      addEvent,
      updateEvent,
      deleteEvent,
      markAllNotificationsRead,
      searchRecords,
    ],
  );

  const sendMessage = useCallback(
    (text: string, attachments: AgentAttachment[] = []) => {
      if (!activeThreadId || thinkingLabel) return;
      postIntoThread(activeThreadId, messages, text, attachments);
    },
    [activeThreadId, thinkingLabel, messages, postIntoThread],
  );

  const startBriefingChat = useCallback(() => {
    clearThinkingTimers();
    setThinkingLabel(null);
    const thread = createEmptyThread();
    thread.title = "Daily briefing";
    const next = [thread, ...threads];
    persistThreads(next);
    setActiveThreadId(thread.id);
    saveActiveThreadId(activeWorkspace.id, thread.id);
    postIntoThread(thread.id, [], EXECUTIVE_BRIEFING_PROMPT, []);
  }, [
    activeWorkspace.id,
    clearThinkingTimers,
    persistThreads,
    postIntoThread,
    threads,
  ]);

  const newChat = useCallback(() => {
    clearThinkingTimers();
    setThinkingLabel(null);
    const t = createEmptyThread();
    const next = [t, ...threads];
    persistThreads(next);
    setActiveThreadId(t.id);
    saveActiveThreadId(activeWorkspace.id, t.id);
  }, [activeWorkspace.id, clearThinkingTimers, persistThreads, threads]);

  const selectThread = useCallback(
    (id: string) => {
      clearThinkingTimers();
      setThinkingLabel(null);
      setActiveThreadId(id);
      saveActiveThreadId(activeWorkspace.id, id);
    },
    [activeWorkspace.id, clearThinkingTimers],
  );

  const renameThread = useCallback(
    (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const next = threads.map((t) =>
        t.id === id ? { ...t, title: trimmed, updatedAt: new Date().toISOString() } : t,
      );
      persistThreads(next);
    },
    [persistThreads, threads],
  );

  const deleteThread = useCallback(
    (id: string) => {
      let next = threads.filter((t) => t.id !== id);
      if (!next.length) {
        const t = createEmptyThread();
        next = [t];
      }
      persistThreads(next);
      if (activeThreadId === id) {
        clearThinkingTimers();
        setThinkingLabel(null);
        const newActive = next[0]!.id;
        setActiveThreadId(newActive);
        saveActiveThreadId(activeWorkspace.id, newActive);
      }
    },
    [activeThreadId, activeWorkspace.id, clearThinkingTimers, persistThreads, threads],
  );

  const resolveApproval = useCallback(
    (token: string, approved: boolean) => {
      const request = pendingApprovals.find((item) => item.token === token);
      setPendingApprovals((prev) => prev.filter((item) => item.token !== token));
      if (!request || !activeThreadId) return;
      const executor = buildExecutorRef.current;
      void (async () => {
        let text = "Declined. Nothing was changed.";
        if (approved && executor) {
          const raw = await executeAgentTool(request.name, request.argsJson, executor());
          try {
            const parsed = JSON.parse(raw) as { ok?: boolean; error?: string; title?: string };
            text = parsed.ok
              ? `Approved. ${request.summary}.`
              : `Could not finish that: ${parsed.error ?? "unknown error"}`;
          } catch {
            text = approved ? `Approved. ${request.summary}.` : text;
          }
        }
        const note: AgentMessage = {
          id: `msg-${crypto.randomUUID()}`,
          role: "assistant",
          content: text,
          createdAt: new Date().toISOString(),
        };
        setThreads((prev) => {
          const next = prev.map((thread) =>
            thread.id === activeThreadId
              ? { ...thread, messages: [...thread.messages, note], updatedAt: note.createdAt }
              : thread,
          );
          saveThreads(activeWorkspace.id, next);
          return next;
        });
      })();
    },
    [activeThreadId, activeWorkspace.id, pendingApprovals],
  );

  const value = useMemo(
    () => ({
      threads,
      activeThreadId,
      messages,
      thinkingLabel,
      suggestedPrompts: SUGGESTED_PROMPTS,
      sendMessage,
      pendingApprovals,
      resolveApproval,
      startBriefingChat,
      newChat,
      selectThread,
      renameThread,
      deleteThread,
    }),
    [
      threads,
      activeThreadId,
      messages,
      thinkingLabel,
      sendMessage,
      pendingApprovals,
      resolveApproval,
      startBriefingChat,
      newChat,
      selectThread,
      renameThread,
      deleteThread,
    ],
  );

  return (
    <AgentChatContext.Provider value={value}>{children}</AgentChatContext.Provider>
  );
}

export function useAgentChat() {
  const ctx = useContext(AgentChatContext);
  if (!ctx) throw new Error("useAgentChat must be used within AgentChatProvider");
  return ctx;
}