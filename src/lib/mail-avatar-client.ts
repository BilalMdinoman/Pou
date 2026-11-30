import { isContactPhotoUrl, lookupSenderPhoto, rememberSenderPhoto } from "@/lib/sender-photo-cache";

export const GOOGLE_RECONNECT_EVENT = "pou-google-reconnect-required";

const MISS_KEY = "pou-sender-photo-miss-v4";

type Waiter = {
  workspaceId: string;
  email: string;
  resolve: (url: string | undefined) => void;
};

const queue: Waiter[] = [];
let timer: number | null = null;
let reconnectAnnounced = false;
const recentLookups = new Map<string, { at: number; url: string | undefined }>();
const LOOKUP_TTL_MS = 60_000;

function loadMisses(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(MISS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveMiss(email: string) {
  const misses = loadMisses();
  misses.add(email);
  sessionStorage.setItem(MISS_KEY, JSON.stringify([...misses].slice(-500)));
}

function flush() {
  timer = null;
  const batch = queue.splice(0, queue.length);
  if (!batch.length) return;
  const workspaceId = batch[0]!.workspaceId;
  const emails = [...new Set(batch.map((w) => w.email))];
  void fetch("/api/mail/avatars", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspaceId, emails }),
  })
    .then(async (res) => {
      const data = (await res.json()) as {
        photos?: Record<string, string>;
        needsReconnect?: boolean;
      };
      if (data.needsReconnect && !reconnectAnnounced && typeof window !== "undefined") {
        reconnectAnnounced = true;
        window.dispatchEvent(new Event(GOOGLE_RECONNECT_EVENT));
      }
      const photos = data.photos ?? {};
      const allowMiss = !data.needsReconnect;
      for (const waiter of batch) {
        const url = photos[waiter.email];
        if (url && isContactPhotoUrl(url)) {
          rememberSenderPhoto(waiter.email, url);
          recentLookups.set(`${waiter.workspaceId}:${waiter.email}`, {
            at: Date.now(),
            url,
          });
          waiter.resolve(url);
        } else {
          if (allowMiss) saveMiss(waiter.email);
          recentLookups.set(`${waiter.workspaceId}:${waiter.email}`, {
            at: Date.now(),
            url: undefined,
          });
          waiter.resolve(undefined);
        }
      }
    })
    .catch(() => {
      for (const waiter of batch) waiter.resolve(undefined);
    });
}

/** Batches People / Gravatar / brand lookups for the visible rows. */
export function requestSenderPhoto(
  workspaceId: string,
  email: string,
): Promise<string | undefined> {
  const key = email.trim().toLowerCase();
  if (!workspaceId || !key.includes("@")) return Promise.resolve(undefined);
  const recentKey = `${workspaceId}:${key}`;
  const recent = recentLookups.get(recentKey);
  if (recent && Date.now() - recent.at < LOOKUP_TTL_MS) {
    return Promise.resolve(recent.url);
  }
  const cached = lookupSenderPhoto(key);
  if (cached) {
    recentLookups.set(recentKey, { at: Date.now(), url: cached });
    return Promise.resolve(cached);
  }
  if (loadMisses().has(key)) {
    recentLookups.set(recentKey, { at: Date.now(), url: undefined });
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    queue.push({ workspaceId, email: key, resolve });
    if (timer == null) timer = window.setTimeout(flush, 40);
  });
}
