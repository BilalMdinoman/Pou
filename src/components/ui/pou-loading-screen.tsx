"use client";

import { PouAvatar } from "@/components/agent/pou-avatar";
import { cn } from "@/lib/cn";

export function PouLoadingScreen({
  message = "Preparing workspace…",
  className,
  overlay,
}: {
  message?: string;
  className?: string;
  overlay?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-screen flex-col items-center justify-center gap-3 bg-background",
        overlay && "fixed inset-0 z-[500]",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <PouAvatar size="md" animated />
      <p className="text-sm text-muted">{message}</p>
    </div>
  );
}