"use client";

import { MailAvatar } from "@/components/mail/mail-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Contact } from "@/lib/types/records";
import type { EventAttendee } from "@/lib/types/records";
import { Plus, X } from "lucide-react";
import { useState } from "react";

export function CalendarEventAttendees({
  executiveName,
  executiveEmail,
  executivePhoto,
  attendees,
  onChange,
  contacts,
}: {
  executiveName: string;
  executiveEmail?: string;
  executivePhoto?: string;
  attendees: EventAttendee[];
  onChange: (next: EventAttendee[]) => void;
  contacts: Contact[];
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  function add(att: EventAttendee) {
    const key = att.email.trim().toLowerCase();
    if (!key || attendees.some((a) => a.email.toLowerCase() === key)) return;
    onChange([...attendees, { email: att.email.trim(), name: att.name?.trim() }]);
    setEmail("");
    setName("");
    setOpen(false);
  }

  function addFromContact(c: Contact) {
    if (!c.email) return;
    add({ email: c.email, name: c.fullName });
  }

  const dialable = contacts.filter((c) => c.email);

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted">People</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-accent/40 bg-accent-soft/30 text-accent hover:bg-accent-soft"
          aria-label="Add guest"
          title="Add guest"
        >
          <Plus className="h-4 w-4" />
        </button>
        <MailAvatar
          name={executiveName}
          email={executiveEmail}
          photoUrl={executivePhoto}
          size="xs"
          className="!h-9 !w-9 rounded-full ring-2 ring-accent/20"
        />
        {attendees.map((a) => (
          <span key={a.email} className="relative">
            <MailAvatar
              name={a.name ?? a.email}
              email={a.email}
              size="xs"
              className="!h-9 !w-9 rounded-full ring-2 ring-surface"
            />
            <button
              type="button"
              onClick={() =>
                onChange(attendees.filter((x) => x.email !== a.email))
              }
              className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-surface text-muted shadow-sm hover:text-foreground"
              aria-label="Remove guest"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </span>
        ))}
      </div>

      {open ? (
        <div className="rounded-xl border border-border bg-background p-3 shadow-sm">
          {dialable.length > 0 ? (
            <>
              <p className="mb-1.5 text-[11px] font-medium text-muted">
                From contacts
              </p>
              <ul className="mb-3 max-h-32 space-y-0.5 overflow-y-auto">
                {dialable.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => addFromContact(c)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-accent-soft/50"
                    >
                      <MailAvatar
                        name={c.fullName}
                        email={c.email}
                        size="xs"
                        className="!h-7 !w-7 rounded-full"
                      />
                      <span className="min-w-0 truncate">
                        <span className="font-medium text-foreground">
                          {c.fullName}
                        </span>
                        <span className="text-muted"> · {c.email}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="mb-1.5 text-[11px] font-medium text-muted">Or add email</p>
          <div className="flex flex-wrap gap-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name"
              className="min-w-0 flex-1 rounded-lg text-xs"
            />
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@company.com"
              type="email"
              className="min-w-0 flex-[1.2] rounded-lg text-xs"
            />
          </div>
          <Button
            type="button"
            size="sm"
            className="mt-2 w-full rounded-xl"
            disabled={!email.trim()}
            onClick={() => add({ email, name: name || email.split("@")[0] })}
          >
            Add person
          </Button>
        </div>
      ) : null}
    </div>
  );
}