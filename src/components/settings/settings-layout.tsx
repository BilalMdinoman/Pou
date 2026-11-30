"use client";

import { AccountAuthSettings } from "@/components/settings/account-settings";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { OperatorProfileSettings } from "@/components/settings/operator-profile-settings";
import { IntegrationsSettings } from "@/components/settings/integrations-settings";
import { WorkspaceListSettings } from "@/components/settings/workspace-list-settings";
import { cn } from "@/lib/cn";
import { Cable, Palette, User, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const sections = [
  { id: "account", label: "Account", icon: User },
  { id: "workspaces", label: "Workspaces", icon: Users },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "integrations", label: "Integrations", icon: Cable },
] as const;

type SectionId = (typeof sections)[number]["id"];

function SectionPanel({ id }: { id: SectionId }) {
  switch (id) {
    case "account":
      return (
        <div className="space-y-8">
          <header>
            <h2 className="text-lg font-semibold text-foreground">Account</h2>
            <p className="mt-1 text-sm text-muted">
              Display name, photo, and password for this signed-in account.
            </p>
          </header>
          <div className="rounded-lg border border-border bg-background/50 p-5">
            <h3 className="text-sm font-medium text-foreground">Password</h3>
            <div className="mt-3">
              <AccountAuthSettings />
            </div>
          </div>
          <div className="rounded-lg border border-border bg-background/50 p-5">
            <h3 className="text-sm font-medium text-foreground">
              Operator profile
            </h3>
            <div className="mt-4">
              <OperatorProfileSettings />
            </div>
          </div>
        </div>
      );
    case "workspaces":
      return (
        <div className="space-y-6">
          <header>
            <h2 className="text-lg font-semibold text-foreground">
              Workspaces
            </h2>
            <p className="mt-1 text-sm text-muted">
              Executives you support. The active workspace drives mail,
              calendar, tasks, and AI context.
            </p>
          </header>
          <WorkspaceListSettings />
        </div>
      );
    case "appearance":
      return (
        <div className="space-y-6">
          <header>
            <h2 className="text-lg font-semibold text-foreground">
              Appearance
            </h2>
            <p className="mt-1 text-sm text-muted">
              Theme preference is saved on this device. You can also change it
              from the header menu.
            </p>
          </header>
          <AppearanceSettings />
        </div>
      );
    case "integrations":
      return (
        <div className="space-y-6">
          <header>
            <h2 className="text-lg font-semibold text-foreground">
              Integrations
            </h2>
            <p className="mt-1 text-sm text-muted">
              Connect authorized Google accounts per executive workspace.
            </p>
          </header>
          <IntegrationsSettings />
        </div>
      );
  }
}

export function SettingsLayout() {
  const searchParams = useSearchParams();
  const [active, setActive] = useState<SectionId>("account");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "integrations") setActive("integrations");
    else if (
      tab === "account" ||
      tab === "workspaces" ||
      tab === "appearance"
    ) {
      setActive(tab);
    }
  }, [searchParams]);

  return (
    <div className="settings-root mx-auto w-full min-w-0 max-w-5xl lg:flex lg:flex-row lg:gap-10">
      <div className="mb-6 w-full shrink-0 lg:mb-0 lg:w-52">
        <p className="mb-2 hidden text-xs font-medium uppercase tracking-wide text-muted lg:block">
          Settings
        </p>
        <nav
          className="settings-sections-nav grid grid-cols-2 gap-2 lg:flex lg:flex-col lg:gap-0.5"
          aria-label="Settings"
        >
          {sections.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActive(id)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors",
                "border-transparent lg:border-transparent",
                active === id
                  ? "border-accent/30 bg-accent-soft text-accent-deep"
                  : "bg-surface text-muted hover:border-border hover:bg-accent-soft/40 hover:text-foreground lg:bg-transparent",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </nav>
      </div>
      <SettingsPanel active={active} />
    </div>
  );
}

function SettingsPanel({ active }: { active: SectionId }) {
  return (
    <div className="min-w-0 flex-1 overflow-x-hidden rounded-xl border border-border bg-surface p-4 sm:p-6 lg:p-8">
      <SectionPanel id={active} />
    </div>
  );
}