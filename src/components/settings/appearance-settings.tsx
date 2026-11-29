"use client";

import { useTheme, type Appearance } from "@/components/providers/theme-provider";
import { cn } from "@/lib/cn";

const options: { value: Appearance; label: string; description: string }[] = [
  { value: "light", label: "Light", description: "White + purple (default)" },
  { value: "dark", label: "Dark", description: "Professional dark surfaces" },
  { value: "system", label: "System", description: "Match OS preference" },
];

export function AppearanceSettings() {
  const { appearance, setAppearance } = useTheme();

  return (
    <div className="flex flex-col gap-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => setAppearance(opt.value)}
          className={cn(
            "flex flex-col items-start rounded-lg border px-4 py-3 text-left transition-colors",
            appearance === opt.value
              ? "border-accent bg-accent-soft"
              : "border-border bg-surface hover:border-accent/30",
          )}
        >
          <span className="text-sm font-semibold text-foreground">
            {opt.label}
          </span>
          <span className="text-xs text-muted">{opt.description}</span>
        </button>
      ))}
    </div>
  );
}