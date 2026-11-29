/** Full message bodies live in IndexedDB so a localStorage quota error cannot clip them. */

const DB_NAME = "pou-mail-bodies";
const STORE = "bodies";

export type StoredMailBody = {
  body: string;
  bodyHtml?: string;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMailBodies(
  messages: { id: string; body: string; bodyHtml?: string }[],
): Promise<void> {
  if (typeof window === "undefined" || !messages.length) return;
  const rows = messages.filter((m) => m.id && (m.bodyHtml || m.body));
  if (!rows.length) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    for (const m of rows) {
      const value: StoredMailBody = { body: m.body };
      if (m.bodyHtml) value.bodyHtml = m.bodyHtml;
      store.put(value, m.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadMailBodies(
  ids: string[],
): Promise<Record<string, StoredMailBody>> {
  if (typeof window === "undefined" || !ids.length) return {};
  const db = await openDb();
  const out: Record<string, StoredMailBody> = {};
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const store = tx.objectStore(STORE);
    for (const id of ids) {
      const req = store.get(id);
      req.onsuccess = () => {
        const value = req.result as StoredMailBody | undefined;
        if (value?.body || value?.bodyHtml) out[id] = value;
      };
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return out;
}
