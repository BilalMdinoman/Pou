"use client";

import { PouMark } from "@/components/brand/pou-mark";
import { NavLinks } from "@/components/layout/nav-links";
import { cn } from "@/lib/cn";

export function Sidebar({ className }: { className?: string }) {
  return (
    <aside
      className={cn(
        "flex h-full w-[260px] shrink-0 flex-col border-r border-border bg-[var(--sidebar-bg)]",
        className,
      )}
    >
      <div className="flex items-center gap-2 px-5 py-5">
        <PouMark />
        <div>
          <p className="text-base font-semibold tracking-tight">Pöü</p>
          <p className="text-xs text-muted">Executive workspace</p>
        </div>
      </div>
      <NavLinks className="mt-2 flex-1 px-3" />
    </aside>
  );
}