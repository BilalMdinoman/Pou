"use client";

import { PouAvatar } from "@/components/agent/pou-avatar";

export function AgentThinkingRow({ label }: { label: string }) {
  return (
    <div className="flex gap-3" role="status" aria-live="polite">
      <PouAvatar size="sm" animated variant="bot" />
      <div className="rounded-2xl rounded-bl-md border border-border bg-surface px-4 py-3 shadow-sm">
        <p className="pou-thinking-label text-sm text-muted">
          {label}
          <span className="pou-thinking-dots" aria-hidden>
            …
          </span>
        </p>
      </div>
    </div>
  );
}