"use client";

import { useWorkspace } from "@/components/providers/workspace-provider";
import { APP_STORAGE_PURGED } from "@/lib/production-storage";
import {
  loadEmailAccounts,
  saveEmailAccounts,
  type EmailAccount,
} from "@/lib/email-accounts-storage";
import { removeSyncedDraftsForWorkspace } from "@/lib/mail-drafts-storage";
import { clearMailSyncCursors } from "@/lib/mail-sync-cursors";
import {
  remapMailMessagesAccountId,
  removeMailForAccount,
} from "@/lib/mail-messages-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type EmailAccountsContextValue = {
  hydrated: boolean;
  accountsForWorkspace: EmailAccount[];
  primaryAccount: EmailAccount | null;
  connectGoogle: () => void;
  disconnectAccount: (id: string) => void;
  registerConnectedAccount: (input: {
    id?: string;
    displayName: string;
    emailAddress: string;
    avatarUrl?: string;
    syncStatus?: EmailAccount["syncStatus"];
  }) => string;
};

const EmailAccountsContext = createContext<EmailAccountsContextValue | null>(
  null,
);

export function EmailAccountsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { activeWorkspace } = useWorkspace();
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const reload = () => setAccounts(loadEmailAccounts());
    reload();
    setHydrated(true);
    window.addEventListener(APP_STORAGE_PURGED, reload);
    return () => window.removeEventListener(APP_STORAGE_PURGED, reload);
  }, []);

  const persist = useCallback((next: EmailAccount[]) => {
    setAccounts(next);
    saveEmailAccounts(next);
  }, []);

  const workspaceId = activeWorkspace.id;

  const accountsForWorkspace = useMemo(
    () => accounts.filter((a) => a.workspaceId === workspaceId),
    [accounts, workspaceId],
  );

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    void fetch(
      `/api/email/accounts?workspaceId=${encodeURIComponent(workspaceId)}`,
    )
      .then((r) => r.json())
      .then(
        (data: {
          scoped?: boolean;
          accounts?: {
            id: string;
            displayName: string;
            emailAddress: string;
            isPrimary: boolean;
            syncStatus: EmailAccount["syncStatus"];
          }[];
        }) => {
          if (cancelled || !data.scoped || !Array.isArray(data.accounts)) return;
          const serverEmails = new Set(
            data.accounts.map((row) => row.emailAddress.toLowerCase()),
          );
          const current = loadEmailAccounts();
          const removed = current.filter(
            (a) =>
              a.workspaceId === workspaceId &&
              !serverEmails.has(a.emailAddress.toLowerCase()),
          );
          let next = current.filter(
            (a) =>
              a.workspaceId !== workspaceId ||
              serverEmails.has(a.emailAddress.toLowerCase()),
          );
          for (const row of data.accounts) {
            if (
              next.some(
                (a) =>
                  a.workspaceId === workspaceId &&
                  a.emailAddress.toLowerCase() === row.emailAddress.toLowerCase(),
              )
            ) {
              continue;
            }
            next = [
              ...next,
              {
                id: row.id,
                workspaceId,
                displayName: row.displayName,
                emailAddress: row.emailAddress,
                provider: "google" as const,
                isPrimary: row.isPrimary,
                connectionStatus: "connected" as const,
                syncStatus: row.syncStatus,
                connectedAt: new Date().toISOString(),
              },
            ];
          }
          if (JSON.stringify(next) === JSON.stringify(current)) return;
          for (const account of removed) {
            removeMailForAccount(workspaceId, account.id);
            clearMailSyncCursors(workspaceId, account.id);
          }
          if (
            removed.length > 0 &&
            !next.some((a) => a.workspaceId === workspaceId)
          ) {
            removeSyncedDraftsForWorkspace(workspaceId);
          }
          saveEmailAccounts(next);
          setAccounts(next);
        },
      )
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [hydrated, workspaceId]);

  const primaryAccount = useMemo(
    () =>
      accountsForWorkspace.find((a) => a.isPrimary) ??
      accountsForWorkspace[0] ??
      null,
    [accountsForWorkspace],
  );

  const registerConnectedAccount = useCallback(
    (input: {
      id?: string;
      displayName: string;
      emailAddress: string;
      avatarUrl?: string;
      syncStatus?: EmailAccount["syncStatus"];
    }): string => {
      const existing = accounts.find(
        (a) =>
          a.workspaceId === workspaceId &&
          a.emailAddress.toLowerCase() === input.emailAddress.toLowerCase(),
      );
      if (existing) {
        const nextId = input.id ?? existing.id;
        const nextSync = input.syncStatus ?? existing.syncStatus;
        const nextAvatar = input.avatarUrl?.trim() || existing.avatarUrl;
        if (
          nextId !== existing.id ||
          nextSync !== existing.syncStatus ||
          nextAvatar !== existing.avatarUrl
        ) {
          if (nextId !== existing.id) {
            remapMailMessagesAccountId(workspaceId, existing.id, nextId);
          }
          const updated: EmailAccount = {
            ...existing,
            id: nextId,
            avatarUrl: nextAvatar,
            syncStatus: nextSync,
            connectionStatus: "connected",
          };
          persist(
            accounts.map((a) =>
              a.workspaceId === workspaceId &&
              a.emailAddress.toLowerCase() === input.emailAddress.toLowerCase()
                ? updated
                : a,
            ),
          );
        }
        return nextId;
      }

      const account: EmailAccount = {
        id: input.id ?? `em-${crypto.randomUUID()}`,
        workspaceId,
        displayName: input.displayName,
        emailAddress: input.emailAddress,
        avatarUrl: input.avatarUrl?.trim() || undefined,
        provider: "google",
        isPrimary: accountsForWorkspace.length === 0,
        connectionStatus: "connected",
        syncStatus: input.syncStatus ?? "attention_required",
        connectedAt: new Date().toISOString(),
      };
      persist([...accounts, account]);
      return account.id;
    },
    [accounts, accountsForWorkspace.length, persist, workspaceId],
  );

  const connectGoogle = useCallback(() => {
    window.location.href = `/api/integrations/google/authorize?workspaceId=${encodeURIComponent(workspaceId)}`;
  }, [workspaceId]);

  const disconnectAccount = useCallback(
    (id: string) => {
      persist(accounts.filter((a) => a.id !== id));
    },
    [accounts, persist],
  );

  const value = useMemo(
    () => ({
      hydrated,
      accountsForWorkspace,
      primaryAccount,
      connectGoogle,
      disconnectAccount,
      registerConnectedAccount,
    }),
    [
      hydrated,
      accountsForWorkspace,
      primaryAccount,
      connectGoogle,
      disconnectAccount,
      registerConnectedAccount,
    ],
  );

  return (
    <EmailAccountsContext.Provider value={value}>
      {children}
    </EmailAccountsContext.Provider>
  );
}

export function useEmailAccounts() {
  const ctx = useContext(EmailAccountsContext);
  if (!ctx) {
    throw new Error(
      "useEmailAccounts must be used within EmailAccountsProvider",
    );
  }
  return ctx;
}