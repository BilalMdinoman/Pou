"use client";

import { MailAvatar } from "@/components/mail/mail-avatar";
import { PouAvatar } from "@/components/agent/pou-avatar";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import {
  BOARD_COLUMNS,
  formatTaskDueLabel,
  isTaskOverdue,
  patchForBoardColumn,
  taskBoardColumn,
  taskProgressPercent,
  type TaskBoardColumn,
} from "@/lib/task-board-utils";
import {
  hrefForTaskStart,
  labelForTaskStart,
  resolveTaskStartTarget,
} from "@/lib/task-start-routes";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import { formatSubtasks, parseSubtasks } from "@/lib/task-followup";
import type { Task, TaskPriority, TaskRecurrence, TaskRole, TaskStatus } from "@/lib/types/records";
import {
  Calendar,
  CheckCircle2,
  Flag,
  ListChecks,
  Pencil,
  Play,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

const STATUSES: TaskStatus[] = [
  "suggested",
  "pending",
  "in_progress",
  "waiting",
  "completed",
  "cancelled",
];

const statusLabel: Record<TaskStatus, string> = {
  suggested: "Suggested",
  pending: "Pending",
  in_progress: "In progress",
  waiting: "Waiting",
  completed: "Completed",
  cancelled: "Cancelled",
};

type Mode = "view" | "edit";

export function TaskDetailDialog({
  task,
  onClose,
}: {
  task: Task | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const { activeWorkspace, operator } = useWorkspace();
  const { updateTask, tasksForWorkspace } = useWorkspaceData();
  const open = Boolean(task);
  const [mode, setMode] = useState<Mode>("view");
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<TaskStatus>("pending");
  const [stepsText, setStepsText] = useState("");
  const [role, setRole] = useState<TaskRole>("executive");
  const [recurrence, setRecurrence] = useState<TaskRecurrence>("none");
  const [blockedById, setBlockedById] = useState("");

  const photo =
    usableProfilePhoto(activeWorkspace.avatarUrl);

  useEffect(() => {
    if (!task) return;
    setMode("view");
    setError(null);
    setTitle(task.title);
    setDescription(task.description ?? "");
    setPriority(task.priority);
    setDueDate(task.dueDate ?? "");
    setStatus(task.status);
    setStepsText(formatSubtasks(task.subtasks));
    setRole(task.assigneeRole ?? "executive");
    setRecurrence(task.recurrence ?? "none");
    setBlockedById(task.blockedById ?? "");
  }, [task]);

  if (!task) return null;

  const column = taskBoardColumn(task);
  const colStyle = BOARD_COLUMNS.find((c) => c.id === column);
  const due = formatTaskDueLabel(task);
  const overdue = isTaskOverdue(task);
  const startTarget = resolveTaskStartTarget(task, activeWorkspace.id);
  const startLabel = labelForTaskStart(startTarget);
  const progress =
    task.status === "in_progress" || task.status === "waiting"
      ? taskProgressPercent(task)
      : null;

  function moveTo(col: TaskBoardColumn) {
    updateTask(task!.id, patchForBoardColumn(col));
    onClose();
  }

  function runStart() {
    updateTask(task!.id, { status: "in_progress", completedAt: undefined });
    const href = hrefForTaskStart(startTarget);
    onClose();
    router.push(href);
  }

  function askAgent() {
    const href = hrefForTaskStart({
      kind: "agent",
      prompt: `Help me complete this task: ${task!.title}. ${task!.description ?? ""}`.trim(),
    });
    onClose();
    router.push(href);
  }

  function markComplete() {
    updateTask(task!.id, patchForBoardColumn("completed"));
    onClose();
  }

  function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    updateTask(task!.id, {
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      dueDate: dueDate || undefined,
      status,
      subtasks: parseSubtasks(stepsText),
      assigneeRole: role,
      recurrence,
      blockedById: blockedById || undefined,
    });
    setMode("view");
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Task"
      bareContent
      className="max-w-lg overflow-hidden rounded-2xl"
    >
      {mode === "edit" ? (
        <form onSubmit={saveEdit} className="bg-surface">
          <div className="border-b border-border px-5 py-4">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border-0 bg-transparent px-0 text-lg font-semibold shadow-none focus-visible:ring-0"
            />
          </div>
          <div className="max-h-[min(70vh,28rem)] space-y-4 overflow-y-auto px-5 py-4">
            <Field label="Description" id="td-desc">
              <Textarea
                id="td-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="rounded-xl"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Priority" id="td-pri">
                <select
                  id="td-pri"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </Field>
              <Field label="Due date" id="td-due">
                <Input
                  id="td-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="rounded-xl"
                />
              </Field>
            </div>
            <Field label="Steps (one per line, [x] if done)" id="td-steps">
              <Textarea
                id="td-steps"
                value={stepsText}
                onChange={(e) => setStepsText(e.target.value)}
                placeholder={"Call the client\n[x] Send the file"}
              />
            </Field>
            <Field label="Assignee" id="td-role">
              <select
                id="td-role"
                value={role}
                onChange={(e) => setRole(e.target.value as TaskRole)}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm"
              >
                <option value="executive">{activeWorkspace.displayName}</option>
                <option value="operator">{operator.name || "Operator"}</option>
              </select>
            </Field>
            <Field label="Repeats" id="td-repeat">
              <select
                id="td-repeat"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm"
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </Field>
            <Field label="Waiting on" id="td-blocked">
              <select
                id="td-blocked"
                value={blockedById}
                onChange={(e) => setBlockedById(e.target.value)}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm"
              >
                <option value="">Nothing</option>
                {tasksForWorkspace
                  .filter((item) => item.id !== task.id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Status" id="td-status">
              <select
                id="td-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel[s]}
                  </option>
                ))}
              </select>
            </Field>
            {error ? (
              <p className="text-sm text-[var(--pou-error)]">{error}</p>
            ) : null}
          </div>
          <footer className="flex justify-end gap-2 border-t border-border px-5 py-4">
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
          <div
            className={cn(
              "border-b border-border bg-gradient-to-br from-accent-soft/80 to-surface px-5 pb-5 pt-6",
            )}
          >
            <span
              className={cn(
                "inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                colStyle?.pill ?? "border-border bg-background",
              )}
            >
              {colStyle?.title ?? statusLabel[task.status]}
            </span>
            <h2 className="mt-2 text-xl font-semibold leading-snug text-foreground">
              {task.title}
            </h2>
            {task.status === "suggested" ? (
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-accent">
                <Sparkles className="h-3 w-3" />
                Suggested by Pöü
              </p>
            ) : null}
          </div>

          <div className="space-y-4 px-5 py-4">
            <DetailRow
              icon={<ListChecks className="h-4 w-4 text-accent" />}
              label="What needs to be done"
              value={
                task.description?.trim() ||
                "No extra notes — use Start to jump to mail, calendar, or compose."
              }
            />
            {due ? (
              <DetailRow
                icon={<Calendar className="h-4 w-4 text-accent" />}
                label="Due"
                value={
                  overdue
                    ? `${due}\nOverdue`
                    : due
                }
                valueClass={overdue ? "text-[var(--pou-error)]" : undefined}
              />
            ) : null}
            <DetailRow
              icon={<Flag className="h-4 w-4 text-accent" />}
              label="Priority"
              value={
                task.priority === "high"
                  ? "High"
                  : task.priority === "medium"
                    ? "Normal"
                    : "Low"
              }
            />
            {progress != null ? (
              <DetailRow
                icon={<CheckCircle2 className="h-4 w-4 text-accent" />}
                label="Progress"
                value={`~${progress}% (in progress)`}
              />
            ) : null}
            {task.subtasks?.length ? (
              <DetailRow
                icon={<ListChecks className="h-4 w-4 text-accent" />}
                label="Steps"
                value={task.subtasks
                  .map((step) => `${step.done ? "Done" : "Open"} — ${step.title}`)
                  .join("\n")}
              />
            ) : null}
            {task.recurrence && task.recurrence !== "none" ? (
              <DetailRow
                icon={<Calendar className="h-4 w-4 text-accent" />}
                label="Repeats"
                value={task.recurrence}
              />
            ) : null}
            {task.blockedById ? (
              <DetailRow
                icon={<Flag className="h-4 w-4 text-accent" />}
                label="Waiting on"
                value={
                  tasksForWorkspace.find((item) => item.id === task.blockedById)?.title ??
                  "Another task"
                }
              />
            ) : null}
            {task.activity?.length ? (
              <DetailRow
                icon={<CheckCircle2 className="h-4 w-4 text-accent" />}
                label="History"
                value={task.activity
                  .slice(-5)
                  .map((entry) => entry.text)
                  .join("\n")}
              />
            ) : null}
            <div className="border-t border-border pt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                Assignee
              </p>
              <div className="flex items-center gap-2">
                <MailAvatar
                  name={
                    task.assigneeRole === "operator"
                      ? operator.name || "Operator"
                      : activeWorkspace.displayName
                  }
                  email={
                    task.assigneeRole === "operator"
                      ? operator.email
                      : activeWorkspace.workEmail
                  }
                  photoUrl={
                    task.assigneeRole === "operator"
                      ? usableProfilePhoto(operator.avatarUrl)
                      : photo
                  }
                  size="xs"
                  className="!h-9 !w-9 rounded-full ring-2 ring-accent/15"
                />
                <span className="text-sm text-foreground">
                  {task.assigneeRole === "operator"
                    ? operator.name || "Operator"
                    : activeWorkspace.displayName}
                </span>
              </div>
            </div>
            <MoveBlock>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                Move to column
              </p>
              <div className="flex flex-wrap gap-1.5">
                {BOARD_COLUMNS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={c.id === column}
                    onClick={() => moveTo(c.id)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                      c.id === column
                        ? "border-accent/40 bg-accent-soft text-accent-deep"
                        : "border-border bg-background text-muted hover:border-accent/30",
                    )}
                  >
                    {c.title}
                  </button>
                ))}
              </div>
            </MoveBlock>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-accent-soft/20 px-5 py-4">
            <div className="flex flex-wrap gap-2">
              {task.status !== "completed" ? (
                <Button type="button" size="sm" className="gap-1.5" onClick={runStart}>
                  <Play className="h-3.5 w-3.5" />
                  Start · {startLabel}
                </Button>
              ) : null}
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              {task.status === "suggested" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => updateTask(task.id, { status: "pending" })}
                >
                  Approve
                </Button>
              ) : null}
              {task.status !== "completed" && task.status !== "suggested" ? (
                <Button type="button" variant="secondary" size="sm" onClick={markComplete}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark complete
                </Button>
              ) : null}
              <Button type="button" variant="secondary" size="sm" onClick={askAgent}>
                <PouAvatar size="sm" animated={false} className="!h-5 !w-5 rounded-md" />
                Ask Pöü
              </Button>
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
  valueClass,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
          {label}
        </p>
        <p className={cn("mt-0.5 whitespace-pre-line text-sm text-foreground", valueClass)}>
          {value}
        </p>
      </div>
    </div>
  );
}

function Field({
  label,
  id,
  children,
}: {
  label: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted">
        {label}
      </Label>
      {children}
    </div>
  );
}

function MoveBlock({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}