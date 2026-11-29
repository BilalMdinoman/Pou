"use client";

import { cn } from "@/lib/cn";
import { useMemo } from "react";

export function MailSmartTextField({
  id,
  value,
  onChange,
  onAcceptSuggestion,
  suggestion,
  placeholder,
  disabled,
  multiline,
  rows = 6,
  className,
  inputClassName,
  hint,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  onAcceptSuggestion?: () => void;
  suggestion: string | null;
  placeholder?: string;
  disabled?: boolean;
  multiline?: boolean;
  rows?: number;
  className?: string;
  inputClassName?: string;
  hint?: string;
}) {
  const showGhost = Boolean(suggestion && suggestion.length > 0);

  function acceptSuggestion() {
    if (!suggestion) return;
    onChange(value + suggestion);
    onAcceptSuggestion?.();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!suggestion) return;
    if (e.key === " " || e.key === "Tab") {
      e.preventDefault();
      acceptSuggestion();
      return;
    }
    if (e.key === "ArrowRight" && value.length === (e.target as HTMLInputElement).selectionStart) {
      e.preventDefault();
      acceptSuggestion();
    }
  }

  const ghost = useMemo(
    () => (showGhost ? suggestion : null),
    [showGhost, suggestion],
  );

  const shellClass =
    "rounded-xl border border-border bg-background shadow-sm transition focus-within:border-accent/35 focus-within:ring-2 focus-within:ring-accent/10";

  const fieldClass = cn(
    "w-full bg-transparent px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted",
    inputClassName,
  );

  return (
    <div className={cn("space-y-1", className)}>
      {multiline ? (
        <div className={cn("relative", shellClass)}>
          {ghost ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 overflow-hidden px-3 py-2.5 text-sm leading-relaxed"
            >
              <span className="whitespace-pre-wrap break-words text-transparent">
                {value}
              </span>
              <span className="whitespace-pre-wrap break-words text-muted/45">
                {ghost}
              </span>
            </div>
          ) : null}
          <textarea
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={disabled}
            rows={rows}
            placeholder={placeholder}
            className={cn(fieldClass, "relative min-h-[12rem] resize-y leading-relaxed")}
          />
        </div>
      ) : (
        <div className={cn("relative", shellClass)}>
          {ghost ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 flex items-center overflow-hidden px-3 py-2.5 text-sm"
            >
              <span className="truncate text-transparent">{value}</span>
              <span className="truncate text-muted/45">{ghost}</span>
            </div>
          ) : null}
          <input
            id={id}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            className={cn(fieldClass, "relative")}
          />
        </div>
      )}
      {hint ? (
        <p className="text-[10px] text-muted">
          {hint}
          {showGhost ? " · Space or Tab to accept gray suggestion" : ""}
        </p>
      ) : null}
    </div>
  );
}