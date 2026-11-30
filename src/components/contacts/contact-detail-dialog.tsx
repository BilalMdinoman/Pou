"use client";

import { MailAvatar } from "@/components/mail/mail-avatar";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import type { Contact } from "@/lib/types/records";
import {
  Building2,
  Briefcase,
  Check,
  Copy,
  Mail,
  Pencil,
  Phone,
  StickyNote,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Mode = "view" | "edit";

export function ContactDetailDialog({
  contact,
  fallbackPhotoUrl,
  onClose,
}: {
  contact: Contact | null;
  fallbackPhotoUrl?: string;
  onClose: () => void;
}) {
  const { updateContact, deleteContact } = useWorkspaceData();
  const open = Boolean(contact);
  const [mode, setMode] = useState<Mode>("view");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [organization, setOrganization] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!contact) return;
    setMode("view");
    setConfirmDelete(false);
    setError(null);
    setCopied(null);
    setFullName(contact.fullName);
    setOrganization(contact.organization ?? "");
    setJobTitle(contact.jobTitle ?? "");
    setEmail(contact.email ?? "");
    setPhone(contact.phone ?? "");
    setNotes(contact.notes ?? "");
  }, [contact]);

  function copyValue(key: string, value: string) {
    if (!value.trim()) return;
    void navigator.clipboard.writeText(value.trim()).then(() => {
      setCopied(key);
      window.setTimeout(() => setCopied(null), 2000);
    });
  }

  function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!contact) return;
    setError(null);
    const name = fullName.trim();
    if (!name) {
      setError("Name is required.");
      return;
    }
    updateContact(contact.id, {
      fullName: name,
      organization: organization.trim() || undefined,
      jobTitle: jobTitle.trim() || undefined,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    setMode("view");
  }

  function remove() {
    if (!contact) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteContact(contact.id);
    onClose();
  }

  const subtitle =
    [contact?.jobTitle, contact?.organization].filter(Boolean).join(" · ") ||
    "Workspace contact";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Contact"
      bareContent
      className="max-w-lg overflow-hidden rounded-2xl"
    >
      {!contact ? null : mode === "edit" ? (
        <form onSubmit={saveEdit} className="bg-surface">
          <div className="border-b border-border px-5 py-4">
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full name"
              className="border-0 bg-transparent px-0 text-lg font-semibold shadow-none focus-visible:ring-0"
              required
            />
          </div>
          <div className="max-h-[min(70vh,28rem)] space-y-4 overflow-y-auto px-5 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Organization" id="c-org" value={organization} onChange={setOrganization} />
              <Field label="Job title" id="c-title" value={jobTitle} onChange={setJobTitle} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Email" id="c-email" value={email} onChange={setEmail} type="email" />
              <Field label="Phone" id="c-phone" value={phone} onChange={setPhone} type="tel" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-notes" className="text-xs text-muted">
                Notes
              </Label>
              <Textarea
                id="c-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                className="rounded-xl"
              />
            </div>
            {error ? (
              <p className="text-sm text-[var(--pou-error)]">{error}</p>
            ) : null}
          </div>
          <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-4">
            <Button type="button" variant="secondary" size="sm" onClick={() => setMode("view")}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save changes
            </Button>
          </footer>
        </form>
      ) : (
        <div className="bg-surface">
          <div className="border-b border-border bg-gradient-to-br from-accent-soft/80 to-surface px-5 pb-5 pt-6 text-center">
            <MailAvatar
              name={contact.fullName}
              email={contact.email}
              size="lg"
              fallbackPhotoUrl={fallbackPhotoUrl}
              className="!mx-auto !h-20 !w-20 rounded-full ring-4 ring-surface shadow-md"
            />
            <h2 className="mt-3 text-xl font-semibold text-foreground">
              {contact.fullName}
            </h2>
            <p className="mt-1 text-sm text-muted">{subtitle}</p>
          </div>

          <div className="space-y-4 px-5 py-4">
            {contact.email ? (
              <DetailRow
                icon={<Mail className="h-4 w-4 text-accent" />}
                label="Email"
                value={contact.email}
                copyKey="email"
                copied={copied}
                onCopy={copyValue}
              />
            ) : null}
            {contact.phone ? (
              <DetailRow
                icon={<Phone className="h-4 w-4 text-accent" />}
                label="Phone"
                value={contact.phone}
                copyKey="phone"
                copied={copied}
                onCopy={copyValue}
                href={`tel:${contact.phone.replace(/\s/g, "")}`}
              />
            ) : null}
            {contact.organization ? (
              <DetailRow
                icon={<Building2 className="h-4 w-4 text-accent" />}
                label="Organization"
                value={contact.organization}
                copyKey="org"
                copied={copied}
                onCopy={copyValue}
              />
            ) : null}
            {contact.jobTitle ? (
              <DetailRow
                icon={<Briefcase className="h-4 w-4 text-accent" />}
                label="Role"
                value={contact.jobTitle}
                copyKey="role"
                copied={copied}
                onCopy={copyValue}
              />
            ) : null}
            {contact.notes ? (
              <DetailRow
                icon={<StickyNote className="h-4 w-4 text-accent" />}
                label="Notes"
                value={contact.notes}
                copyKey="notes"
                copied={copied}
                onCopy={copyValue}
              />
            ) : (
              <p className="text-sm text-muted">No notes for this contact.</p>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              {contact.email ? (
                <Link
                  href={`/mail?compose=1&to=${encodeURIComponent(contact.email)}`}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-transparent bg-accent px-4 text-sm font-medium text-white shadow-sm transition hover:bg-accent-deep"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  Send email
                </Link>
              ) : null}
              {contact.phone ? (
                <a
                  href={`tel:${contact.phone.replace(/\s/g, "")}`}
                  className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-accent-soft"
                >
                  Call
                </a>
              ) : null}
            </div>

            {confirmDelete ? (
              <p className="rounded-lg bg-[var(--pou-error)]/10 px-3 py-2 text-sm text-[var(--pou-error)]">
                Tap Delete again to remove this contact permanently.
              </p>
            ) : null}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-accent-soft/20 px-5 py-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-[var(--pou-error)] hover:bg-[var(--pou-error)]/10"
              onClick={remove}
            >
              <Trash2 className="h-4 w-4" />
              {confirmDelete ? "Confirm delete" : "Delete"}
            </Button>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button type="button" size="sm" onClick={() => setMode("edit")}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          </footer>
        </div>
      )}
    </Modal>
  );
}

function DetailRow({
  icon,
  label,
  value,
  copyKey,
  copied,
  onCopy,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  copyKey: string;
  copied: string | null;
  onCopy: (key: string, value: string) => void;
  href?: string;
}) {
  const didCopy = copied === copyKey;
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
          {label}
        </p>
        {href ? (
          <a
            href={href}
            className="mt-0.5 block break-all text-sm text-accent hover:underline"
          >
            {value}
          </a>
        ) : (
          <p className="mt-0.5 break-words text-sm text-foreground">{value}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onCopy(copyKey, value)}
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted transition hover:bg-accent-soft/50 hover:text-foreground",
          didCopy && "border-accent/30 text-accent",
        )}
        aria-label={`Copy ${label}`}
        title="Copy"
      >
        {didCopy ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function Field({
  label,
  id,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl"
      />
    </div>
  );
}