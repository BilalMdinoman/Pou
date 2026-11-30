"use client";

import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { useTheme, type Appearance } from "@/components/providers/theme-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { AddExecutiveDialog } from "@/components/workspaces/add-executive-dialog";
import { cn } from "@/lib/cn";
import {
  Check,
  ChevronDown,
  Monitor,
  Moon,
  Plus,
  Sun,
} from "lucide-react";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import type { ExecutiveWorkspace } from "@/components/providers/workspace-provider";
import Link from "next/link";
import { useState } from "react";

function WorkspaceThumb({
  workspace,
  className,
}: {
  workspace: ExecutiveWorkspace;
  className?: string;
}) {
  const src = usableProfilePhoto(workspace.avatarUrl);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className={cn("shrink-0 object-cover ring-1 ring-border", className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center bg-accent-soft text-xs font-semibold text-accent-deep",
        className,
      )}
    >
      {workspace.initials}
    </span>
  );
}

const themeOptions: {
  value: Appearance;
  label: string;
  icon: typeof Sun;
}[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function HeaderWorkspaceMenu() {
  const { workspaces, activeWorkspace, setActiveWorkspaceId } = useWorkspace();
  const { primaryAccount } = useEmailAccounts();
  const { appearance, setAppearance } = useTheme();
  const [open, setOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const inboxEmail =
    primaryAccount?.emailAddress ??
    activeWorkspace.workEmail ??
    null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-9 items-center gap-1 rounded-md border border-border bg-background pl-1 pr-1 md:gap-2 md:pl-1.5 md:pr-2",
          "text-left transition-colors hover:border-accent/40 hover:bg-accent-soft/40",
          open && "border-accent/50 bg-accent-soft/30",
        )}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <WorkspaceThumb workspace={activeWorkspace} className="h-7 w-7 rounded-full" />
        <span className="hidden min-w-0 sm:block">
          <span className="block max-w-[150px] truncate text-sm font-medium text-foreground">
            {activeWorkspace.displayName}
          </span>
          {inboxEmail ? (
            <span className="block max-w-[150px] truncate text-[10px] font-normal text-muted">
              {inboxEmail}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            "hidden h-4 w-4 shrink-0 text-muted transition-transform md:block",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <div
            className="absolute right-3 z-50 mt-2 w-[min(18rem,calc(100vw-24px))] max-w-[calc(100vw-24px)] rounded-lg border border-border bg-surface p-1 shadow-lg md:right-0 md:w-[18rem] md:max-w-[18rem]"
            role="menu"
          >
            <p className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted">
              Executive workspace
            </p>
            {workspaces.map((ws) => {
              const selected = ws.id === activeWorkspace.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActiveWorkspaceId(ws.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm",
                    selected
                      ? "bg-accent-soft text-foreground"
                      : "hover:bg-accent-soft/60",
                  )}
                >
                  <WorkspaceThumb workspace={ws} className="h-8 w-8 rounded-full" />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {ws.displayName}
                  </span>
                  {selected ? (
                    <Check className="h-4 w-4 shrink-0 text-accent" />
                  ) : null}
                </button>
              );
            })}
            <button
              type="button"
              role="menuitem"
              className="mt-0.5 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted hover:bg-accent-soft/60"
              onClick={() => {
                setOpen(false);
                setAddOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add executive
            </button>

            <div className="my-1 border-t border-border" />

            <p className="px-3 py-1.5 text-xs font-medium uppercase tracking-wide text-muted">
              Appearance
            </p>
            <div className="grid grid-cols-3 gap-1 px-1 pb-1">
              {themeOptions.map((opt) => {
                const Icon = opt.icon;
                const selected = appearance === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAppearance(opt.value)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors",
                      selected
                        ? "bg-accent-soft text-accent-deep"
                        : "text-muted hover:bg-accent-soft/50 hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="my-1 border-t border-border" />
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm text-muted hover:bg-accent-soft/60 hover:text-foreground"
            >
              All settings
            </Link>
          </div>
        </>
      )}

      <AddExecutiveDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}