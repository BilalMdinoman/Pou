import { cn } from "@/lib/cn";

/** Compact mascot. Fixed box so nav rows do not shift. */
export function PouMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/pou-bot-icon.jpg"
      alt=""
      className={cn("h-8 w-8 shrink-0 rounded-lg object-contain", className)}
    />
  );
}

/** Mascot plus wordmark for splash and sign-in, where the name has room. */
export function PouLogo({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/pou-logo.jpg"
      alt="Pöü"
      className={cn(
        "h-auto w-36 max-w-full shrink-0 object-contain",
        className,
      )}
    />
  );
}
