import type { MailMessage } from "@/lib/mail-messages-storage";
import {
  existingGmailIdsForAccount,
  purgeFakeSentMessages,
  upsertGmailMessages,
} from "@/lib/mail-messages-storage";
import { saveMailBodies } from "@/lib/mail-body-store";
import { upsertMailDraft } from "@/lib/mail-drafts-storage";
import { gmailUserError, isGmailBusyError } from "@/lib/gmail-user-error";
import {
  clearMailSyncCursors,
  isFullMailSyncComplete,
  loadMailSyncCursors,
  markFullMailSyncComplete,
  saveMailSyncCursors,
  type MailSyncCursors,
} from "@/lib/mail-sync-cursors";

export type MailSyncResult =
  | {
      ok: true;
      count: number;
      newCount: number;
      draftCount: number;
      accountId: string;
      emailAddress?: string;
      listComplete?: boolean;
      messages?: MailMessage[];
    }
  | { ok: false; error: string; messages?: MailMessage[] };

type SyncApiBody = {
  workspaceId: string;
  storageWorkspaceId: string;
  mode?: "delta" | "list" | "fetch" | "legacy" | "thread" | "sent";
  cursors?: MailSyncCursors;
  fetchRefs?: { id: string; threadId: string; folder?: string }[];
  knownGmailIds?: string[];
  threadId?: string;
  accountId?: string;
};

async function postMailSync(body: SyncApiBody) {
  const res = await fetch("/api/mail/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as {
    error?: string;
    messages?: MailMessage[];
    drafts?: { id: string; to: string; subject: string; body: string }[];
    accountId?: string;
    emailAddress?: string;
    count?: number;
    draftCount?: number;
    newCount?: number;
    cursors?: MailSyncCursors;
    listComplete?: boolean;
    refs?: { id: string; threadId: string; folder: string }[];
  };
  if (!res.ok || data.error) {
    return {
      ok: false as const,
      error: gmailUserError(data.error ?? `Sync failed (${res.status})`, res.status),
    };
  }
  return { ok: true as const, data };
}

function applyDrafts(
  storageWorkspaceId: string,
  drafts: { id: string; to: string; subject: string; body: string }[] | undefined,
) {
  for (const d of drafts ?? []) {
    upsertMailDraft({
      id: d.id,
      workspaceId: storageWorkspaceId,
      to: d.to,
      subject: d.subject,
      body: d.body,
    });
  }
}

const threadCache = new Map<string, { at: number; result: MailSyncResult }>();
const THREAD_CACHE_MS = 60_000;

export async function runMailThreadSync(
  storageWorkspaceId: string,
  localAccountId: string,
  pouThreadId: string,
): Promise<MailSyncResult> {
  const cacheKey = `${storageWorkspaceId}:${pouThreadId}`;
  const cached = threadCache.get(cacheKey);
  if (cached && Date.now() - cached.at < THREAD_CACHE_MS) return cached.result;

  const response = await postMailSync({
    workspaceId: storageWorkspaceId,
    storageWorkspaceId,
    accountId: localAccountId,
    mode: "thread",
    threadId: pouThreadId,
  });
  if (!response.ok) {
    if (isGmailBusyError(response.error)) {
      threadCache.set(cacheKey, { at: Date.now(), result: response });
    }
    return response;
  }

  const { data } = response;
  const messages = (data.messages ?? []).map((m) => ({
    ...m,
    accountId: localAccountId,
    workspaceId: storageWorkspaceId,
    threadId: m.threadId || pouThreadId,
  }));
  if (!messages.length) {
    const empty: MailSyncResult = {
      ok: true,
      count: 0,
      newCount: 0,
      draftCount: 0,
      accountId: localAccountId,
    };
    threadCache.set(cacheKey, { at: Date.now(), result: empty });
    return empty;
  }
  try {
    await saveMailBodies(messages);
  } catch {
    /* IndexedDB is a best-effort full-body store */
  }
  try {
    upsertGmailMessages(storageWorkspaceId, localAccountId, messages);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "storage_full";
    return {
      ok: false,
      error: msg,
      messages,
    };
  }
  const result: MailSyncResult = {
    ok: true,
    count: messages.length,
    newCount: messages.length,
    draftCount: 0,
    accountId: localAccountId,
    emailAddress: data.emailAddress,
    messages,
  };
  threadCache.set(cacheKey, { at: Date.now(), result });
  return result;
}

export async function runMailDeltaSync(
  storageWorkspaceId: string,
  localAccountId: string,
): Promise<MailSyncResult> {
  const known = existingGmailIdsForAccount(storageWorkspaceId, localAccountId);
  const response = await postMailSync({
    workspaceId: storageWorkspaceId,
    storageWorkspaceId,
    accountId: localAccountId,
    mode: "delta",
    knownGmailIds: known.slice(0, 5000),
  });
  if (!response.ok) return response;

  const { data } = response;
  const messages = (data.messages ?? []).map((m) => ({
    ...m,
    accountId: localAccountId,
    workspaceId: storageWorkspaceId,
  }));
  const prev = known.length;
  try {
    await saveMailBodies(messages);
  } catch {
    /* full bodies still ride on the message objects when storage allows */
  }
  try {
    upsertGmailMessages(storageWorkspaceId, localAccountId, messages);
    purgeFakeSentMessages(storageWorkspaceId, localAccountId);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "storage_full";
    return { ok: false, error: msg };
  }
  applyDrafts(storageWorkspaceId, data.drafts);
  const after = existingGmailIdsForAccount(storageWorkspaceId, localAccountId).length;

  return {
    ok: true,
    count: after,
    newCount: Math.max(0, after - prev),
    draftCount: data.draftCount ?? data.drafts?.length ?? 0,
    accountId: localAccountId,
    emailAddress: data.emailAddress,
  };
}

export async function runMailSentSync(
  storageWorkspaceId: string,
  localAccountId: string,
): Promise<MailSyncResult> {
  const known = existingGmailIdsForAccount(storageWorkspaceId, localAccountId);
  const response = await postMailSync({
    workspaceId: storageWorkspaceId,
    storageWorkspaceId,
    accountId: localAccountId,
    mode: "sent",
  });
  if (!response.ok) return response;

  const { data } = response;
  const messages = (data.messages ?? []).map((m) => ({
    ...m,
    accountId: localAccountId,
    workspaceId: storageWorkspaceId,
    folder: "sent" as const,
  }));
  try {
    await saveMailBodies(messages);
  } catch {
    /* list metadata still updates below */
  }
  try {
    upsertGmailMessages(storageWorkspaceId, localAccountId, messages);
    purgeFakeSentMessages(storageWorkspaceId, localAccountId);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "storage_full";
    return { ok: false, error: msg, messages };
  }
  const after = existingGmailIdsForAccount(storageWorkspaceId, localAccountId).length;
  return {
    ok: true,
    count: after,
    newCount: Math.max(0, after - known.length),
    draftCount: 0,
    accountId: localAccountId,
    emailAddress: data.emailAddress,
    messages,
  };
}

const FETCH_QUEUE_KEY = "pou-mail-fetch-queue-v1";

function loadFetchQueue(storageWorkspaceId: string, accountId: string) {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(`${FETCH_QUEUE_KEY}:${storageWorkspaceId}:${accountId}`);
    return raw
      ? (JSON.parse(raw) as { id: string; threadId: string; folder: string }[])
      : [];
  } catch {
    return [];
  }
}

function saveFetchQueue(
  storageWorkspaceId: string,
  accountId: string,
  queue: { id: string; threadId: string; folder: string }[],
) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(
    `${FETCH_QUEUE_KEY}:${storageWorkspaceId}:${accountId}`,
    JSON.stringify(queue),
  );
}

export async function runFullMailSync(
  storageWorkspaceId: string,
  localAccountId: string,
  onProgress?: (text: string) => void,
): Promise<MailSyncResult> {
  let cursors = loadMailSyncCursors(storageWorkspaceId, localAccountId);
  let queue = loadFetchQueue(storageWorkspaceId, localAccountId);
  let totalFetched = 0;
  let listComplete = isFullMailSyncComplete(storageWorkspaceId, localAccountId);

  if (!queue.length && !listComplete) {
    onProgress?.("Listing all Gmail message ids…");
    for (let round = 0; round < 200; round++) {
      const response = await postMailSync({
        workspaceId: storageWorkspaceId,
        storageWorkspaceId,
        accountId: localAccountId,
        mode: "list",
        cursors,
      });
      if (!response.ok) return response;
      const { data } = response;
      cursors = data.cursors ?? cursors;
      saveMailSyncCursors(storageWorkspaceId, localAccountId, cursors);

      const refs = data.refs ?? [];
      if (refs.length) {
        const known = new Set(
          existingGmailIdsForAccount(storageWorkspaceId, localAccountId),
        );
        const pending = refs.filter(
          (r) => r.folder !== "draft" && !known.has(r.id),
        );
        queue = [...queue, ...pending];
        saveFetchQueue(storageWorkspaceId, localAccountId, queue);
        onProgress?.(
          `Indexed ${queue.length + known.size} messages from Gmail…`,
        );
      }

      if (data.listComplete) {
        listComplete = true;
        markFullMailSyncComplete(storageWorkspaceId, localAccountId);
        break;
      }
    }
  }

  const knownBefore = existingGmailIdsForAccount(storageWorkspaceId, localAccountId).length;

  while (queue.length) {
    const batch = queue.splice(0, 60);
    saveFetchQueue(storageWorkspaceId, localAccountId, queue);

    const response = await postMailSync({
      workspaceId: storageWorkspaceId,
      storageWorkspaceId,
      accountId: localAccountId,
      mode: "fetch",
      fetchRefs: batch,
    });
    if (!response.ok) return response;
    const { data } = response;
    const messages = (data.messages ?? []).map((m) => ({
      ...m,
      accountId: localAccountId,
      workspaceId: storageWorkspaceId,
    }));
    try {
      await saveMailBodies(messages);
      upsertGmailMessages(storageWorkspaceId, localAccountId, messages);
      purgeFakeSentMessages(storageWorkspaceId, localAccountId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "storage_full";
      return { ok: false, error: msg };
    }
    applyDrafts(storageWorkspaceId, data.drafts);
    totalFetched += messages.length;
    onProgress?.(`Loaded ${totalFetched} message bodies… (${queue.length} left)`);
  }

  if (listComplete) {
    clearMailSyncCursors(storageWorkspaceId, localAccountId);
    saveFetchQueue(storageWorkspaceId, localAccountId, []);
  }

  const after = existingGmailIdsForAccount(storageWorkspaceId, localAccountId).length;

  return {
    ok: true,
    count: after,
    newCount: Math.max(0, after - knownBefore),
    draftCount: 0,
    accountId: localAccountId,
    listComplete,
  };
}

/** Manual refresh: newest Sent first, then a short inbox+sent delta. */
export async function runMailInboxSync(
  storageWorkspaceId: string,
  localAccountId: string,
  onProgress?: (text: string) => void,
): Promise<MailSyncResult> {
  onProgress?.("Refreshing newest Sent mail…");
  const sent = await runMailSentSync(storageWorkspaceId, localAccountId);
  onProgress?.("Refreshing inbox…");
  const delta = await runMailDeltaSync(storageWorkspaceId, localAccountId);
  if (!sent.ok && !delta.ok) return sent.ok ? delta : sent;
  if (sent.ok && delta.ok) {
    return {
      ...delta,
      newCount: sent.newCount + delta.newCount,
      count: Math.max(sent.count, delta.count),
    };
  }
  return sent.ok ? sent : delta;
}