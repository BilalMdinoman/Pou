"use client";

import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog";
import { MailAvatar } from "@/components/mail/mail-avatar";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { cn } from "@/lib/cn";
import {
  BOARD_COLUMNS,
  defaultStatusForColumn,
  formatTaskDueLabel,
  isTaskOverdue,
  taskBoardColumn,
  taskProgressPercent,
  type TaskBoardColumn,
} from "@/lib/task-board-utils";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import type { Task, TaskStatus } from "@/lib/types/records";
import {
  Calendar,
  Flag,
  MoreHorizontal,
  Plus,
  Sparkles,
} from "lucide-react";
import {
  hrefForTaskStart,
  resolveTaskStartTarget,
} from "@/lib/task-start-routes";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export function TasksView() {
  const { activeWorkspace } = useWorkspace();
  const router = useRouter();
  const { tasksForWorkspace, taskStats, updateTaskStatus, updateTask, hydrated } =
    useWorkspaceData();
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaultStatus, setCreateDefaultStatus] =
    useState<TaskStatus>("pending");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lens, setLens] = useState<"all" | "today" | "overdue" | "suggested">("all");

  const selected = useMemo(
    () => tasksForWorkspace.find((t) => t.id === selectedId) ?? null,
    [tasksForWorkspace, selectedId],
  );

  const boardTasks = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return tasksForWorkspace.filter((task) => {
      if (task.status === "cancelled") return false;
      if (lens === "today") return task.dueDate === today && task.status !== "completed";
      if (lens === "overdue") return isTaskOverdue(task);
      if (lens === "suggested") return task.status === "suggested";
      return true;
    });
  }, [tasksForWorkspace, lens]);

  const photo = usableProfilePhoto(activeWorkspace.avatarUrl);

  function openCreate(col: TaskBoardColumn) {
    setCreateDefaultStatus(defaultStatusForColumn(col));
    setCreateOpen(true);
  }

  function startTask(task: Task) {
    updateTask(task.id, { status: "in_progress", completedAt: undefined });
    const href = hrefForTaskStart(
      resolveTaskStartTarget(task, activeWorkspace.id),
    );
    setSelectedId(null);
    router.push(href);
  }

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] min-h-[520px] min-w-0 flex-col overflow-hidden overflow-x-hidden lg:-m-6">
      <header className="shrink-0 border-b border-border bg-surface px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <MailAvatar
              name={activeWorkspace.displayName}
              email={activeWorkspace.workEmail}
              photoUrl={photo}
              size="sm"
              className="!h-11 !w-11 rounded-full ring-2 ring-accent/15"
            />
            <div>
              <p className="text-xs text-muted">{activeWorkspace.displayName}</p>
              <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
                Task board
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-center text-xs">
            <MiniStat label="Open" value={hydrated ? taskStats.open : "—"} />
            <MiniStat label="Due today" value={hydrated ? taskStats.dueToday : "—"} />
            <MiniStat
              label="Overdue"
              value={hydrated ? taskStats.overdue : "—"}
              alert={hydrated && taskStats.overdue > 0}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["today", "Today"],
              ["overdue", "Overdue"],
              ["suggested", "Suggested"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setLens(id)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] font-medium",
                lens === id
                  ? "border-accent/40 bg-accent-soft text-accent-deep"
                  : "border-border bg-background text-muted",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-[var(--pou-bg)]/40 p-4 sm:p-5 md:overflow-x-auto md:overflow-y-hidden">
        <div className="flex min-w-0 flex-col gap-4 md:h-full md:min-w-[56rem] md:flex-row">
          {BOARD_COLUMNS.map((col) => {
            const tasks = boardTasks.filter(
              (t) => taskBoardColumn(t) === col.id,
            );
            return (
              <TaskColumn
                key={col.id}
                column={col}
                tasks={tasks}
                executiveName={activeWorkspace.displayName}
                executivePhoto={photo}
                executiveEmail={activeWorkspace.workEmail}
                onAdd={() => openCreate(col.id)}
                onSelect={(t) => setSelectedId(t.id)}
                onStatus={updateTaskStatus}
                onStart={startTask}
              />
            );
          })}
        </div>
      </div>

      <CreateTaskDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultStatus={createDefaultStatus}
      />
      <TaskDetailDialog
        task={selected}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}

function MiniStat({
  label,
  value,
  alert,
}: {
  label: string;
  value: number | string;
  alert?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-background px-3 py-2 shadow-sm">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
        {label}
      </p>
      <p
        className={cn(
          "text-lg font-semibold tabular-nums",
          alert ? "text-[var(--pou-error)]" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function TaskColumn({
  column,
  tasks,
  executiveName,
  executivePhoto,
  executiveEmail,
  onAdd,
  onSelect,
  onStatus,
  onStart,
}: {
  column: (typeof BOARD_COLUMNS)[number];
  tasks: Task[];
  executiveName: string;
  executivePhoto?: string;
  executiveEmail?: string;
  onAdd: () => void;
  onSelect: (t: Task) => void;
  onStatus: (id: string, s: TaskStatus) => void;
  onStart: (t: Task) => void;
}) {
  return (
    <section className="flex w-full min-w-0 max-w-none flex-none flex-col rounded-2xl border border-border/80 bg-surface/90 shadow-sm md:h-full md:min-w-[13.5rem] md:max-w-[17rem] md:flex-1">
      <div className="flex items-center justify-between gap-2 border-b border-dashed border-border px-3 py-3">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
            column.pill,
          )}
        >
          <StatusDot column={column.id} />
          {column.title}
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            className="rounded-md p-1 text-muted hover:bg-accent-soft/40"
            aria-label={`Add task to ${column.title}`}
            onClick={onAdd}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ul className="flex flex-col gap-2.5 p-2.5 md:min-h-0 md:flex-1 md:overflow-y-auto">
        {tasks.length === 0 ? (
          <li className="py-8 text-center text-[11px] text-muted">
            No tasks here
          </li>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              column={column.id}
              executiveName={executiveName}
              executivePhoto={executivePhoto}
              executiveEmail={executiveEmail}
              onOpen={() => onSelect(task)}
              onStatus={onStatus}
              onStart={() => onStart(task)}
            />
          ))
        )}
      </ul>
    </section>
  );
}

function StatusDot({ column }: { column: TaskBoardColumn }) {
  const col = BOARD_COLUMNS.find((c) => c.id === column);
  return (
    <span
      className={cn("h-2 w-2 rounded-full", col?.dot ?? "bg-muted")}
      aria-hidden
    />
  );
}

function TaskCard({
  task,
  column,
  executiveName,
  executivePhoto,
  executiveEmail,
  onOpen,
  onStatus,
  onStart,
}: {
  task: Task;
  column: TaskBoardColumn;
  executiveName: string;
  executivePhoto?: string;
  executiveEmail?: string;
  onOpen: () => void;
  onStatus: (id: string, s: TaskStatus) => void;
  onStart: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const due = formatTaskDueLabel(task);
  const overdue = isTaskOverdue(task);
  const progress =
    column === "in_progress" ? taskProgressPercent(task) : null;

  return (
    <li className="relative">
      <article className="rounded-xl border border-border bg-background px-3 py-2.5 shadow-sm transition hover:border-accent/25 hover:shadow-md">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={onOpen}
            className="min-w-0 flex-1 break-words text-left text-sm font-semibold leading-snug text-foreground [overflow-wrap:anywhere]"
          >
            {task.title}
          </button>
          <div className="flex shrink-0 items-start gap-1">
            {progress != null ? (
              <ProgressRing percent={progress} />
            ) : null}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="rounded-md p-1 text-muted hover:bg-accent-soft/40"
                aria-label="Task actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {menuOpen ? (
                <div className="absolute right-0 top-full z-20 mt-1 w-40 rounded-lg border border-border bg-surface py-1 text-[11px] shadow-lg">
                  <CardMenuItem onClick={() => { onOpen(); setMenuOpen(false); }}>
                    View details
                  </CardMenuItem>
                  {task.status !== "in_progress" && task.status !== "completed" ? (
                    <CardMenuItem
                      onClick={() => {
                        onStart();
                        setMenuOpen(false);
                      }}
                    >
                      Start
                    </CardMenuItem>
                  ) : null}
                  {task.status !== "completed" ? (
                    <CardMenuItem
                      onClick={() => {
                        onStatus(task.id, "completed");
                        setMenuOpen(false);
                      }}
                    >
                      Mark complete
                    </CardMenuItem>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div
          className="my-2 border-t border-dashed border-border/80"
          aria-hidden
        />

        <div className="flex items-center gap-1">
          <MailAvatar
            name={executiveName}
            email={executiveEmail}
            photoUrl={executivePhoto}
            size="xs"
            className="!h-7 !w-7 rounded-full ring-2 ring-surface"
          />
          {task.status === "suggested" ? (
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-accent" title="AI suggested">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          ) : null}
        </div>

        {due ? (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span>{due}</span>
            {overdue ? (
              <span className="font-semibold text-[var(--pou-error)]">
                Overdue
              </span>
            ) : null}
          </p>
        ) : null}

        <p className="mt-2 flex items-center gap-1.5 text-[11px]">
          <PriorityFlag priority={task.priority} />
        </p>
      </article>
    </li>
  );
}

function CardMenuItem({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full px-3 py-1.5 text-left hover:bg-accent-soft/50"
    >
      {children}
    </button>
  );
}

function PriorityFlag({ priority }: { priority: Task["priority"] }) {
  const styles =
    priority === "high"
      ? "text-rose-500"
      : priority === "medium"
        ? "text-sky-600"
        : "text-slate-400";
  const label =
    priority === "high"
      ? "High priority"
      : priority === "medium"
        ? "Normal priority"
        : "Low priority";
  return (
  <>
      <Flag className={cn("h-3.5 w-3.5", styles)} fill="currentColor" />
      <span className={cn("text-muted", styles)}>{label}</span>
    </>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  const r = 10;
  const c = 2 * Math.PI * r;
  const offset = c - (percent / 100) * c;
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      className="shrink-0 text-accent"
      aria-label={`${percent}% complete`}
    >
      <circle
        cx="14"
        cy="14"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.15}
        strokeWidth="2.5"
      />
      <circle
        cx="14"
        cy="14"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 14 14)"
      />
    </svg>
  );
}