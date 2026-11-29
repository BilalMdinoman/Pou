"use client";

import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { MAIL_STORAGE_EVENT } from "@/lib/mail-messages-storage";
import { runMailDeltaSync } from "@/lib/mail-sync-client";
import { useEffect, useRef } from "react";

const POLL_MS = 45_000;

/** Runs Gmail delta sync on an interval while the app is open. */
export function MailAutoSyncRunner() {
  const { activeWorkspace } = useWorkspace();
  const { primaryAccount, hydrated } = useEmailAccounts();
  const busy = useRef(false);

  useEffect(() => {
    if (!hydrated || !primaryAccount) return;

    const tick = async () => {
      if (busy.current || document.visibilityState === "hidden") return;
      busy.current = true;
      try {
        const result = await runMailDeltaSync(
          activeWorkspace.id,
          primaryAccount.id,
        );
        if (result.ok && result.newCount > 0) {
          window.dispatchEvent(new Event(MAIL_STORAGE_EVENT));
        }
      } finally {
        busy.current = false;
      }
    };

    void tick();
    const interval = window.setInterval(tick, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [hydrated, activeWorkspace.id, primaryAccount]);

  return null;
}