export type MailSyncCursors = {
  inbox?: string;
  sent?: string;
  draft?: string;
  inboxDone?: boolean;
  sentDone?: boolean;
  draftDone?: boolean;
};

const key = (workspaceId: string, accountId: string) =>
  `pou-mail-sync-cursors-v2:${workspaceId}:${accountId}`;

export function loadMailSyncCursors(
  workspaceId: string,
  accountId: string,
): MailSyncCursors {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(key(workspaceId, accountId));
    return raw ? (JSON.parse(raw) as MailSyncCursors) : {};
  } catch {
    return {};
  }
}

export function saveMailSyncCursors(
  workspaceId: string,
  accountId: string,
  cursors: MailSyncCursors,
) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key(workspaceId, accountId), JSON.stringify(cursors));
}

export function clearMailSyncCursors(workspaceId: string, accountId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(key(workspaceId, accountId));
}

const fullKey = (workspaceId: string, accountId: string) =>
  `pou-mail-full-sync-done-v1:${workspaceId}:${accountId}`;

export function isFullMailSyncComplete(
  workspaceId: string,
  accountId: string,
): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(fullKey(workspaceId, accountId)) === "1";
}

export function markFullMailSyncComplete(
  workspaceId: string,
  accountId: string,
) {
  if (typeof window === "undefined") return;
  localStorage.setItem(fullKey(workspaceId, accountId), "1");
}