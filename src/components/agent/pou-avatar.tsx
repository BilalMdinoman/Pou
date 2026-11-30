"use client";

import { cn } from "@/lib/cn";

export function PouAvatar({
  size = "md",
  animated = true,
  variant = "mark",
  className,
}: {
  size?: "sm" | "md" | "lg";
  animated?: boolean;
  /** Photo mark everywhere else. The eyed bot is only for the agent. */
  variant?: "mark" | "bot";
  className?: string;
}) {
  const box =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-14 w-14" : "h-10 w-10";
  const scale = size === "sm" ? 0.72 : size === "lg" ? 1.28 : 1;

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent-soft shadow-sm",
        variant === "bot" && "text-accent",
        box,
        animated && "pou-avatar-float",
        className,
      )}
      aria-hidden
    >
      {variant === "bot" ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-accent"
          style={{ width: 24 * scale, height: 24 * scale }}
        >
          <path d="M12 8V4H8" />
          <rect width="16" height="12" x="4" y="8" rx="2" />
          <path d="M2 14h2" />
          <path d="M20 14h2" />
          {animated ? (
            <>
              <g className="pou-bot-eye pou-bot-eye-l">
                <path d="M9 13v2" />
              </g>
              <g className="pou-bot-eye pou-bot-eye-r">
                <path d="M15 13v2" />
              </g>
            </>
          ) : (
            <>
              <path d="M9 13v2" />
              <path d="M15 13v2" />
            </>
          )}
        </svg>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/pou-bot-icon.jpg"
          alt=""
          className="h-full w-full object-contain"
        />
      )}
    </div>
  );
}
