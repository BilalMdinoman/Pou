import { Button } from "@/components/ui/button";
import type { LucideIcon } from "lucide-react";

export function PlaceholderModule({
  title,
  description,
  icon: Icon,
  phase,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  phase: string;
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-xl border border-border bg-surface px-8 py-14 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-accent-soft text-accent">
        <Icon className="h-7 w-7" />
      </div>
      <div>
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
      </div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        Planned — {phase}
      </p>
      <Button variant="secondary" disabled>
        Connect integrations to enable
      </Button>
    </div>
  );
}