"use client";

import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";

export function IntegrationsSettings() {
  const { activeWorkspace } = useWorkspace();
  const { accountsForWorkspace, connectGoogle, disconnectAccount } =
    useEmailAccounts();

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-border bg-background/50 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-medium text-foreground">Gmail</h3>
            <p className="mt-1 text-sm text-muted">
              Connect for {activeWorkspace.displayName}. Each successful Google
              sign-in adds <strong>one inbox</strong> to this workspace. The first
              connected address is <strong>Primary</strong> (default From in compose).
              Connect again with another Gmail to add a second line like Operations.
            </p>
            <p className="mt-2 text-xs text-muted">
              OAuth requires Google Cloud + redirect URI in{" "}
              <code className="text-foreground">.env.local</code>. Inbox stays
              empty until you connect.
            </p>
          </div>
          <Button type="button" size="sm" onClick={connectGoogle}>
            {accountsForWorkspace.length > 0
              ? "Add another Gmail"
              : "Connect Google"}
          </Button>
        </div>
        {accountsForWorkspace.length > 0 ? (
          <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
            {accountsForWorkspace.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">
                    {a.displayName}
                  </p>
                  <p className="text-muted">{a.emailAddress}</p>
                  <p className="text-xs text-muted">
                    Status: {a.connectionStatus} · Sync: {a.syncStatus}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => disconnectAccount(a.id)}
                >
                  Disconnect
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">
            No Gmail accounts connected for this workspace.
          </p>
        )}
      </section>
      <section className="rounded-lg border border-border bg-background/50 p-5">
        <h3 className="font-medium text-foreground">Google Calendar</h3>
        <p className="mt-1 text-sm text-muted">
          Uses the Gmail account on this workspace. Events on the calendars you
          can edit load into this page, and events you create or change here
          are written back. Reconnect Google once so Calendar permission is
          included.
        </p>
      </section>
    </div>
  );
}