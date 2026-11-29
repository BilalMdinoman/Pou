"use client";

import { useWorkspace, type ExecutiveWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { initialsFromName, slugFromExecutiveName } from "@/lib/workspace-utils";
import { useState, type FormEvent } from "react";

export function AddExecutiveDialog({
  open,
  onClose,
  workspace,
}: {
  open: boolean;
  onClose: () => void;
  workspace?: ExecutiveWorkspace | null;
}) {
  const { addWorkspace, updateWorkspace, setActiveWorkspaceId, workspaces } =
    useWorkspace();
  const [error, setError] = useState<string | null>(null);
  const editing = Boolean(workspace);

  function resetAndClose() {
    setError(null);
    onClose();
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const fullName = String(form.get("fullName") ?? "").trim();
    const displayName =
      String(form.get("displayName") ?? "").trim() || fullName;
    const organization = String(form.get("organization") ?? "").trim();
    const jobTitle = String(form.get("jobTitle") ?? "").trim();
    const workEmail = String(form.get("workEmail") ?? "").trim();
    const timeZone = String(form.get("timeZone") ?? "").trim();
    const notes = String(form.get("notes") ?? "").trim();
    const preferences = {
      dueSoon: form.get("prefDueSoon") === "on",
      overdue: form.get("prefOverdue") === "on",
      meetings: form.get("prefMeetings") === "on",
      suggestions: form.get("prefSuggestions") === "on",
    };

    if (!fullName) {
      setError("Full name is required.");
      return;
    }

    if (workspace) {
      updateWorkspace(workspace.id, {
        fullName,
        displayName,
        organization: organization || undefined,
        jobTitle: jobTitle || undefined,
        workEmail: workEmail || undefined,
        timeZone: timeZone || undefined,
        notes: notes || undefined,
        preferences,
        initials: initialsFromName(fullName),
      });
      resetAndClose();
      return;
    }

    const baseId = slugFromExecutiveName(fullName);
    let id = baseId;
    let i = 2;
    while (workspaces.some((w) => w.id === id)) {
      id = `${baseId}-${i}`;
      i += 1;
    }

    const created: ExecutiveWorkspace = {
      id,
      fullName,
      displayName,
      organization: organization || undefined,
      jobTitle: jobTitle || undefined,
      workEmail: workEmail || undefined,
      timeZone: timeZone || undefined,
      notes: notes || undefined,
      preferences,
      initials: initialsFromName(fullName),
    };

    addWorkspace(created);
    setActiveWorkspaceId(id);
    resetAndClose();
    e.currentTarget.reset();
  }

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title={editing ? "Edit workspace" : "Add executive"}
      description={
        editing
          ? "Update this workspace. Its mail stays with it."
          : "Create a new executive workspace. Optional fields can be completed later in Settings."
      }
    >
      <form
        key={workspace?.id ?? "new"}
        onSubmit={onSubmit}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              name="fullName"
              required
              autoComplete="name"
              defaultValue={workspace?.fullName ?? ""}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="displayName">Display name</Label>
            <Input
              id="displayName"
              name="displayName"
              placeholder="Defaults to full name"
              defaultValue={workspace?.displayName ?? ""}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="jobTitle">Job title</Label>
            <Input
              id="jobTitle"
              name="jobTitle"
              defaultValue={workspace?.jobTitle ?? ""}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="organization">Organization</Label>
            <Input
              id="organization"
              name="organization"
              defaultValue={workspace?.organization ?? ""}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="workEmail">Work email</Label>
            <Input
              id="workEmail"
              name="workEmail"
              type="email"
              autoComplete="email"
              defaultValue={workspace?.workEmail ?? ""}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="timeZone">Time zone</Label>
            <Input
              id="timeZone"
              name="timeZone"
              placeholder="e.g. America/New_York"
              defaultValue={workspace?.timeZone ?? ""}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm font-medium text-foreground">Notices for this workspace</p>
            {(
              [
                ["prefDueSoon", "Tasks due soon"],
                ["prefOverdue", "Overdue tasks"],
                ["prefMeetings", "Meetings coming up"],
                ["prefSuggestions", "Pöü suggestions"],
              ] as const
            ).map(([name, label]) => (
              <label key={name} className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  name={name}
                  defaultChecked={workspace?.preferences?.[name === "prefDueSoon" ? "dueSoon" : name === "prefOverdue" ? "overdue" : name === "prefMeetings" ? "meetings" : "suggestions"] !== false}
                />
                {label}
              </label>
            ))}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              name="notes"
              placeholder="Working hours, communication preferences, etc."
              defaultValue={workspace?.notes ?? ""}
            />
          </div>
        </div>

        {error ? (
          <p className="text-sm text-[var(--pou-error)]" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={resetAndClose}>
            Cancel
          </Button>
          <Button type="submit">{editing ? "Save" : "Create workspace"}</Button>
        </div>
      </form>
    </Modal>
  );
}