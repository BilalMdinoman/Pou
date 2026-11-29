"use client";

import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { useState, type FormEvent } from "react";

export function AddContactDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { addContact } = useWorkspaceData();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const fullName = String(form.get("fullName") ?? "").trim();
    if (!fullName) {
      setError("Name is required.");
      return;
    }
    addContact({
      fullName,
      organization: String(form.get("organization") ?? "").trim() || undefined,
      jobTitle: String(form.get("jobTitle") ?? "").trim() || undefined,
      email: String(form.get("email") ?? "").trim() || undefined,
      phone: String(form.get("phone") ?? "").trim() || undefined,
      notes: String(form.get("notes") ?? "").trim() || undefined,
    });
    e.currentTarget.reset();
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Add contact">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="contact-name">Full name</Label>
          <Input id="contact-name" name="fullName" required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="contact-org">Organization</Label>
            <Input id="contact-org" name="organization" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contact-title">Job title</Label>
            <Input id="contact-title" name="jobTitle" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="contact-email">Email</Label>
            <Input id="contact-email" name="email" type="email" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contact-phone">Phone</Label>
            <Input id="contact-phone" name="phone" type="tel" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-notes">Notes</Label>
          <Textarea id="contact-notes" name="notes" rows={2} />
        </div>
        {error ? (
          <p className="text-sm text-[var(--pou-error)]">{error}</p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save contact</Button>
        </div>
      </form>
    </Modal>
  );
}