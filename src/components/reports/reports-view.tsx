"use client";

import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { cn } from "@/lib/cn";
import {
  buildRecentActivity,
  completedTasks,
  dailySparkline,
  eventsByWeekday,
  filterTasksInPeriod,
  inRange,
  mailCountsInPeriod,
  normalizeSeries,
  openTasks,
  periodBounds,
  pctChange,
  rangeDays,
  taskBoardDistribution,
  taskVolumeByWeekday,
  type ActivityItem,
  type ReportRange,
} from "@/lib/reports-analytics";
import { workspaceMailMessages } from "@/lib/mail-messages-storage";
import {
  BarChart3,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileBarChart,
  ListTodo,
  Mail,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

const RANGE_OPTIONS: { id: ReportRange; label: string }[] = [
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
];

export function ReportsView() {
  const { activeWorkspace } = useWorkspace();
  const {
    tasksForWorkspace,
    contactsForWorkspace,
    eventsForWorkspace,
    hydrated,
  } = useWorkspaceData();
  const [range, setRange] = useState<ReportRange>("30d");
  const [rangeOpen, setRangeOpen] = useState(false);

  const analytics = useMemo(() => {
    if (!hydrated) return null;
    const { start, end, prevStart, prevEnd } = periodBounds(range);
    const active = tasksForWorkspace.filter((t) => t.status !== "cancelled");
    const total = active.length;
    const completed = completedTasks(active).length;
    const openList = openTasks(active);
    const open = openList.length;
    const contacts = contactsForWorkspace.length;

    const createdInPeriod = filterTasksInPeriod(active, start, end).length;
    const createdInPrev = filterTasksInPeriod(active, prevStart, prevEnd).length;
    const completedInPeriod = tasksForWorkspace.filter(
      (t) => t.completedAt && inRange(t.completedAt, start, end),
    ).length;
    const completedInPrev = tasksForWorkspace.filter(
      (t) => t.completedAt && inRange(t.completedAt, prevStart, prevEnd),
    ).length;
    const contactsInPeriod = contactsForWorkspace.filter((c) =>
      inRange(c.createdAt, start, end),
    ).length;
    const contactsInPrev = contactsForWorkspace.filter((c) =>
      inRange(c.createdAt, prevStart, prevEnd),
    ).length;

    const messages = workspaceMailMessages(activeWorkspace.id);
    const mailNow = mailCountsInPeriod(messages, start, end);
    const mailPrev = mailCountsInPeriod(messages, prevStart, prevEnd);

    const sparkDays = Math.min(rangeDays(range), 14);

    return {
      total,
      completed,
      open,
      contacts,
      deltas: {
        total: pctChange(createdInPeriod, createdInPrev),
        completed: pctChange(completedInPeriod, completedInPrev),
        open: pctChange(
          openList.filter((t) => inRange(t.createdAt, start, end)).length,
          openList.filter((t) => inRange(t.createdAt, prevStart, prevEnd)).length,
        ),
        contacts: pctChange(contactsInPeriod, contactsInPrev),
      },
      sparks: {
        total: dailySparkline(tasksForWorkspace, sparkDays),
        completed: dailySparkline(
          tasksForWorkspace
            .filter((t) => t.completedAt)
            .map((t) => ({ createdAt: t.completedAt! })),
          sparkDays,
        ),
        open: dailySparkline(
          tasksForWorkspace.filter(
            (t) => t.status !== "completed" && t.status !== "cancelled",
          ),
          sparkDays,
        ),
        contacts: dailySparkline(contactsForWorkspace, sparkDays),
      },
      performance: taskVolumeByWeekday(tasksForWorkspace, range),
      calendarBars: eventsByWeekday(eventsForWorkspace, range),
      board: taskBoardDistribution(tasksForWorkspace),
      activity: buildRecentActivity({
        messages,
        tasks: tasksForWorkspace,
        events: eventsForWorkspace,
        contacts: contactsForWorkspace,
      }),
      mail: {
        received: mailNow.received,
        sent: mailNow.sent,
        receivedDelta: pctChange(mailNow.received, mailPrev.received),
        sentDelta: pctChange(mailNow.sent, mailPrev.sent),
      },
    };
  }, [
    hydrated,
    range,
    tasksForWorkspace,
    contactsForWorkspace,
    eventsForWorkspace,
    activeWorkspace.id,
  ]);

  const rangeLabel =
    RANGE_OPTIONS.find((o) => o.id === range)?.label ?? "Last 30 days";

  return (
    <div className="-m-4 min-h-full min-w-0 overflow-x-hidden bg-[var(--pou-bg)]/60 p-4 sm:p-6 lg:-m-6">
      <div className="mx-auto flex min-w-0 max-w-6xl flex-col gap-5">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold text-foreground">Reports</h1>
              <p className="mt-0.5 text-sm text-muted">
                Detailed insights into your workspace performance
              </p>
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setRangeOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground shadow-sm hover:border-accent/30"
            >
              <CalendarDays className="h-4 w-4 text-muted" />
              {rangeLabel}
              <ChevronDown className="h-4 w-4 text-muted" />
            </button>
            {rangeOpen ? (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-10"
                  aria-label="Close range menu"
                  onClick={() => setRangeOpen(false)}
                />
                <ul className="absolute right-0 z-20 mt-1 w-44 rounded-xl border border-border bg-surface py-1 text-sm shadow-lg">
                  {RANGE_OPTIONS.map((opt) => (
                    <li key={opt.id}>
                      <button
                        type="button"
                        className={cn(
                          "block w-full px-3 py-2 text-left hover:bg-accent-soft/60",
                          range === opt.id && "font-semibold text-accent-deep",
                        )}
                        onClick={() => {
                          setRange(opt.id);
                          setRangeOpen(false);
                        }}
                      >
                        {opt.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </header>

        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Total Tasks"
            value={analytics?.total ?? "—"}
            delta={analytics?.deltas.total}
            series={analytics?.sparks.total}
            tone="purple"
            icon={<ListTodo className="h-4 w-4" />}
          />
          <KpiCard
            label="Completed Tasks"
            value={analytics?.completed ?? "—"}
            delta={analytics?.deltas.completed}
            series={analytics?.sparks.completed}
            tone="green"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <KpiCard
            label="Open Tasks"
            value={analytics?.open ?? "—"}
            delta={analytics?.deltas.open}
            series={analytics?.sparks.open}
            tone="amber"
            icon={<Clock className="h-4 w-4" />}
          />
          <KpiCard
            label="Contacts"
            value={analytics?.contacts ?? "—"}
            delta={analytics?.deltas.contacts}
            series={analytics?.sparks.contacts}
            tone="blue"
            icon={<Users className="h-4 w-4" />}
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          <ReportCard
            className="lg:col-span-5"
            title="Task Performance"
            action={
              <Link
                href="/tasks"
                className="inline-flex items-center gap-0.5 text-xs font-medium text-accent hover:text-accent-deep"
              >
                View details
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {analytics ? (
              <LineChart data={analytics.performance} />
            ) : (
              <ChartSkeleton />
            )}
          </ReportCard>

          <ReportCard className="lg:col-span-4" title="Task Status">
            {analytics ? (
              <DonutChart
                slices={analytics.board}
                total={tasksForWorkspace.filter((t) => t.status !== "cancelled").length}
              />
            ) : (
              <ChartSkeleton tall />
            )}
          </ReportCard>

          <ReportCard className="lg:col-span-3" title="Recent Activity">
            <ul className="space-y-3">
              {(analytics?.activity ?? []).map((item) => (
                <li key={item.id} className="flex gap-3">
                  <ActivityIcon kind={item.kind} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                    <p className="text-xs text-muted">{item.time}</p>
                  </div>
                </li>
              ))}
              {!analytics ? (
                <li className="text-sm text-muted">Loading…</li>
              ) : analytics.activity.length === 0 ? (
                <li className="text-sm text-muted">No activity yet</li>
              ) : null}
            </ul>
          </ReportCard>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <ReportCard
            title="Calendar Activity"
            action={
              <Link
                href="/calendar"
                className="inline-flex items-center gap-0.5 text-xs font-medium text-accent hover:text-accent-deep"
              >
                View calendar
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {analytics ? (
              <BarChart data={analytics.calendarBars} />
            ) : (
              <ChartSkeleton />
            )}
          </ReportCard>

          <ReportCard title="Integration Metrics">
            <h4 className="mb-4 text-sm font-semibold text-foreground">
              Communication Performance
            </h4>
            <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
              <IntegrationRing
                label="Emails Received"
                value={analytics?.mail.received ?? 0}
                delta={analytics?.mail.receivedDelta ?? 0}
                cap={Math.max(
                  analytics?.mail.received ?? 0,
                  analytics?.mail.sent ?? 0,
                  1,
                )}
              />
              <IntegrationRing
                label="Emails Sent"
                value={analytics?.mail.sent ?? 0}
                delta={analytics?.mail.sentDelta ?? 0}
                cap={Math.max(
                  analytics?.mail.received ?? 0,
                  analytics?.mail.sent ?? 0,
                  1,
                )}
              />
            </div>
            <p className="mt-4 text-[11px] text-muted">
              Counts from synced Gmail in this workspace.
            </p>
          </ReportCard>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  delta,
  series,
  tone,
  icon,
}: {
  label: string;
  value: number | string;
  delta?: number;
  series?: number[];
  tone: "purple" | "green" | "amber" | "blue";
  icon: React.ReactNode;
}) {
  const iconBg = {
    purple: "bg-accent-soft text-accent-deep",
    green: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-sky-50 text-sky-700",
  }[tone];
  const lineColor = {
    purple: "stroke-accent",
    green: "stroke-emerald-500",
    amber: "stroke-amber-500",
    blue: "stroke-sky-500",
  }[tone];

  const deltaText =
    delta !== undefined
      ? `${delta >= 0 ? "+" : ""}${delta}% vs previous period`
      : null;

  return (
    <div className="rounded-2xl border border-border/80 bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl",
            iconBg,
          )}
        >
          {icon}
        </span>
        {series ? (
          <Sparkline values={series} className={lineColor} />
        ) : null}
      </div>
      <p className="mt-4 text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums text-foreground">
        {value}
      </p>
      {deltaText ? (
        <p
          className={cn(
            "mt-1 text-[11px] font-medium",
            (delta ?? 0) < 0 ? "text-[var(--pou-error)]" : "text-emerald-600",
          )}
        >
          {deltaText}
        </p>
      ) : null}
    </div>
  );
}

function ReportCard({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border/80 bg-surface p-5 shadow-sm",
        className,
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Sparkline({
  values,
  className,
}: {
  values: number[];
  className?: string;
}) {
  const norm = normalizeSeries(values);
  const w = 72;
  const h = 28;
  const pts = norm.map((y, i) => {
    const x = (i / Math.max(1, norm.length - 1)) * w;
    const py = h - y * (h - 4) - 2;
    return `${x},${py}`;
  });
  return (
    <svg width={w} height={h} className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        points={pts.join(" ")}
      />
    </svg>
  );
}

function ChartTooltip({
  active,
  points,
  width,
  height,
  noun,
}: {
  active: number | null;
  points: { x: number; y: number; day: string; value: number }[];
  width: number;
  height: number;
  noun: string;
}) {
  const hovered = active == null ? null : points[active];
  if (!hovered) return null;
  const word = hovered.value === 1 ? noun : `${noun}s`;
  return (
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
        left: `${(hovered.x / width) * 100}%`,
        top: `${(hovered.y / height) * 100}%`,
      }}
    >
      {hovered.day} · {hovered.value} {word}
    </div>
  );
}

function LineChart({
  data,
}: {
  data: { label: string; day: string; value: number }[];
}) {
  const [active, setActive] = useState<number | null>(null);
  const w = 360;
  const h = 160;
  const pad = { t: 16, r: 22, b: 28, l: 22 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const points = data.map((d, i) => {
    const x =
      pad.l +
      (i / Math.max(1, data.length - 1)) * (w - pad.l - pad.r);
    const y =
      pad.t + (1 - d.value / max) * (h - pad.t - pad.b);
    return { ...d, x, y };
  });
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `${points[0]?.x ?? 0},${h - pad.b} ${line} ${points[points.length - 1]?.x ?? 0},${h - pad.b}`;
  const hit = data.length > 14 ? 6 : 12;

  return (
    <div
      className="relative w-full min-w-0 max-w-full"
      onMouseLeave={() => setActive(null)}
    >
      <svg viewBox={`0 0 ${w} ${h}`} className="block h-44 w-full min-w-0 max-w-full">
        <defs>
          <linearGradient id="perf-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon fill="url(#perf-fill)" points={area} />
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={line}
        />
        {points.map((p, i) => (
          <g key={`${p.day}-${i}`}>
            <circle
              cx={p.x}
              cy={p.y}
              r={hit}
              fill="transparent"
              className="cursor-pointer"
              tabIndex={0}
              role="button"
              aria-label={`${p.day}, ${p.value} ${p.value === 1 ? "task" : "tasks"}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive((current) => (current === i ? null : current))}
            />
            <circle
              cx={p.x}
              cy={p.y}
              r={active === i ? 4.5 : 3.5}
              fill="var(--surface)"
              stroke="var(--accent)"
              strokeWidth="2"
              pointerEvents="none"
            />
          </g>
        ))}
        {points.map((p, i) =>
          p.label ? (
            <text
              key={`${p.day}-x`}
              x={p.x}
              y={h - 6}
              textAnchor={
                i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"
              }
              className="fill-[var(--muted)] text-[10px]"
            >
              {p.label}
            </text>
          ) : null,
        )}
      </svg>
      <ChartTooltip
        active={active}
        points={points}
        width={w}
        height={h}
        noun="task"
      />
    </div>
  );
}

function BarChart({
  data,
}: {
  data: { label: string; day: string; value: number }[];
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const hovered = active == null ? null : data[active];
  return (
    <div className="relative" onMouseLeave={() => setActive(null)}>
      {hovered ? (
        <div
          role="tooltip"
          className="pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[10px] font-medium text-background shadow-sm"
        >
          {hovered.day} · {hovered.value} {hovered.value === 1 ? "event" : "events"}
        </div>
      ) : null}
      <div className="flex h-40 items-end justify-between gap-1 px-1 pt-6">
        {data.map((d, i) => (
          <button
            key={`${d.day}-${i}`}
            type="button"
            className="flex min-w-0 flex-1 flex-col items-center gap-2"
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive((current) => (current === i ? null : current))}
            aria-label={`${d.day}, ${d.value} ${d.value === 1 ? "event" : "events"}`}
          >
            <span
              className={cn(
                "w-full max-w-8 rounded-t-lg bg-accent/80",
                active === i && "bg-accent",
              )}
              style={{
                height: d.value === 0 ? 0 : `${Math.max(4, (d.value / max) * 104)}px`,
              }}
            />
            <span className="h-3 max-w-full truncate text-[10px] text-muted">
              {d.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function DonutChart({
  slices,
  total,
}: {
  slices: ReturnType<typeof taskBoardDistribution>;
  total: number;
}) {
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const rings = slices
    .filter((s) => s.count > 0)
    .map((s) => {
      const len = (s.count / Math.max(1, total)) * c;
      const seg = { ...s, len, offset };
      offset += len;
      return seg;
    });

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative shrink-0">
        <svg width={140} height={140} viewBox="0 0 140 140">
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="var(--border)"
            strokeWidth="14"
          />
          {rings.map((s) => (
            <circle
              key={s.id}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="14"
              strokeDasharray={`${s.len} ${c - s.len}`}
              strokeDashoffset={-s.offset + c * 0.25}
              strokeLinecap="round"
              transform="rotate(-90 70 70)"
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums text-foreground">
            {total}
          </span>
          <span className="text-[11px] text-muted">Total</span>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {slices.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-muted">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
            <span className="tabular-nums text-foreground">
              {s.count}{" "}
              <span className="text-xs text-muted">({s.pct}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function IntegrationRing({
  label,
  value,
  delta,
  cap,
}: {
  label: string;
  value: number;
  delta: number;
  cap: number;
}) {
  const pct = Math.min(100, Math.round((value / cap) * 100));
  const r = 40;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative">
        <svg width={100} height={100} viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="var(--border)"
            strokeWidth="8"
          />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="8"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xl font-semibold tabular-nums text-foreground">
          {value}
        </span>
      </div>
      <p className="mt-2 text-sm font-medium text-foreground">{label}</p>
      <p
        className={cn(
          "text-xs font-medium",
          delta >= 0 ? "text-emerald-600" : "text-[var(--pou-error)]",
        )}
      >
        {delta >= 0 ? "+" : ""}
        {delta}%
      </p>
    </div>
  );
}

function ActivityIcon({ kind }: { kind: ActivityItem["kind"] }) {
  const styles: Record<
    ActivityItem["kind"],
    { bg: string; icon: React.ReactNode }
  > = {
    mail: {
      bg: "bg-sky-50 text-sky-600",
      icon: <Mail className="h-3.5 w-3.5" />,
    },
    task: {
      bg: "bg-emerald-50 text-emerald-600",
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    },
    event: {
      bg: "bg-violet-50 text-violet-600",
      icon: <Calendar className="h-3.5 w-3.5" />,
    },
    contact: {
      bg: "bg-amber-50 text-amber-700",
      icon: <UserPlus className="h-3.5 w-3.5" />,
    },
    report: {
      bg: "bg-accent-soft text-accent-deep",
      icon: <FileBarChart className="h-3.5 w-3.5" />,
    },
  };
  const s = styles[kind];
  return (
    <span
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
        s.bg,
      )}
    >
      {s.icon}
    </span>
  );
}

function ChartSkeleton({ tall }: { tall?: boolean }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-accent-soft/40",
        tall ? "h-44" : "h-40",
      )}
    />
  );
}