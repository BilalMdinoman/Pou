"use client";

import { HeaderNotifications } from "@/components/layout/header-notifications";
import { HeaderSearch } from "@/components/layout/header-search";
import { HeaderWorkspaceMenu } from "@/components/layout/header-workspace-menu";
import { cn } from "@/lib/cn";
import { Menu } from "lucide-react";

export function AppHeader({
  title,
  onOpenNav,
}: {
  title: string;
  onOpenNav?: () => void;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-1.5 border-b border-border bg-surface px-2.5 md:gap-2 md:px-4 lg:gap-4 lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 md:gap-2">
        {onOpenNav ? (
          <button
            type="button"
            onClick={onOpenNav}
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted lg:hidden",
              "hover:bg-accent-soft/50 hover:text-foreground",
            )}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
        ) : null}
        <h1 className="truncate text-sm font-semibold text-foreground md:text-base lg:text-lg">
          {title}
        </h1>
      </div>
      <div className="flex shrink-0 items-center gap-1 md:gap-2">
        <HeaderSearch />
        <HeaderNotifications />
        <HeaderWorkspaceMenu />
      </div>
    </header>
  );
}