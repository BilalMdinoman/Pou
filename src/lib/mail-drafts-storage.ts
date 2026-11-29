export type MailDraft = {
  id: string;
  workspaceId?: string;
  to: string;
  subject: string;
  body: string;
  savedAt: string;
};

const KEY = "pou-mail-drafts-v1";
const DISCARDED_KEY = "pou-mail-drafts-discarded-v1";

export const MAIL_DRAFTS_EVENT = "pou-mail-drafts-updated";

function notifyDraftsUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(MAIL_DRAFTS_EVENT));
}

function withIds(drafts: MailDraft[]): MailDraft[] {
  return drafts.map((d) => ({
    ...d,
    id: d.id || `drf-${crypto.randomUUID()}`,
  }));
}

function loadDiscarded(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(DISCARDED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function rememberDiscarded(id: string) {
  if (typeof window === "undefined" || !id) return;
  const ids = loadDiscarded();
  ids.add(id);
  localStorage.setItem(DISCARDED_KEY, JSON.stringify([...ids].slice(-300)));
}

export function isDraftDiscarded(id: string) {
  return loadDiscarded().has(id);
}

export function loadMailDrafts(): MailDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return withIds(JSON.parse(raw) as MailDraft[]).filter(
      (d) => !loadDiscarded().has(d.id),
    );
  } catch {
    return [];
  }
}

export function saveMailDrafts(drafts: MailDraft[]) {
  if (typeof window === "undefined") return;
  const normalized = withIds(drafts);
  localStorage.setItem(KEY, JSON.stringify(normalized));
  notifyDraftsUpdated();
}

export function upsertMailDraft(
  draft: Omit<MailDraft, "id" | "savedAt"> & {
    id?: string;
    savedAt?: string;
  },
): MailDraft {
  if (typeof window === "undefined") {
    return {
      id: draft.id ?? `drf-${crypto.randomUUID()}`,
      ...draft,
      savedAt: draft.savedAt ?? new Date().toISOString(),
    };
  }
  const entry: MailDraft = {
    id: draft.id ?? `drf-${crypto.randomUUID()}`,
    workspaceId: draft.workspaceId,
    to: draft.to,
    subject: draft.subject,
    body: draft.body,
    savedAt: draft.savedAt ?? new Date().toISOString(),
  };
  if (isDraftDiscarded(entry.id)) return entry;
  const all = loadMailDrafts();
  const idx = all.findIndex((d) => d.id === entry.id);
  const next =
    idx >= 0
      ? all.map((d, i) => (i === idx ? entry : d))
      : [entry, ...all].slice(0, 50);
  saveMailDrafts(next);
  return entry;
}

/** @deprecated Use upsertMailDraft — kept for agent tool. */
export function saveMailDraft(
  draft: Omit<MailDraft, "id" | "savedAt"> & { savedAt?: string; id?: string },
) {
  return upsertMailDraft(draft);
}

export function removeSyncedDraftsForWorkspace(workspaceId: string) {
  const all = loadMailDrafts();
  const next = all.filter(
    (d) => !(d.workspaceId === workspaceId && d.id.startsWith("gmail-draft-")),
  );
  if (next.length !== all.length) saveMailDrafts(next);
}

export function deleteMailDraft(id: string) {
  rememberDiscarded(id);
  saveMailDrafts(loadMailDrafts().filter((d) => d.id !== id));
}

export function findMailDraft(id: string) {
  return loadMailDrafts().find((d) => d.id === id) ?? null;
}