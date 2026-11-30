"use client";

import { MailAvatar } from "@/components/mail/mail-avatar";
import { cn } from "@/lib/cn";
import { MeetingBadge } from "@/components/calendar/meeting-badge";
import {
  GRID_HOUR_END,
  GRID_HOUR_START,
  GRID_ROW_PX,
  categoryForEvent,
  categoryStyle,
  dateKey,
  formatTimeRange,
  meetingProvider,
} from "@/lib/calendar-utils";
import type { CalendarEvent } from "@/lib/types/records";

const TOTAL_ROWS = GRID_HOUR_END - GRID_HOUR_START;

export function CalendarTimeGrid({
  days,
  events,
  onEventClick,
}: {
  days: Date[];
  events: CalendarEvent[];
  onEventClick?: (ev: CalendarEvent) => void;
}) {
  const today = dateKey(new Date());

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="sticky top-0 z-20 grid border-b border-border bg-surface/95 backdrop-blur-sm"
        style={{
          gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        <div />
        {days.map((day) => {
          const key = dateKey(day);
          const isToday = key === today;
          return (
            <div
              key={key}
              className={cn(
                "border-l border-border px-2 py-3 text-center",
                isToday && "bg-accent-soft/30",
              )}
            >
              <p className="text-[10px] font-medium uppercase text-muted">
                {new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(day)}
              </p>
              <p
                className={cn(
                  "mx-auto mt-0.5 flex h-8 w-8 items-center justify-center rounded-xl text-sm font-semibold",
                  isToday
                    ? "bg-accent text-white"
                    : "text-foreground",
                )}
              >
                {day.getDate()}
              </p>
            </div>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-auto">
        <div
          className="grid"
          style={{
            gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(5.5rem, 1fr))`,
            minHeight: TOTAL_ROWS * GRID_ROW_PX,
          }}
        >
          <div className="relative border-r border-border bg-[var(--pou-bg)]/50">
            {Array.from({ length: TOTAL_ROWS }, (_, i) => GRID_HOUR_START + i).map(
              (hour) => (
                <div
                  key={hour}
                  className="border-b border-border/60 pr-2 text-right text-[10px] text-muted"
                  style={{ height: GRID_ROW_PX }}
                >
                  <span
                    className={cn(
                      "block leading-none",
                      hour === GRID_HOUR_START ? "pt-1" : "-mt-2",
                    )}
                  >
                    {new Intl.DateTimeFormat("en-US", { hour: "numeric" }).format(
                      new Date(0, 0, 0, hour),
                    )}
                  </span>
                </div>
              ),
            )}
          </div>

          {days.map((day) => {
            const key = dateKey(day);
            const dayEvents = events.filter(
              (e) => e.startAt.slice(0, 10) === key && !e.allDay,
            );
            const isToday = key === today;
            return (
              <div
                key={key}
                className={cn(
                  "relative border-l border-border",
                  isToday && "bg-accent-soft/10",
                )}
                style={{ minHeight: TOTAL_ROWS * GRID_ROW_PX }}
              >
                {Array.from({ length: TOTAL_ROWS }, (_, i) => (
                  <div
                    key={i}
                    className="border-b border-border/50"
                    style={{ height: GRID_ROW_PX }}
                  />
                ))}
                {dayEvents.map((ev) => (
                  <EventBlock
                    key={ev.id}
                    event={ev}
                    onClick={() => onEventClick?.(ev)}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function EventBlock({
  event,
  onClick,
}: {
  event: CalendarEvent;
  onClick: () => void;
}) {
  const start = new Date(event.startAt);
  const end = new Date(event.endAt);
  const startMin = start.getHours() * 60 + start.getMinutes();
  const endMin = end.getHours() * 60 + end.getMinutes();
  const gridStartMin = GRID_HOUR_START * 60;
  const top =
    ((startMin - gridStartMin) / 60) * GRID_ROW_PX;
  const height = Math.max(
    ((endMin - startMin) / 60) * GRID_ROW_PX,
    GRID_ROW_PX * 0.75,
  );
  const cat = categoryForEvent(event);
  const style = categoryStyle(cat);
  const provider = meetingProvider(event);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "absolute left-1 right-1 overflow-hidden rounded-xl border px-2 py-1.5 text-left shadow-sm transition hover:brightness-[0.98]",
        style.block,
      )}
      style={{ top: Math.max(0, top), height, minHeight: 44 }}
    >
      <div className="flex min-w-0 items-start justify-between gap-1">
        <p className="min-w-0 truncate text-[10px] font-medium opacity-80">
          {formatTimeRange(event.startAt, event.endAt, false)}
        </p>
        {provider ? <MeetingBadge provider={provider} /> : null}
      </div>
      <p className="line-clamp-2 text-[11px] font-semibold leading-tight">
        {event.title}
      </p>
      {event.location ? (
        <p className="mt-1 truncate text-[10px] opacity-75">{event.location}</p>
      ) : null}
      {(event.attendees?.length ?? 0) > 0 ? (
        <div className="mt-1 flex -space-x-1.5">
          {event.attendees!.slice(0, 3).map((a) => (
            <MailAvatar
              key={a.email}
              name={a.name ?? a.email}
              email={a.email}
              size="xs"
              className="!h-5 !w-5 rounded-full ring-1 ring-white/80"
            />
          ))}
        </div>
      ) : null}
    </button>
  );
}