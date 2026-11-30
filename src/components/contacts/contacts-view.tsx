"use client";

import { AddContactDialog } from "@/components/contacts/add-contact-dialog";
import { ContactDetailDialog } from "@/components/contacts/contact-detail-dialog";
import { useAccountContactPhoto } from "@/components/contacts/use-account-contact-photo";
import { MailAvatar } from "@/components/mail/mail-avatar";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

export function ContactsView() {
  const { activeWorkspace } = useWorkspace();
  const { contactsForWorkspace, hydrated } = useWorkspaceData();
  const accountPhoto = useAccountContactPhoto(contactsForWorkspace);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const searchParams = useSearchParams();

  const selected = useMemo(
    () => contactsForWorkspace.find((c) => c.id === selectedId) ?? null,
    [contactsForWorkspace, selectedId],
  );

  useEffect(() => {
    if (searchParams.get("add") === "1") setAddOpen(true);
  }, [searchParams]);

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] min-h-[480px] flex-col lg:-m-6">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs text-muted">{activeWorkspace.displayName}</p>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
              Contacts
            </h1>
          </div>
          <Button
            onClick={() => setAddOpen(true)}
            className="rounded-full"
            size="sm"
          >
            <Plus className="h-4 w-4" />
            Add contact
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!hydrated ? (
            <p className="px-6 py-10 text-center text-sm text-muted">Loading…</p>
          ) : contactsForWorkspace.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-muted">No contacts yet for this workspace.</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => setAddOpen(true)}
              >
                Add your first contact
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {contactsForWorkspace.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-accent-soft/30 sm:gap-4 sm:px-6",
                      selectedId === c.id && "bg-accent-soft/40",
                    )}
                  >
                    <MailAvatar
                      name={c.fullName}
                      email={c.email}
                      size="sm"
                      fallbackPhotoUrl={accountPhoto(c)}
                      className="!h-11 !w-11 shrink-0 rounded-full ring-2 ring-surface"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">
                        {c.fullName}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {[c.jobTitle, c.organization].filter(Boolean).join(" · ") ||
                          c.email ||
                          c.phone ||
                          "No details yet"}
                      </p>
                    </div>
                    <div className="hidden min-w-0 max-w-[40%] shrink-0 text-right sm:block">
                      {c.email ? (
                        <p className="truncate text-xs text-muted">{c.email}</p>
                      ) : (
                        <p className="text-xs text-muted">—</p>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <AddContactDialog open={addOpen} onClose={() => setAddOpen(false)} />
      <ContactDetailDialog
        contact={selected}
        fallbackPhotoUrl={selected ? accountPhoto(selected) : undefined}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}