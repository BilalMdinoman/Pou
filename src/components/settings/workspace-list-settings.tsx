"use client";

import {
  useWorkspace,
  type ExecutiveWorkspace,
} from "@/components/providers/workspace-provider";
import { AddExecutiveDialog } from "@/components/workspaces/add-executive-dialog";
import { Button } from "@/components/ui/button";
import { readProfilePhoto } from "@/lib/profile-photo-file";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import { Plus } from "lucide-react";
import { useState } from "react";

export function WorkspaceListSettings() {
  const {
    workspaces,
    activeWorkspace,
    setActiveWorkspaceId,
    updateWorkspace,
    removeWorkspace,
  } = useWorkspace();
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<ExecutiveWorkspace | null>(null);

  return (
  <>
    <ul className="divide-y divide-border rounded-lg border border-border">
      {workspaces.map((ws) => (
        <li
          key={ws.id}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <ExecutivePhoto
              name={ws.displayName}
              src={usableProfilePhoto(ws.avatarUrl)}
              onPick={async (file) => {
                const avatarUrl = await readProfilePhoto(file);
                updateWorkspace(ws.id, { avatarUrl });
              }}
            />
            <div>
              <p className="font-medium text-foreground">{ws.displayName}</p>
              <p className="text-sm text-muted">
                {[ws.jobTitle, ws.organization, ws.workEmail].filter(Boolean).join(" · ") ||
                  "Executive workspace"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditing(ws)}
            >
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={workspaces.length <= 1}
              title={
                workspaces.length <= 1
                  ? "Add another workspace before deleting this one"
                  : undefined
              }
              onClick={() => {
                if (
                  window.confirm(
                    `Delete ${ws.displayName}? It leaves the list. Add a new workspace if you still need one.`,
                  )
                ) {
                  removeWorkspace(ws.id);
                }
              }}
            >
              Delete
            </Button>
            {ws.id === activeWorkspace.id ? (
              <span className="text-xs font-medium text-accent-deep">Active</span>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setActiveWorkspaceId(ws.id)}
              >
                Switch
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className="mt-4"
      onClick={() => setAddOpen(true)}
    >
      <Plus className="h-4 w-4" />
      Add executive
    </Button>
    <AddExecutiveDialog open={addOpen} onClose={() => setAddOpen(false)} />
    <AddExecutiveDialog
      open={editing !== null}
      workspace={editing}
      onClose={() => setEditing(null)}
    />
  </>
  );
}

function ExecutivePhoto({
  name,
  src,
  onPick,
}: {
  name: string;
  src?: string;
  onPick: (file: File) => Promise<void>;
}) {
  const letter = (name.match(/[A-Za-z0-9]/)?.[0] ?? "?").toUpperCase();
  return (
    <label className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-accent-soft text-sm font-semibold text-accent-deep">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        letter
      )}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void onPick(file);
        }}
      />
    </label>
  );
}