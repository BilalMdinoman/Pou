const KEY = "pou-mail-opened-threads-v1";

function readAll(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string[]>;
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, string[]>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(map));
}

export function markThreadOpened(workspaceId: string, threadId: string) {
  const map = readAll();
  const set = new Set(map[workspaceId] ?? []);
  set.add(threadId);
  map[workspaceId] = [...set];
  writeAll(map);
}

export function openedThreadIds(workspaceId: string): Set<string> {
  return new Set(readAll()[workspaceId] ?? []);
}