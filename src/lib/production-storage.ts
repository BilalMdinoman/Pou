import { saveEmailAccounts } from "@/lib/email-accounts-storage";
import { saveMailDrafts } from "@/lib/mail-drafts-storage";
import { saveMailMessages } from "@/lib/mail-messages-storage";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const PURGE_FLAG = "pou-production-mode-v2";

export const APP_STORAGE_PURGED = "pou-storage-purged";

const KEYS_TO_REMOVE = [
  "pou-demo-v1-seeded",
  "pou-records-v2",
  "pou-records-v1",
  "pou-mail-messages-v1",
  "pou-mail-drafts-v1",
  "pou-email-accounts-v1",
  "pou-agent-threads-v1",
  "pou-agent-active-v1",
  "pou-agent-chats-v2",
  "pou-mail-opened-threads",
];

/** One-time wipe of demo/local cache when Supabase is the source of truth. */
export function ensureProductionStorage() {
  if (typeof window === "undefined") return;
  if (!isSupabaseConfigured()) return;
  if (localStorage.getItem(PURGE_FLAG) === "1") return;

  for (const key of KEYS_TO_REMOVE) {
    localStorage.removeItem(key);
  }

  saveMailMessages([]);
  saveMailDrafts([]);
  saveEmailAccounts([]);
  localStorage.setItem(PURGE_FLAG, "1");
  window.dispatchEvent(new Event(APP_STORAGE_PURGED));
}