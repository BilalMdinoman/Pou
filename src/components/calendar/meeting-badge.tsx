import { cn } from "@/lib/cn";

export function MeetingBadge({
  provider,
  className,
}: {
  provider: "zoom" | "meet";
  className?: string;
}) {
  if (provider === "zoom") {
    return (
      <span
        className={cn(
          "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] bg-[#0B5CFF]",
          className,
        )}
        aria-label="Zoom"
        title="Zoom"
      >
        <svg viewBox="0 0 16 16" className="h-[62%] w-[62%]" aria-hidden>
          <rect x="1.4" y="4.2" width="8.2" height="7.6" rx="1.6" fill="white" />
          <path d="M10.3 6.3 14.4 4.3v7.4l-4.1-2V6.3Z" fill="white" />
        </svg>
      </span>
    );
  }

  return (
    <span
      className={cn("inline-flex h-4 w-4 shrink-0", className)}
      aria-label="Google Meet"
      title="Google Meet"
    >
      <svg viewBox="0 0 16 16" className="h-full w-full" aria-hidden>
        <path d="M1.6 5.1h6.6c.8 0 1.4.6 1.4 1.4v4.1c0 .8-.6 1.4-1.4 1.4H2.4c-.4 0-.8-.4-.8-.8V5.1Z" fill="#00832D" />
        <path d="M9.6 6.7 14.2 4.4v7.2L9.6 9.3V6.7Z" fill="#00AC47" />
        <path d="M1.6 5.1h3.1L1.6 8.6V5.1Z" fill="#FFBA00" />
        <path d="M4.7 12H2.4L4.7 8.6V12Z" fill="#0066DA" />
        <path d="M4.7 5.1h4.9c.4 0 .6.3.6.7L4.7 8.7V5.1Z" fill="#FF3D00" />
        <path d="M10.2 8.4v2.9c0 .4-.3.7-.7.7H4.7l5.5-3.6Z" fill="#2684FC" />
      </svg>
    </span>
  );
}
