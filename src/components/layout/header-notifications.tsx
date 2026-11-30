"use client";

import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Bell, CheckCheck, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function HeaderNotifications() {
  const [open, setOpen] = useState(false);
  const {
    hydrated,
    notificationsForWorkspace,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
  } = useWorkspaceData();

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted hover:bg-accent-soft",
          open && "border-accent/40 bg-accent-soft/40",
        )}
        aria-expanded={open}
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadNotificationCount > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
            {unreadNotificationCount > 9 ? "9+" : unreadNotificationCount}
          </span>
        ) : null}
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-3 z-50 mt-2 w-[min(18rem,calc(100vw-24px))] max-w-[calc(100vw-24px)] rounded-lg border border-border bg-surface shadow-lg md:right-0 md:w-[22rem] md:max-w-[22rem]">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-semibold text-foreground">
                Notifications
              </p>
              {unreadNotificationCount > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1 text-xs"
                  onClick={markAllNotificationsRead}
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </Button>
              ) : null}
            </div>

            <ul className="max-h-80 overflow-y-auto p-1">
              {!hydrated ? (
                <li className="px-4 py-10 text-center text-sm text-muted">
                  Loading…
                </li>
              ) : notificationsForWorkspace.length === 0 ? (
                <li className="px-4 py-8 text-center text-sm text-muted">
                  <p>Nothing for this workspace yet.</p>
                  <p className="mt-2 text-xs">
                    Add tasks or integrations to generate alerts for this workspace.
                  </p>
                </li>
              ) : (
                notificationsForWorkspace.map((n) => (
                  <li
                    key={n.id}
                    className={cn(
                      "group flex gap-2 rounded-md px-2 py-2",
                      !n.read && "bg-accent-soft/50",
                    )}
                  >
                    {n.href ? (
                      <Link
                        href={n.href}
                        className="min-w-0 flex-1 rounded-md px-1 py-0.5 text-left"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setOpen(false);
                        }}
                      >
                        <NotificationBody n={n} />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="min-w-0 flex-1 rounded-md px-1 py-0.5 text-left"
                        onClick={() => markNotificationRead(n.id)}
                      >
                        <NotificationBody n={n} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="shrink-0 rounded p-1 text-muted opacity-100 hover:bg-background hover:text-foreground md:opacity-0 md:group-hover:opacity-100"
                      aria-label="Dismiss"
                      onClick={() => dismissNotification(n.id)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

function NotificationBody({
  n,
}: {
  n: { title: string; body?: string; read: boolean; createdAt: string };
}) {
  const when = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(n.createdAt));

  return (
    <>
      <p className="break-words text-sm font-medium text-foreground [overflow-wrap:anywhere]">
        {n.title}
      </p>
      {n.body ? (
        <p className="mt-0.5 line-clamp-2 break-words text-xs text-muted [overflow-wrap:anywhere]">
          {n.body}
        </p>
      ) : null}
      <p className="mt-1 text-[10px] text-muted">{when}</p>
    </>
  );
}