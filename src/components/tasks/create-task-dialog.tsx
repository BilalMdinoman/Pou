"use client";

import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import type { TaskPriority, TaskStatus } from "@/lib/types/records";
import { useEffect, useState, type FormEvent } from "react";

export function CreateTaskDialog({
  open,
  onClose,
  defaultStatus = "pending",
}: {
  open: boolean;
  onClose: () => void;
  defaultStatus?: TaskStatus;
}) {
  const { addTask } = useWorkspaceData();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);

  useEffect(() => {
    if (open) setStatus(defaultStatus);
  }, [open, defaultStatus]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    if (!title) {
      setError("Title is required.");
      return;
    }
    addTask({
      title,
      description: String(form.get("description") ?? "").trim() || undefined,
      priority: form.get("priority") as TaskPriority,
      dueDate: String(form.get("dueDate") ?? "") || undefined,
      status,
    });
    e.currentTarget.reset();
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Create task">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="task-title">Title</Label>
          <Input id="task-title" name="title" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-desc">Description</Label>
          <Textarea id="task-desc" name="description" rows={3} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-status">Status</Label>
          <select
            id="task-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as TaskStatus)}
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="waiting">Waiting</option>
            <option value="suggested">Suggested (AI)</option>
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="task-priority">Priority</Label>
            <select
              id="task-priority"
              name="priority"
              defaultValue="medium"
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-due">Due date</Label>
            <Input id="task-due" name="dueDate" type="date" />
          </div>
        </div>
        {error ? (
          <p className="text-sm text-[var(--pou-error)]">{error}</p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Create</Button>
        </div>
      </form>
    </Modal>
  );
}