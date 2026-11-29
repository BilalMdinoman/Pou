import type { AgentAttachment } from "@/lib/agent-attachments";
import type { MailGmailAttachment } from "@/lib/mail-gmail-types";
import { rememberSenderPhoto } from "@/lib/sender-photo-cache";
import { saveMailBodies } from "@/lib/mail-body-store";

export type MailFolder = "inbox" | "sent" | "starred" | "archive";

export type MailMessage = {
  id: string;
  /** Gmail API message id (without `gmail-` prefix). */
  gmailId?: string;
  rfcMessageId?: string;
  workspaceId: string;
  accountId: string;
  folder: MailFolder;
  /** Gmail label ids (e.g. INBOX, SENT) for correct folder tabs. */
  gmailLabelIds?: string[];
  threadId: string;
  fromName: string;
  fromEmail: string;
  fromPhotoUrl?: string;
  to: string;
  subject: string;
  preview: string;
  body: string;
  bodyHtml?: string;
  unread: boolean;
  starred: boolean;
  hasAttachment: boolean;
  attachments?: AgentAttachment[];
  gmailAttachments?: MailGmailAttachment[];
  receivedAt: string;
};

const KEY = "pou-mail-messages-v1";

export function loadMailMessages(): MailMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return JSON.parse(raw) as MailMessage[];
  } catch {
    return [];
  }
}

export function saveMailMessages(messages: MailMessage[]) {
  if (typeof window === "undefined") return;
  void saveMailBodies(messages).catch(() => undefined);
  const attempts: MailMessage[][] = [
    messages,
    messages.map((m) => ({
      ...m,
      bodyHtml: undefined,
      body: m.body.slice(0, 800),
    })),
    messages.map((m) => ({
      ...m,
      bodyHtml: undefined,
      body: m.preview || m.body.slice(0, 160),
      gmailAttachments: undefined,
      attachments: undefined,
    })),
  ];
  for (const attempt of attempts) {
    try {
      localStorage.setItem(KEY, JSON.stringify(attempt));
      notifyMailUpdated();
      return;
    } catch {
      /* quota — try a smaller copy; full bodies stay in IndexedDB */
    }
  }
  const newest = [...messages]
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .slice(0, 500)
    .map((m) => ({
      ...m,
      bodyHtml: undefined,
      body: m.preview || m.body.slice(0, 140),
      gmailAttachments: undefined,
      attachments: undefined,
    }));
  try {
    localStorage.setItem(KEY, JSON.stringify(newest));
  } catch {
    /* metadata could not be stored */
  }
  notifyMailUpdated();
}

/** Replace cached Gmail inbox rows for an account after server sync. */
/** Align cached rows when the local account id is updated to match Supabase. */
export function remapMailMessagesAccountId(
  workspaceId: string,
  fromAccountId: string,
  toAccountId: string,
) {
  if (fromAccountId === toAccountId) return;
  const all = loadMailMessages();
  let changed = false;
  const next = all.map((m) => {
    if (m.workspaceId === workspaceId && m.accountId === fromAccountId) {
      changed = true;
      return { ...m, accountId: toAccountId };
    }
    return m;
  });
  if (changed) saveMailMessages(next);
}

export function removeMailForAccount(workspaceId: string, accountId: string) {
  const all = loadMailMessages();
  const next = all.filter(
    (m) => !(m.workspaceId === workspaceId && m.accountId === accountId),
  );
  if (next.length !== all.length) saveMailMessages(next);
}

/** Replace all Gmail-cached rows for this account (inbox + sent + more). */
export function mergeGmailAccount(
  workspaceId: string,
  accountId: string,
  incoming: MailMessage[],
) {
  const all = loadMailMessages().filter(
    (m) =>
      !(
        m.workspaceId === workspaceId &&
        m.accountId === accountId &&
        m.id.startsWith("gmail-")
      ),
  );
  for (const m of incoming) {
    if (m.fromPhotoUrl && m.fromEmail) {
      rememberSenderPhoto(m.fromEmail, m.fromPhotoUrl);
    }
  }
  saveMailMessages([...all, ...incoming]);
}

/** Merge new/updated Gmail rows without deleting existing mail. */
export function upsertGmailMessages(
  workspaceId: string,
  accountId: string,
  incoming: MailMessage[],
) {
  if (!incoming.length) return;
  const all = loadMailMessages();
  const byId = new Map(all.map((m) => [m.id, m]));
  for (const raw of incoming) {
    const m = { ...raw, workspaceId, accountId };
    if (m.fromPhotoUrl && m.fromEmail) {
      rememberSenderPhoto(m.fromEmail, m.fromPhotoUrl);
    }
    const prev = byId.get(m.id);
    const next = applyReadStamp(
      !prev
        ? m
        : {
            ...prev,
            ...m,
            body: (m.body?.length ?? 0) >= (prev.body?.length ?? 0) ? m.body : prev.body,
            bodyHtml:
              (m.bodyHtml?.length ?? 0) >= (prev.bodyHtml?.length ?? 0)
                ? m.bodyHtml
                : prev.bodyHtml,
            gmailLabelIds: m.gmailLabelIds?.length ? m.gmailLabelIds : prev.gmailLabelIds,
          },
    );
    byId.set(m.id, next);
  }
  saveMailMessages(Array.from(byId.values()));
}

/** Remove locally invented sent rows (keep only Gmail-synced `gmail-*`). */
export function purgeFakeSentMessages(
  workspaceId: string,
  accountId: string,
): number {
  const all = loadMailMessages();
  const before = all.length;
  const next = all.filter(
    (m) =>
      !(
        m.workspaceId === workspaceId &&
        m.accountId === accountId &&
        m.folder === "sent" &&
        !m.id.startsWith("gmail-")
      ),
  );
  if (next.length !== before) saveMailMessages(next);
  return before - next.length;
}

export function existingGmailIdsForAccount(
  workspaceId: string,
  accountId: string,
): string[] {
  return loadMailMessages()
    .filter(
      (m) =>
        m.workspaceId === workspaceId &&
        m.accountId === accountId &&
        m.id.startsWith("gmail-"),
    )
    .map((m) => m.gmailId ?? m.id.replace(/^gmail-/, ""));
}

/** @deprecated use mergeGmailAccount */
export function mergeGmailInbox(
  workspaceId: string,
  accountId: string,
  incoming: MailMessage[],
) {
  mergeGmailAccount(workspaceId, accountId, incoming);
}

export const MAIL_STORAGE_EVENT = "pou-mail-updated";

const READ_KEY = "pou-mail-read-threads-v1";

function loadReadMap(): Record<string, Record<string, string>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(READ_KEY);
    return raw ? (JSON.parse(raw) as Record<string, Record<string, string>>) : {};
  } catch {
    return {};
  }
}

function saveReadMap(map: Record<string, Record<string, string>>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(READ_KEY, JSON.stringify(map));
}

export function noteThreadRead(
  workspaceId: string,
  threadId: string,
  through: string,
) {
  const map = loadReadMap();
  const prev = map[workspaceId]?.[threadId];
  const nextThrough =
    prev && Date.parse(prev) > Date.parse(through) ? prev : through;
  map[workspaceId] = { ...(map[workspaceId] ?? {}), [threadId]: nextThrough };
  saveReadMap(map);
}

export function clearThreadRead(workspaceId: string, threadId: string) {
  const map = loadReadMap();
  if (!map[workspaceId]?.[threadId]) return;
  delete map[workspaceId][threadId];
  saveReadMap(map);
}

/** Messages already on screen when the thread was opened stay read across later syncs. */
export function applyReadStamp(message: MailMessage): MailMessage {
  const readAt = loadReadMap()[message.workspaceId]?.[message.threadId];
  if (!readAt) return message;
  if (Date.parse(message.receivedAt) > Date.parse(readAt)) return message;
  if (!message.unread && !(message.gmailLabelIds ?? []).includes("UNREAD")) {
    return message;
  }
  return {
    ...message,
    unread: false,
    gmailLabelIds: (message.gmailLabelIds ?? []).filter((label) => label !== "UNREAD"),
  };
}

function notifyMailUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(MAIL_STORAGE_EVENT));
}

export type MailMoveAction = "trash" | "archive" | "inbox";

/** Hide trashed mail from every folder list. Gmail still has it in Trash. */
export function moveThreadsLocal(
  workspaceId: string,
  threadIds: string[],
  action: MailMoveAction,
) {
  const wanted = new Set(threadIds);
  if (!wanted.size) return;
  const next = loadMailMessages().map((m) => {
    if (m.workspaceId !== workspaceId || !wanted.has(m.threadId)) return m;
    const labels = new Set(m.gmailLabelIds ?? []);
    if (action === "trash") {
      labels.add("TRASH");
      labels.delete("INBOX");
      return {
        ...m,
        folder: "archive" as const,
        gmailLabelIds: [...labels],
        unread: false,
      };
    }
    if (action === "archive") {
      labels.delete("INBOX");
      labels.delete("TRASH");
      return { ...m, folder: "archive" as const, gmailLabelIds: [...labels] };
    }
    labels.add("INBOX");
    labels.delete("TRASH");
    return { ...m, folder: "inbox" as const, gmailLabelIds: [...labels] };
  });
  saveMailMessages(next);
}

export function messageBelongsInFolder(
  m: MailMessage,
  folder: MailFolder,
): boolean {
  const labels = m.gmailLabelIds;
  if (labels?.includes("TRASH")) return false;
  if (folder === "starred") return m.starred;
  if (folder === "archive") {
    return m.folder === "archive";
  }
  if (folder === "sent") {
    return m.folder === "sent" || Boolean(labels?.includes("SENT"));
  }
  if (folder === "inbox") {
    if (m.folder === "archive") return false;
    return m.folder === "inbox" || Boolean(labels?.includes("INBOX"));
  }
  return m.folder === folder;
}

export function mailMessagesForWorkspace(
  workspaceId: string,
  folder: MailFolder,
): MailMessage[] {
  return loadMailMessages()
    .filter((m) => m.workspaceId === workspaceId)
    .filter((m) => messageBelongsInFolder(m, folder))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

export function mailStatsForWorkspace(workspaceId: string) {
  const msgs = loadMailMessages().filter((m) => m.workspaceId === workspaceId);
  const inbox = msgs.filter((m) => m.folder === "inbox");
  return {
    unreadImportant: inbox.filter((m) => m.unread && m.starred).length,
    awaitingReply: inbox.filter((m) => m.unread).length,
    totalInbox: inbox.length,
  };
}

export function findMailMessage(id: string) {
  return loadMailMessages().find((m) => m.id === id) ?? null;
}

export function threadMessages(threadId: string) {
  return loadMailMessages()
    .filter((m) => m.threadId === threadId)
    .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
}

/** Combine stored rows with a fresh Gmail thread. Longer bodies win. */
export function mergeMailMessagesById(
  ...groups: MailMessage[][]
): MailMessage[] {
  const byId = new Map<string, MailMessage>();
  for (const group of groups) {
    for (const m of group) {
      const prev = byId.get(m.id);
      if (!prev) {
        byId.set(m.id, m);
        continue;
      }
      byId.set(m.id, {
        ...prev,
        ...m,
        body: (m.body?.length ?? 0) >= (prev.body?.length ?? 0) ? m.body : prev.body,
        bodyHtml:
          (m.bodyHtml?.length ?? 0) >= (prev.bodyHtml?.length ?? 0)
            ? m.bodyHtml
            : prev.bodyHtml,
        gmailLabelIds: m.gmailLabelIds?.length ? m.gmailLabelIds : prev.gmailLabelIds,
        preview: m.preview || prev.preview,
      });
    }
  }
  return [...byId.values()].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
}

/** One row per thread (latest message) for inbox-style lists. */
export function uniqueThreadHeads(messages: MailMessage[]): MailMessage[] {
  const byThread = new Map<string, MailMessage>();
  for (const m of messages) {
    const existing = byThread.get(m.threadId);
    if (!existing || m.receivedAt > existing.receivedAt) {
      byThread.set(m.threadId, m);
    }
  }
  return [...byThread.values()].sort((a, b) =>
    b.receivedAt.localeCompare(a.receivedAt),
  );
}

/** Merge thread-level unread/starred onto list row heads. */
export function enrichThreadHeads(
  folderMessages: MailMessage[],
  allWorkspaceMessages: MailMessage[],
): MailMessage[] {
  const heads = uniqueThreadHeads(folderMessages);
  return heads.map((head) => {
    const inThread = allWorkspaceMessages.filter(
      (m) => m.threadId === head.threadId,
    );
    return {
      ...head,
      unread: inThread.some((m) => applyReadStamp(m).unread),
      starred: inThread.some((m) => m.starred),
      hasAttachment: inThread.some((m) => m.hasAttachment),
    };
  });
}

export function workspaceMailMessages(workspaceId: string) {
  return loadMailMessages().filter((m) => m.workspaceId === workspaceId);
}

export type MailboxCounts = {
  inboxUnread: number;
  inboxUnopened: number;
  starredThreads: number;
  drafts: number;
};

export function mailboxCounts(
  workspaceId: string,
  draftsCount: number,
  openedThreadIds: Set<string>,
  accountId?: string | null,
): MailboxCounts {
  const all = workspaceMailMessages(workspaceId).filter((m) =>
    accountId ? m.accountId === accountId : true,
  );
  const inboxHeads = enrichThreadHeads(
    all.filter((m) => m.folder === "inbox"),
    all,
  );
  const starredHeads = enrichThreadHeads(
    all.filter((m) => m.starred || m.folder === "starred"),
    all,
  );
  const unopened = inboxHeads.filter((h) => !openedThreadIds.has(h.threadId));
  return {
    inboxUnread: inboxHeads.filter((h) => h.unread).length,
    inboxUnopened: unopened.filter((h) => h.unread).length,
    starredThreads: starredHeads.length,
    drafts: draftsCount,
  };
}

export function patchMailMessage(
  id: string,
  patch: Partial<Pick<MailMessage, "unread" | "starred">>,
) {
  const all = loadMailMessages();
  const idx = all.findIndex((m) => m.id === id);
  if (idx < 0) return null;
  const next = { ...all[idx]!, ...patch };
  all[idx] = next;
  saveMailMessages(all);
  return next;
}

export function toggleMessageStarred(id: string) {
  const m = findMailMessage(id);
  if (!m) return;
  patchMailMessage(id, { starred: !m.starred });
}

/** Star or unstar every message in the thread (list head uses any-starred). */
export function toggleThreadStarred(threadId: string, workspaceId: string) {
  const all = loadMailMessages();
  const inThread = all.filter(
    (m) => m.threadId === threadId && m.workspaceId === workspaceId,
  );
  if (!inThread.length) return;
  const nextStarred = !inThread.some((m) => m.starred);
  saveMailMessages(
    all.map((m) =>
      m.threadId === threadId && m.workspaceId === workspaceId
        ? { ...m, starred: nextStarred }
        : m,
    ),
  );
}

export function threadIsArchived(threadId: string, workspaceId: string) {
  const inThread = loadMailMessages().filter(
    (m) => m.threadId === threadId && m.workspaceId === workspaceId,
  );
  return inThread.length > 0 && inThread.every((m) => m.folder === "archive");
}

export function markMessageRead(id: string) {
  patchMailMessage(id, { unread: false });
}

/** Mark every message in a thread read and keep that read across Gmail sync. */
export function markThreadRead(threadId: string, workspaceId: string) {
  const all = loadMailMessages();
  const inThread = all.filter(
    (m) => m.threadId === threadId && m.workspaceId === workspaceId,
  );
  let through = new Date().toISOString();
  for (const m of inThread) {
    if (m.receivedAt > through) through = m.receivedAt;
  }
  noteThreadRead(workspaceId, threadId, through);
  let changed = false;
  const next = all.map((m) => {
    if (m.threadId !== threadId || m.workspaceId !== workspaceId) return m;
    const read = applyReadStamp(m);
    if (read === m) return m;
    changed = true;
    return read;
  });
  if (changed) saveMailMessages(next);
}

export function markThreadUnread(threadId: string, workspaceId: string) {
  clearThreadRead(workspaceId, threadId);
  const all = loadMailMessages();
  saveMailMessages(
    all.map((m) => {
      if (m.threadId !== threadId || m.workspaceId !== workspaceId) return m;
      const labels = new Set(m.gmailLabelIds ?? []);
      labels.add("UNREAD");
      return { ...m, unread: true, gmailLabelIds: [...labels] };
    }),
  );
}

export function archiveThread(threadId: string, workspaceId: string) {
  const all = loadMailMessages();
  saveMailMessages(
    all.map((m) =>
      m.threadId === threadId && m.workspaceId === workspaceId
        ? { ...m, folder: "archive", unread: false }
        : m,
    ),
  );
}

export function unarchiveThread(threadId: string, workspaceId: string) {
  const all = loadMailMessages();
  saveMailMessages(
    all.map((m) =>
      m.threadId === threadId && m.workspaceId === workspaceId
        ? { ...m, folder: "inbox" }
        : m,
    ),
  );
}

export function appendThreadReply(input: {
  workspaceId: string;
  accountId: string;
  threadId: string;
  subject: string;
  to: string;
  fromName: string;
  fromEmail: string;
  body: string;
  gmailId?: string;
  attachments?: AgentAttachment[];
}): MailMessage {
  const trimmed = input.body.trim();
  const attachments = input.attachments?.length ? input.attachments : undefined;
  const messages = loadMailMessages();
  const msg: MailMessage = {
    id: input.gmailId ? `gmail-${input.gmailId}` : `msg-${crypto.randomUUID()}`,
    gmailId: input.gmailId,
    workspaceId: input.workspaceId,
    accountId: input.accountId,
    folder: "sent",
    threadId: input.threadId,
    fromName: input.fromName,
    fromEmail: input.fromEmail,
    to: input.to,
    subject: input.subject,
    preview: trimmed.slice(0, 120),
    body: trimmed,
    unread: false,
    starred: false,
    hasAttachment: Boolean(attachments?.length),
    attachments,
    receivedAt: new Date().toISOString(),
  };
  saveMailMessages([...messages, msg]);
  return msg;
}