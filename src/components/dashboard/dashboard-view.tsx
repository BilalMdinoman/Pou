"use client";

import { PouAvatar } from "@/components/agent/pou-avatar";
import { MailAvatar } from "@/components/mail/mail-avatar";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { cn } from "@/lib/cn";
import {
  priorityTasks,
  sparklineFromCounts,
  weekOverWeekCreated,
  weekOverWeekTaskDelta,
  workspaceActivityByWeekday,
} from "@/lib/dashboard-analytics";
import { formatMailRelativeTime } from "@/lib/mail-format";
import {
  enrichThreadHeads,
  MAIL_STORAGE_EVENT,
  mailMessagesForWorkspace,
  workspaceMailMessages,
} from "@/lib/mail-messages-storage";
import { dailySparkline } from "@/lib/reports-analytics";
import type { CalendarEvent, Task } from "@/lib/types/records";
import {
  Calendar,
  CalendarDays,
  ChevronRight,
  Circle,
  Clock,
  ListTodo,
  Mail,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

function greetingFor(date: Date) {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatHeaderDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatScheduleDay(date: Date) {
  return {
    weekday: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(
      date,
    ),
    rest: new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "short",
    }).format(date),
  };
}

function formatEventWindow(ev: CalendarEvent) {
  if (ev.allDay) return "All day";
  const fmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${fmt.format(new Date(ev.startAt))} - ${fmt.format(new Date(ev.endAt))}`;
}

export function DashboardView() {
  const { activeWorkspace } = useWorkspace();
  const {
    taskStats,
    tasksForWorkspace,
    eventsForWorkspace,
    contactsForWorkspace,
    hydrated,
  } = useWorkspaceData();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
  }, []);

  const firstName = activeWorkspace.displayName.split(" ")[0];

  const todayKey = now?.toISOString().slice(0, 10) ?? "";
  const todayEvents = useMemo(
    () =>
      todayKey
        ? eventsForWorkspace
            .filter((e) => e.startAt.startsWith(todayKey))
            .sort((a, b) => a.startAt.localeCompare(b.startAt))
        : [],
    [eventsForWorkspace, todayKey],
  );

  const [mailTick, setMailTick] = useState(0);
  useEffect(() => {
    const onMail = () => setMailTick((n) => n + 1);
    window.addEventListener(MAIL_STORAGE_EVENT, onMail);
    return () => window.removeEventListener(MAIL_STORAGE_EVENT, onMail);
  }, []);

  const mail = useMemo(() => {
    if (!hydrated) return null;
    const all = workspaceMailMessages(activeWorkspace.id);
    const inbox = mailMessagesForWorkspace(activeWorkspace.id, "inbox");
    const inboxHeads = enrichThreadHeads(inbox, all);
    const heads = [...inboxHeads]
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
      .slice(0, 6);
    const unread = inboxHeads.filter((m) => m.unread).length;
    return { heads, unread, all };
  }, [hydrated, activeWorkspace.id, mailTick]);

  const openTasks = useMemo(
    () =>
      tasksForWorkspace.filter(
        (t) => t.status !== "completed" && t.status !== "cancelled",
      ),
    [tasksForWorkspace],
  );

  const dash = useMemo(() => {
    if (!hydrated || !now) return null;
    const taskWoW = weekOverWeekTaskDelta(tasksForWorkspace, now);
    const contactWoW = weekOverWeekCreated(contactsForWorkspace, now);
    const taskSpark = dailySparkline(
      tasksForWorkspace.filter((t) => t.status !== "cancelled"),
      8,
      now,
    );
    const eventSpark = dailySparkline(eventsForWorkspace, 8, now);
    const mailSpark = dailySparkline(
      (mail?.all.filter((m) => m.folder === "inbox") ?? []).map((m) => ({
        createdAt: m.receivedAt,
      })),
      8,
      now,
    );
    const contactSpark = dailySparkline(contactsForWorkspace, 8, now);
    const activity = workspaceActivityByWeekday(
      tasksForWorkspace,
      eventsForWorkspace,
      mail?.all ?? [],
      contactsForWorkspace,
      now,
    );
    return {
      taskWoW,
      contactWoW,
      sparks: { taskSpark, eventSpark, mailSpark, contactSpark },
      activity,
      priorities: priorityTasks(tasksForWorkspace, 3),
    };
  }, [
    hydrated,
    now,
    tasksForWorkspace,
    eventsForWorkspace,
    contactsForWorkspace,
    mail,
  ]);

  const briefingText = useMemo(() => {
    if (!hydrated) return "Loading your workspace…";
    const bits: string[] = [];
    if (openTasks.length > 0) {
      bits.push(
        `${openTasks.length} open task${openTasks.length === 1 ? "" : "s"}`,
      );
    }
    if (taskStats.dueToday > 0) {
      bits.push(
        `${taskStats.dueToday} due today`,
      );
    }
    if (taskStats.overdue > 0) {
      bits.push(`${taskStats.overdue} overdue`);
    }
    if (todayEvents.length > 0) {
      bits.push(
        `${todayEvents.length} event${todayEvents.length === 1 ? "" : "s"} today`,
      );
    }
    if ((mail?.unread ?? 0) > 0) {
      bits.push(
        `${mail?.unread} unread thread${mail?.unread === 1 ? "" : "s"}`,
      );
    }
    if (bits.length === 0) {
      return "No open tasks, events, or unread mail right now.";
    }
    return `${bits.join(" · ")}.`;
  }, [
    hydrated,
    openTasks.length,
    taskStats.dueToday,
    taskStats.overdue,
    todayEvents.length,
    mail?.unread,
  ]);

  return (
    <div className="-m-4 min-h-full min-w-0 overflow-x-hidden bg-[var(--pou-bg)]/70 p-4 sm:p-5 lg:-m-6 lg:p-6">
      <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-5">
        <header className="flex flex-col gap-4 pb-1 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">
              {now ? greetingFor(now) : "Hello"}, {firstName}.
            </h1>
            <p className="mt-1 text-sm text-muted">
              Here&apos;s your workspace overview for today.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 self-end rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground shadow-sm sm:self-start">
            <CalendarDays className="h-4 w-4 text-muted" />
            {now ? formatHeaderDate(now) : "—"}
          </span>
        </header>

        <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Tasks"
            value={hydrated ? openTasks.length : "—"}
            delta={dash?.taskWoW}
            deltaSuffix="from last week"
            tone="purple"
            icon={<ListTodo className="h-4 w-4" />}
            spark={dash?.sparks.taskSpark}
          />
          <StatCard
            label="Events"
            value={hydrated ? eventsForWorkspace.length : "—"}
            delta={hydrated ? todayEvents.length : undefined}
            deltaSuffix="upcoming today"
            tone="blue"
            icon={<Calendar className="h-4 w-4" />}
            spark={dash?.sparks.eventSpark}
          />
          <StatCard
            label="Unread mail"
            value={hydrated && mail ? mail.unread : "—"}
            hintLine="Requires attention"
            tone="red"
            icon={<Mail className="h-4 w-4" />}
            spark={dash?.sparks.mailSpark}
          />
          <StatCard
            label="Contacts"
            value={hydrated ? contactsForWorkspace.length : "—"}
            delta={dash?.contactWoW}
            deltaSuffix="from last week"
            tone="violet"
            icon={<Users className="h-4 w-4" />}
            spark={dash?.sparks.contactSpark}
          />
        </div>

        <div className="grid w-full min-w-0 max-w-full gap-2.5 sm:gap-4 lg:grid-cols-12">
          <div className="flex w-full min-w-0 max-w-full flex-col gap-2.5 sm:gap-4 lg:col-span-4">
            <DashCard
              title="Today's Schedule"
              action={
                <Link
                  href="/calendar"
                  className="text-xs font-medium text-accent hover:text-accent-deep"
                >
                  View calendar →
                </Link>
              }
              className="overflow-hidden"
            >
              <div className="relative flex gap-4">
                <div className="min-w-0 flex-1">
                  {now ? (
                    <ScheduleDateHeader date={now} />
                  ) : null}
                  <ul className="mt-4 space-y-3">
                    {todayEvents.length === 0 ? (
                      <li className="text-sm text-muted">
                        No events today — add one in Calendar.
                      </li>
                    ) : (
                      todayEvents.map((ev, i) => (
                        <li key={ev.id} className="flex gap-2.5 text-sm">
                          <span
                            className={cn(
                              "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                              i === 0 ? "bg-accent" : "bg-accent-soft",
                            )}
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-foreground">
                              {ev.title}
                            </p>
                            <p className="text-xs text-muted">
                              {formatEventWindow(ev)}
                            </p>
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
                <ScheduleIllustration className="hidden shrink-0 sm:block" />
              </div>
            </DashCard>

            <DashCard title="Priority Tasks" className="w-full min-w-0 max-w-full">
              <ul className="w-full min-w-0 space-y-4">
                {(dash?.priorities ?? []).map((task) => (
                  <PriorityTaskRow key={task.id} task={task} />
                ))}
                {!dash?.priorities.length ? (
                  <li className="text-sm text-muted">No open tasks.</li>
                ) : null}
              </ul>
              <Link
                href="/tasks"
                className="mt-4 inline-flex text-xs font-medium text-accent"
              >
                View all tasks
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </DashCard>
          </div>

          <DashCard
            title="Recent Messages"
            className="w-full min-w-0 max-w-full lg:col-span-5"
            action={
              <Link
                href="/mail"
                className="text-xs font-medium text-accent hover:text-accent-deep"
              >
                Open mail →
              </Link>
            }
          >
            <ul className="w-full min-w-0 divide-y divide-border">
              {(mail?.heads ?? []).map((m) => (
                <li key={m.id} className="min-w-0">
                  <Link
                    href={`/mail?thread=${m.threadId}&msg=${m.id}`}
                    className="flex w-full min-w-0 max-w-full items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-accent-soft/30 sm:-mx-2"
                  >
                    <MailAvatar
                      name={m.fromName}
                      email={m.fromEmail}
                      senderPhotoUrl={m.fromPhotoUrl}
                      size="sm"
                      variant="list"
                      className="shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                          {m.fromName}
                        </p>
                        {m.unread ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" />
                        ) : null}
                        <span className="shrink-0 text-[11px] text-muted">
                          {formatMailRelativeTime(m.receivedAt)}
                        </span>
                      </div>
                      <p className="truncate text-xs text-muted">{m.subject}</p>
                    </div>
                  </Link>
                </li>
              ))}
              {!mail?.heads.length ? (
                <li className="py-6 text-center text-sm text-muted">
                  No messages yet.
                </li>
              ) : null}
            </ul>
          </DashCard>

          <div className="flex w-full min-w-0 max-w-full flex-col gap-2.5 sm:gap-4 lg:col-span-3">
            <DashCard
              title="Workspace Activity"
              className="w-full min-w-0 max-w-full"
              action={
                <Link
                  href="/reports"
                  className="text-xs font-medium text-accent hover:text-accent-deep"
                >
                  View reports →
                </Link>
              }
            >
              <div className="block w-full min-w-0 max-w-full rounded-xl sm:-m-1 sm:p-1">
                {dash ? (
                  <ActivityChart data={dash.activity} />
                ) : (
                  <div className="h-36 animate-pulse rounded-xl bg-accent-soft/40" />
                )}
                <p className="mt-2 text-center text-[11px] text-muted">
                  Last 7 days
                </p>
              </div>
            </DashCard>

            <DashCard title="Quick Actions" className="w-full min-w-0 max-w-full">
              <div className="grid w-full min-w-0 max-w-full grid-cols-2 gap-2.5 sm:gap-2">
                <QuickAction
                  href="/mail?compose=1"
                  label="Compose Mail"
                  icon={<Mail className="h-5 w-5" />}
                />
                <QuickAction
                  href="/calendar?new=1"
                  label="Create Event"
                  icon={<Calendar className="h-5 w-5" />}
                />
                <QuickAction
                  href="/tasks"
                  label="Add Task"
                  icon={<ListTodo className="h-5 w-5" />}
                />
                <QuickAction
                  href="/contacts?add=1"
                  label="Add Contact"
                  icon={<UserPlus className="h-5 w-5" />}
                />
              </div>
            </DashCard>
          </div>
        </div>

        <section className="rounded-2xl border border-border/80 bg-surface p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
            <PouAvatar size="md" className="shrink-0" />
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-foreground">
                Pöü briefing
              </h3>
              <p className="mt-2 rounded-lg bg-accent-soft px-4 py-3 text-sm leading-relaxed text-foreground">
                {briefingText}
              </p>
              <Link
                href="/agent?briefing=1"
                className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:text-accent-deep"
              >
                Ask Pöü for more
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function ScheduleDateHeader({ date }: { date: Date }) {
  const { weekday, rest } = formatScheduleDay(date);
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-3xl font-bold text-accent">{weekday}</span>
      <span className="text-lg font-semibold text-foreground">{rest}</span>
    </div>
  );
}

function StatCard({
  label,
  value,
  delta,
  deltaSuffix,
  hintLine,
  tone,
  valueNeutral,
  icon,
  spark,
}: {
  label: string;
  value: number | string;
  delta?: number;
  deltaSuffix?: string;
  hintLine?: string;
  tone: "purple" | "blue" | "green" | "violet" | "rose" | "red";
  valueNeutral?: boolean;
  icon: ReactNode;
  spark?: number[];
}) {
  const iconBg = {
    purple: "bg-accent-soft text-accent-deep",
    blue: "bg-sky-50 text-sky-600",
    green: "bg-emerald-50 text-emerald-600",
    violet: "bg-violet-50 text-violet-600",
    rose: "bg-rose-50 text-rose-600",
    red: "bg-red-50 text-red-600",
  }[tone];
  const valueColor = {
    purple: "text-accent",
    blue: "text-sky-600",
    green: "text-emerald-600",
    violet: "text-violet-600",
    rose: "text-rose-600",
    red: "text-red-600",
  }[tone];
  const accentColor = {
    purple: "text-accent",
    blue: "text-sky-600",
    green: "text-emerald-600",
    violet: "text-violet-600",
    rose: "text-rose-600",
    red: "text-red-600",
  }[tone];

  return (
    <div className="rounded-2xl border border-border/80 bg-surface px-4 py-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl",
            iconBg,
          )}
        >
          {icon}
        </span>
        {spark ? <MiniSparkline values={spark} tone={tone} /> : null}
      </div>
      <p
        className={cn(
          "mt-3 text-3xl font-semibold tabular-nums",
          valueNeutral ? "text-foreground" : valueColor,
        )}
      >
        {value}
      </p>
      <p className="text-sm font-medium text-foreground">{label}</p>
      {delta !== undefined && deltaSuffix ? (
        <p className="mt-0.5 text-xs">
          <span className={cn("font-semibold", accentColor)}>
            {delta >= 0 ? "+" : ""}
            {delta}
          </span>{" "}
          <span className="text-muted">{deltaSuffix}</span>
        </p>
      ) : hintLine ? (
        <p className={cn("mt-0.5 text-xs font-semibold", accentColor)}>
          {hintLine}
        </p>
      ) : null}
    </div>
  );
}

function DashCard({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "w-full min-w-0 max-w-full rounded-2xl border border-border/80 bg-surface p-3.5 shadow-sm sm:p-5",
        className,
      )}
    >
      <div className="mb-3 flex min-w-0 items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-sm font-semibold text-foreground">{title}</h2>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

function MiniSparkline({
  values,
  tone,
}: {
  values: number[];
  tone: "purple" | "blue" | "green" | "violet" | "rose" | "red";
}) {
  const norm = sparklineFromCounts(values);
  const w = 72;
  const h = 32;
  const pts = norm.map((y, i) => {
    const x = (i / Math.max(1, norm.length - 1)) * w;
    const py = h - y * (h - 6) - 3;
    return { x, y: py };
  });
  const line = pts.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `0,${h} ${line} ${w},${h}`;
  const stroke = {
    purple: "var(--accent)",
    blue: "#0284c7",
    green: "#059669",
    violet: "#7c3aed",
    rose: "#e11d48",
    red: "#dc2626",
  }[tone];
  const fillTop = {
    purple: "var(--accent)",
    blue: "#0ea5e9",
    green: "#10b981",
    violet: "#8b5cf6",
    rose: "#f43f5e",
    red: "#ef4444",
  }[tone];
  const gradId = `dash-spark-${tone}`;

  return (
    <svg width={w} height={h} className="shrink-0 overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillTop} stopOpacity="0.35" />
          <stop offset="100%" stopColor={fillTop} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={line}
      />
    </svg>
  );
}

function PriorityTaskRow({ task }: { task: Task }) {
  const priorityLabel =
    task.priority === "high"
      ? "High priority"
      : task.priority === "medium"
        ? "Normal priority"
        : "Low priority";
  const priorityClass =
    task.priority === "high"
      ? "text-rose-500"
      : task.priority === "medium"
        ? "text-muted"
        : "text-sky-500";

  return (
    <li className="flex min-w-0 gap-3">
      <Link href="/tasks" className="mt-0.5 text-muted hover:text-accent">
        <Circle className="h-4 w-4" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          href="/tasks"
          className="block break-words text-sm font-medium text-foreground hover:text-accent-deep [overflow-wrap:anywhere]"
        >
          {task.title}
        </Link>
        <p className={cn("mt-0.5 text-xs font-medium", priorityClass)}>
          {priorityLabel}
        </p>
        {task.status === "in_progress" ? (
          <span className="mt-1 inline-flex rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
            In progress
          </span>
        ) : null}
      </div>
    </li>
  );
}

function ActivityChart({
  data,
}: {
  data: { label: string; day: string; value: number }[];
}) {
  const [active, setActive] = useState<number | null>(null);
  const w = 260;
  const h = 120;
  const pad = { t: 8, r: 22, b: 24, l: 22 };
  const maxY = Math.max(1, ...data.map((d) => d.value));
  const points = data.map((d, i) => {
    const x =
      pad.l + (i / Math.max(1, data.length - 1)) * (w - pad.l - pad.r);
    const y =
      pad.t + (1 - d.value / maxY) * (h - pad.t - pad.b);
    return { ...d, x, y };
  });
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const hovered = active == null ? null : points[active];

  return (
    <div
      className="relative w-full min-w-0 max-w-full"
      onMouseLeave={() => setActive(null)}
    >
      <svg viewBox={`0 0 ${w} ${h}`} className="block h-auto w-full min-w-0 max-w-full">
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinecap="round"
          points={line}
        />
        {points.map((p, i) => {
          const countLabel = `${p.value} ${p.value === 1 ? "activity" : "activities"}`;
          return (
            <g key={`${p.label}-${i}`}>
              <circle
                cx={p.x}
                cy={p.y}
                r={12}
                fill="transparent"
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`${p.day}, ${countLabel}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() =>
                  setActive((current) => (current === i ? null : current))
                }
              />
              <circle
                cx={p.x}
                cy={p.y}
                r={active === i ? 4 : 3}
                fill="var(--surface)"
                stroke="var(--accent)"
                strokeWidth="2"
                pointerEvents="none"
              />
            </g>
          );
        })}
        {points.map((p, i) => (
          <text
            key={`${p.label}-lbl-${i}`}
            x={p.x}
            y={h - 6}
            textAnchor={
              i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"
            }
            className="fill-[var(--muted)] text-[9px]"
          >
            {p.label}
          </text>
        ))}
      </svg>
      {hovered ? (
        <div
          role="tooltip"
          className={cn(
            "pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[10px] font-medium text-background shadow-sm",
            active === 0
              ? "translate-x-0"
              : active === points.length - 1
                ? "-translate-x-full"
                : "-translate-x-1/2",
            hovered.y < 36 ? "translate-y-2" : "-translate-y-[calc(100%+8px)]",
          )}
          style={{
            left: `${(hovered.x / w) * 100}%`,
            top: `${(hovered.y / h) * 100}%`,
          }}
        >
          {hovered.day} · {hovered.value}{" "}
          {hovered.value === 1 ? "activity" : "activities"}
        </div>
      ) : null}
    </div>
  );
}

function QuickAction({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex w-full min-w-0 max-w-full flex-col items-center gap-2 rounded-xl border border-border bg-background px-1.5 py-3 text-center transition hover:border-accent/30 hover:bg-accent-soft/40 sm:px-2"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-deep">
        {icon}
      </span>
      <span className="max-w-full break-words text-[11px] font-medium leading-tight text-foreground">
        {label}
      </span>
    </Link>
  );
}

function ScheduleIllustration({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative h-28 w-24 rounded-xl bg-gradient-to-b from-accent-soft/80 to-accent/10 p-2",
        className,
      )}
      aria-hidden
    >
      <div className="rounded-lg bg-surface p-2 shadow-sm">
        <Calendar className="mx-auto h-8 w-8 text-accent/70" />
        <div className="mt-1 grid grid-cols-3 gap-0.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 rounded-sm",
                i === 2 ? "bg-accent" : "bg-accent-soft",
              )}
            />
          ))}
        </div>
      </div>
      <Clock className="absolute -bottom-1 -right-1 h-8 w-8 text-accent-deep/80 drop-shadow" />
    </div>
  );
}