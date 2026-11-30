"use client";

import { MeetingBadge } from "@/components/calendar/meeting-badge";
import { MailAvatar } from "@/components/mail/mail-avatar";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { cn } from "@/lib/cn";
import {
  EVENT_CATEGORIES,
  categoryForEvent,
  dateKey,
  meetingProvider,
  startOfWeek,
} from "@/lib/calendar-utils";
import type { CalendarEvent } from "@/lib/types/records";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import { ChevronLeft, ChevronRight, Plus, Video } from "lucide-react";

export function CalendarSidebar({
  className,
  executiveName,
  executiveRole,
  workspaceId,
  workEmail,
  cursor,
  onCursorChange,
  events,
  onCreate,
  onSelectDay,
  onUpcomingClick,
  mobileBack,
}: {
  className?: string;
  executiveName: string;
  executiveRole?: string;
  workspaceId: string;
  workEmail?: string;
  cursor: Date;
  onCursorChange: (d: Date) => void;
  events: CalendarEvent[];
  onCreate: () => void;
  onSelectDay: (d: Date) => void;
  onUpcomingClick?: (ev: CalendarEvent) => void;
  mobileBack?: () => void;
}) {
  const { workspaces } = useWorkspace();
  const photo = usableProfilePhoto(
    workspaces.find((w) => w.id === workspaceId)?.avatarUrl,
  );
  const now = new Date();
  const upcoming = [...events]
    .filter((e) => new Date(e.endAt) >= now)
    .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  const upcomingProvider = upcoming ? meetingProvider(upcoming) : null;

  const miniMonth = cursor.getMonth();
  const miniYear = cursor.getFullYear();
  const first = new Date(miniYear, miniMonth, 1);
  const gridStart = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return d;
  });

  const counts = EVENT_CATEGORIES.map((cat) => ({
    ...cat,
    count: events.filter((e) => categoryForEvent(e) === cat.id).length,
  }));
  const maxCount = Math.max(1, ...counts.map((c) => c.count));

  return (
    <aside
      className={cn(
        "flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto border-border bg-[var(--pou-bg)]/60 p-4 md:h-full md:w-[340px] md:max-w-[38%] md:flex-none md:shrink-0 md:border-r lg:w-[17.5rem] lg:max-w-none lg:p-5",
        className,
      )}
    >
      {mobileBack ? (
        <button
          type="button"
          className="text-left text-sm font-medium text-accent"
          onClick={mobileBack}
        >
          ← Back to calendar
        </button>
      ) : null}
      <div className="flex items-center gap-3">
        <MailAvatar
          name={executiveName}
          email={workEmail}
          photoUrl={photo}
          size="sm"
          className="!h-11 !w-11 rounded-full"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            {executiveName}
          </p>
          <p className="truncate text-xs text-muted">
            {executiveRole ?? "Executive workspace"}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-sm hover:border-accent/30"
          aria-label="New event"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {upcoming ? (
        <button
          type="button"
          onClick={() => onUpcomingClick?.(upcoming)}
          className="w-full rounded-2xl border border-border bg-surface p-3 text-left shadow-sm transition hover:border-accent/35 hover:bg-accent-soft/20"
        >
          <div className="flex gap-2">
            {upcomingProvider ? (
              <MeetingBadge
                provider={upcomingProvider}
                className="h-9 w-9 rounded-xl"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                <Video className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">
                {upcoming.title}
              </p>
              <p className="text-[11px] text-muted">
                {formatUpcoming(upcoming)}
              </p>
            </div>
          </div>
        </button>
      ) : null}

      <div className="rounded-2xl border border-border bg-surface p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold text-foreground">
            {new Intl.DateTimeFormat("en-US", {
              month: "long",
              year: "numeric",
            }).format(cursor)}
          </p>
          <div className="flex gap-0.5">
            <MiniNavBtn
              onClick={() => {
                const d = new Date(cursor);
                d.setMonth(d.getMonth() - 1);
                onCursorChange(d);
              }}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </MiniNavBtn>
            <MiniNavBtn
              onClick={() => {
                const d = new Date(cursor);
                d.setMonth(d.getMonth() + 1);
                onCursorChange(d);
              }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </MiniNavBtn>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center text-[10px]">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span
              key={`${d}-${i}`}
              className={cn(
                "font-medium",
                i >= 5 ? "text-rose-500" : "text-muted",
              )}
            >
              {d}
            </span>
          ))}
          {cells.map((day) => {
            const key = dateKey(day);
            const inMonth = day.getMonth() === miniMonth;
            const isToday = dateKey(now) === key;
            const selected = dateKey(cursor) === key;
            const hasEv = events.some((e) => e.startAt.slice(0, 10) === key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  onSelectDay(day);
                  onCursorChange(day);
                }}
                className={cn(
                  "mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[11px]",
                  !inMonth && "opacity-35",
                  isToday && "bg-accent font-semibold text-white",
                  selected && !isToday && "ring-2 ring-accent/40",
                  hasEv && !isToday && "font-semibold text-accent-deep",
                )}
              >
                {day.getDate()}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-3 shadow-sm">
        <p className="mb-2 text-xs font-semibold text-foreground">Time breakdown</p>
        <ul className="space-y-2">
          {counts.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-[11px]">
              <span className={cn("h-2 w-2 shrink-0 rounded-full", c.bar)} />
              <span className="min-w-[4.5rem] text-muted">{c.label}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-background">
                <div
                  className={cn("h-full rounded-full", c.bar)}
                  style={{ width: `${(c.count / maxCount) * 100}%` }}
                />
              </div>
              <span className="w-4 text-right text-muted">{c.count}</span>
            </li>
          ))}
        </ul>
      </div>

    </aside>
  );
}

function formatUpcoming(ev: CalendarEvent) {
  const start = new Date(ev.startAt);
  const today = dateKey(new Date());
  const key = ev.startAt.slice(0, 10);
  const dayLabel =
    key === today
      ? "Today"
      : new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(
          start,
        );
  const time = ev.allDay
    ? "All day"
    : new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }).format(start);
  return `${dayLabel}, ${time}`;
}

function MiniNavBtn({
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
      className="flex h-6 w-6 items-center justify-center rounded-md text-muted hover:bg-accent-soft/50"
    >
      {children}
    </button>
  );
}
