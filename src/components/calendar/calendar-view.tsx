"use client";

import { MeetingBadge } from "@/components/calendar/meeting-badge";
import { CalendarSidebar } from "@/components/calendar/calendar-sidebar";
import { CalendarTimeGrid } from "@/components/calendar/calendar-time-grid";
import { CalendarEventDialog } from "@/components/calendar/calendar-event-dialog";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  categoryForEvent,
  categoryStyle,
  dateKey,
  meetingProvider,
  startOfWeek,
} from "@/lib/calendar-utils";
import type { CalendarEvent } from "@/lib/types/records";
import { useMinWidthMd } from "@/lib/use-media-query";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type MobilePanel = "schedule" | "overview";

type ViewMode = "month" | "week" | "day";

export function CalendarView() {
  const { activeWorkspace } = useWorkspace();
  const { eventsForWorkspace, syncGoogleCalendar } = useWorkspaceData();
  const searchParams = useSearchParams();
  const [view, setView] = useState<ViewMode>("week");
  const [cursor, setCursor] = useState(() => new Date());
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>("schedule");
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null);
  const isDesktopSplit = useMinWidthMd();

  useEffect(() => {
    let cancelled = false;
    void syncGoogleCalendar().then((result) => {
      if (cancelled) return;
      if (result.reconnect) {
        setCalendarNotice(
          "Reconnect Google once and allow Calendar. Then open this page again.",
        );
        return;
      }
      if (result.error) {
        setCalendarNotice(result.error);
        return;
      }
      if (result.count === 0) {
        setCalendarNotice("Google Calendar returned no events for this account.");
        return;
      }
      setCalendarNotice(null);
      if (result.nextStart) setCursor(new Date(result.nextStart));
    });
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace.id, syncGoogleCalendar]);

  useEffect(() => {
    if (searchParams.get("new") === "1") setCreateOpen(true);
    const date = searchParams.get("date");
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setCursor(new Date(`${date}T12:00:00`));
      setView("day");
    }
  }, [searchParams]);

  useEffect(() => {
    if (isDesktopSplit) setMobilePanel("schedule");
  }, [isDesktopSplit]);

  const showOverview = isDesktopSplit || mobilePanel === "overview";
  const showSchedule = isDesktopSplit || mobilePanel === "schedule";

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor);
    return Array.from({ length: view === "day" ? 1 : 7 }, (_, i) => {
      const d = new Date(start);
      if (view === "day") return new Date(cursor);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor, view]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of eventsForWorkspace) {
      const key = ev.startAt.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [eventsForWorkspace]);

  const monthCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const start = startOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const headerLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(cursor);

  function shiftCursor(dir: -1 | 1) {
    const d = new Date(cursor);
    if (view === "month") d.setMonth(d.getMonth() + dir);
    else if (view === "week") d.setDate(d.getDate() + dir * 7);
    else d.setDate(d.getDate() + dir);
    setCursor(d);
  }

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] min-h-[480px] flex-col overflow-hidden lg:-m-6">
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:flex-row">
        <CalendarSidebar
          className={cn(!showOverview && "hidden md:flex")}
          executiveName={activeWorkspace.displayName}
          executiveRole="Executive workspace"
          workspaceId={activeWorkspace.id}
          workEmail={activeWorkspace.workEmail}
          cursor={cursor}
          onCursorChange={setCursor}
          events={eventsForWorkspace}
          onCreate={() => setCreateOpen(true)}
          onSelectDay={(d) => {
            setCursor(d);
            setView("day");
            setMobilePanel("schedule");
          }}
          onUpcomingClick={(ev) => setSelectedEvent(ev)}
          mobileBack={
            !isDesktopSplit
              ? () => setMobilePanel("schedule")
              : undefined
          }
        />

        <main
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col bg-surface",
            !showSchedule && "hidden md:flex",
          )}
        >
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                className="shrink-0 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-accent md:hidden"
                onClick={() => setMobilePanel("overview")}
              >
                Overview
              </button>
              <h1 className="min-w-0 truncate text-xl font-semibold text-foreground sm:text-2xl">
                {headerLabel}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                className="h-9 w-9 rounded-full p-0 md:hidden"
                onClick={() => setCreateOpen(true)}
                aria-label="New event"
              >
                <Plus className="h-4 w-4" />
              </Button>
              <ViewToggle view={view} onView={setView} />
              <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-9 w-9 rounded-full p-0"
                onClick={() => shiftCursor(-1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full"
                onClick={() => setCursor(new Date())}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-9 w-9 rounded-full p-0"
                onClick={() => shiftCursor(1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </header>
          {calendarNotice ? (
            <p className="border-b border-border px-4 py-2 text-xs text-muted sm:px-6">
              {calendarNotice}
            </p>
          ) : null}

          <div className="relative min-h-0 flex-1">
            {view === "month" ? (
              <MonthGrid
                cursor={cursor}
                cells={monthCells}
                eventsByDay={eventsByDay}
                onPickDay={(d) => {
                  setCursor(d);
                  setView("day");
                }}
                onEventClick={setSelectedEvent}
              />
            ) : (
              <CalendarTimeGrid
                days={weekDays}
                events={eventsForWorkspace}
                onEventClick={setSelectedEvent}
              />
            )}
          </div>
        </main>
      </div>

      <CalendarEventDialog
        open={createOpen || Boolean(selectedEvent)}
        event={selectedEvent}
        onClose={() => {
          setCreateOpen(false);
          setSelectedEvent(null);
        }}
        defaultDate={dateKey(cursor)}
      />
    </div>
  );
}

function ViewToggle({
  view,
  onView,
}: {
  view: ViewMode;
  onView: (v: ViewMode) => void;
}) {
  return (
    <div className="flex rounded-full border border-border bg-background p-0.5 text-xs font-medium">
      {(["month", "week", "day"] as const).map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => onView(mode)}
          className={cn(
            "rounded-full px-3 py-1.5 capitalize transition-colors",
            view === mode
              ? "bg-accent text-white shadow-sm"
              : "text-muted hover:text-foreground",
          )}
        >
          {mode}
        </button>
      ))}
    </div>
  );
}

function MonthGrid({
  cursor,
  cells,
  eventsByDay,
  onPickDay,
  onEventClick,
}: {
  cursor: Date;
  cells: Date[];
  eventsByDay: Map<string, CalendarEvent[]>;
  onPickDay: (d: Date) => void;
  onEventClick: (ev: CalendarEvent) => void;
}) {
  const month = cursor.getMonth();
  const today = dateKey(new Date());

  return (
    <div className="h-full overflow-auto p-4 sm:p-6">
      <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-medium text-muted">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-2">
        {cells.map((day) => {
          const key = dateKey(day);
          const inMonth = day.getMonth() === month;
          const events = eventsByDay.get(key) ?? [];
          const isToday = key === today;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onPickDay(day)}
              className={cn(
                "min-h-24 rounded-2xl border border-border p-2 text-left transition hover:border-accent/30",
                !inMonth && "opacity-40",
                isToday && "ring-2 ring-accent/35",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-7 w-7 items-center justify-center rounded-lg text-sm font-semibold",
                  isToday && "bg-accent text-white",
                )}
              >
                {day.getDate()}
              </span>
              <ul className="mt-1 space-y-0.5">
                {events.slice(0, 3).map((ev) => {
                  const cat = categoryForEvent(ev);
                  const s = categoryStyle(cat);
                  const provider = meetingProvider(ev);
                  return (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEventClick(ev);
                        }}
                        className={cn(
                          "flex w-full min-w-0 items-center gap-1 rounded-md px-1 py-0.5 text-left text-[10px] font-medium hover:opacity-90",
                          s.chip,
                        )}
                      >
                        {provider ? (
                          <MeetingBadge provider={provider} className="h-3 w-3" />
                        ) : null}
                        <span className="min-w-0 flex-1 truncate">{ev.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </button>
          );
        })}
      </div>
    </div>
  );
}
