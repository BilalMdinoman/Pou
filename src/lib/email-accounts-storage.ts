export type EmailAccount = {
  id: string;
  workspaceId: string;
  displayName: string;
  emailAddress: string;
  /** Google account profile photo, when the connect flow provided one. */
  avatarUrl?: string;
  provider: "google";
  isPrimary: boolean;
  connectionStatus: "connected" | "disconnected" | "attention_required";
  syncStatus: "idle" | "syncing" | "up_to_date" | "failed" | "attention_required";
  connectedAt?: string;
};

const KEY = "pou-email-accounts-v1";

export function loadEmailAccounts(): EmailAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return JSON.parse(raw) as EmailAccount[];
  } catch {
    return [];
  }
}

export function saveEmailAccounts(accounts: EmailAccount[]) {
  localStorage.setItem(KEY, JSON.stringify(accounts));
}