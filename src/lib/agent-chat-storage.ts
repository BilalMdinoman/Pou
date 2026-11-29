import type { AgentAttachment } from "@/lib/agent-attachments";

export type AgentMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: AgentAttachment[];
  createdAt: string;
};

export type AgentChatThread = {
  id: string;
  title: string;
  messages: AgentMessage[];
  createdAt: string;
  updatedAt: string;
};

const THREADS_KEY = "pou-agent-threads-v1";
const ACTIVE_KEY = "pou-agent-active-v1";
const LEGACY_MSG_KEY = "pou-agent-chats-v2";

function readAllThreads(): Record<string, AgentChatThread[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(THREADS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, AgentChatThread[]>;
    const legacy = localStorage.getItem(LEGACY_MSG_KEY);
    if (legacy) {
      const old = JSON.parse(legacy) as Record<string, AgentMessage[]>;
      const migrated: Record<string, AgentChatThread[]> = {};
      for (const [wsId, messages] of Object.entries(old)) {
        if (!messages.length) {
          migrated[wsId] = [];
          continue;
        }
        const now = messages[0]!.createdAt;
        migrated[wsId] = [
          {
            id: `thr-${crypto.randomUUID()}`,
            title: titleFromMessages(messages),
            messages,
            createdAt: now,
            updatedAt: messages[messages.length - 1]!.createdAt,
          },
        ];
      }
      localStorage.setItem(THREADS_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return {};
  } catch {
    return {};
  }
}

function titleFromMessages(messages: AgentMessage[]) {
  const first = messages.find((m) => m.role === "user");
  if (!first?.content) return "Chat";
  const t = first.content.trim();
  return t.length > 36 ? `${t.slice(0, 36)}…` : t;
}

export function loadThreads(workspaceId: string): AgentChatThread[] {
  if (typeof window === "undefined") return [];
  const all = readAllThreads();
  return (all[workspaceId] ?? []).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function saveThreads(workspaceId: string, threads: AgentChatThread[]) {
  if (typeof window === "undefined") return;
  const all = readAllThreads();
  all[workspaceId] = threads;
  localStorage.setItem(THREADS_KEY, JSON.stringify(all));
}

export function loadActiveThreadId(workspaceId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[workspaceId] ?? null;
  } catch {
    return null;
  }
}

export function saveActiveThreadId(workspaceId: string, threadId: string) {
  if (typeof window === "undefined") return;
  const raw = localStorage.getItem(ACTIVE_KEY);
  const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
  map[workspaceId] = threadId;
  localStorage.setItem(ACTIVE_KEY, JSON.stringify(map));
}

export function createEmptyThread(): AgentChatThread {
  const now = new Date().toISOString();
  return {
    id: `thr-${crypto.randomUUID()}`,
    title: "New chat",
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}