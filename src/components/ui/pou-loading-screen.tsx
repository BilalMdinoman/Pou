"use client";

import { PouLogo } from "@/components/brand/pou-mark";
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
      <PouLogo className="w-40" />
      <p className="text-sm text-muted">{message}</p>
    </div>
  );
}