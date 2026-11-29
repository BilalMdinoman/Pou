"use client";

import { NavLinks } from "@/components/layout/nav-links";
import { cn } from "@/lib/cn";
import { X } from "lucide-react";
import { useEffect } from "react";

export function MobileNavDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
  <>
    <button
      type="button"
      className="fixed inset-0 z-40 bg-black/40 lg:hidden"
      aria-label="Close menu"
      onClick={onClose}
    />
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-[min(288px,88vw)] flex-col border-r border-border bg-[var(--sidebar-bg)] shadow-xl lg:hidden",
        "animate-in slide-in-from-left duration-200",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-4 py-4">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-sm font-bold text-white">
            P
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight">Pöü</p>
            <p className="text-xs text-muted">Executive workspace</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-accent-soft/50 hover:text-foreground"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <NavLinks className="flex-1 px-3" onNavigate={onClose} />
    </aside>
  </>
  );
}