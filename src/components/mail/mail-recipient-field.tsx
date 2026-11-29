"use client";

import { MailAvatar } from "@/components/mail/mail-avatar";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { cn } from "@/lib/cn";
import { workspaceMailMessages } from "@/lib/mail-messages-storage";
import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export type RecipientOption = {
  email: string;
  name: string;
  source: "contact" | "mail";
};

export function MailRecipientField({
  value,
  onChange,
  disabled,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  id?: string;
}) {
  const { activeWorkspace } = useWorkspace();
  const { contactsForWorkspace } = useWorkspaceData();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  const options = useMemo(() => {
    const map = new Map<string, RecipientOption>();
    for (const c of contactsForWorkspace) {
      if (!c.email) continue;
      map.set(c.email.toLowerCase(), {
        email: c.email,
        name: c.fullName,
        source: "contact",
      });
    }
    const messages = workspaceMailMessages(activeWorkspace.id);
    for (const m of messages) {
      if (m.fromEmail && !m.fromEmail.includes("workspace")) {
        const key = m.fromEmail.toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            email: m.fromEmail,
            name: m.fromName,
            source: "mail",
          });
        }
      }
    }
    return [...map.values()].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }, [contactsForWorkspace, activeWorkspace.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.email.toLowerCase().includes(q) ||
        o.name.toLowerCase().includes(q),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (wrapRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function pick(opt: RecipientOption) {
    onChange(opt.email);
    setQuery(opt.email);
    setOpen(false);
  }

  return (
    <div ref={wrapRef} className="relative">
      <div
        className={cn(
          "flex items-center gap-2 rounded-xl border border-border bg-background px-2 shadow-sm transition",
          open && "border-accent/35 ring-2 ring-accent/10",
          disabled && "opacity-60",
        )}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-accent-soft/40"
          aria-label="Show recipients"
        >
          <ChevronDown
            className={cn("h-4 w-4 transition", open && "rotate-180")}
          />
        </button>
        <input
          id={id}
          type="email"
          autoComplete="off"
          disabled={disabled}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search contacts or type an email…"
          className="min-w-0 flex-1 bg-transparent py-2.5 pr-2 text-sm outline-none placeholder:text-muted"
        />
      </div>

      {open && !disabled ? (
        <ul className="absolute left-0 right-0 z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-border bg-surface py-1 shadow-lg">
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-xs text-muted">
              {options.length === 0
                ? "Add contacts or send mail to see addresses here."
                : "No matches — press Enter to use typed email."}
            </li>
          ) : (
            filtered.map((opt) => (
              <li key={opt.email}>
                <button
                  type="button"
                  onClick={() => pick(opt)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent-soft/40"
                >
                  <MailAvatar
                    name={opt.name}
                    email={opt.email}
                    size="xs"
                    className="!h-8 !w-8 shrink-0 rounded-full"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">
                      {opt.name}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {opt.email}
                      {opt.source === "mail" ? " · recent" : " · contact"}
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}