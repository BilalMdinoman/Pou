"use client";

import { MailAvatar } from "@/components/mail/mail-avatar";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { CalendarEventAttendees } from "@/components/calendar/calendar-event-attendees";
import { cn } from "@/lib/cn";
import {
  EVENT_CATEGORIES,
  RECURRENCE_OPTIONS,
  REMINDER_OPTIONS,
  categoryForEvent,
  categoryStyle,
  eventCategoryDisplay,
  formatEventDateLong,
  formatRecurrence,
  formatReminder,
  formatTimeRange,
  type EventCategory,
} from "@/lib/calendar-utils";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import type {
  CalendarEvent,
  Contact,
  EventAttendee,
  EventRecurrence,
} from "@/lib/types/records";
import {
  Bell,
  CalendarDays,
  Clock,
  Link2,
  MapPin,
  Paperclip,
  Pencil,
  Repeat,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

type Mode = "create" | "view" | "edit";

export function CalendarEventDialog({
  open,
  onClose,
  defaultDate,
  event,
}: {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
  event?: CalendarEvent | null;
}) {
  const { activeWorkspace } = useWorkspace();
  const { addEvent, updateEvent, deleteEvent, contactsForWorkspace } =
    useWorkspaceData();
  const [mode, setMode] = useState<Mode>("create");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<EventCategory>("meeting");
  const [customCategory, setCustomCategory] = useState("");
  const [recurrence, setRecurrence] = useState<EventRecurrence>("none");
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(null);
  const [attendees, setAttendees] = useState<EventAttendee[]>([]);
  const [allDay, setAllDay] = useState(false);

  const photo = usableProfilePhoto(activeWorkspace.avatarUrl);

  useEffect(() => {
    if (!open) {
      setConfirmDelete(false);
      setError(null);
      return;
    }
    if (event) {
      setMode("view");
      setTitle(event.title);
      setDescription(event.description ?? "");
      setLocation(event.location ?? "");
      setCategory(categoryForEvent(event));
      setCustomCategory(event.customCategory ?? "");
      setRecurrence(event.recurrence ?? "none");
      setReminderMinutes(event.reminderMinutes ?? null);
      setAttendees(event.attendees ?? []);
      setAllDay(event.allDay);
      const start = new Date(event.startAt);
      setDate(event.startAt.slice(0, 10));
      setStartTime(
        `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`,
      );
      const end = new Date(event.endAt);
      setEndTime(
        `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`,
      );
    } else {
      setMode("create");
      setTitle("");
      setDescription("");
      setLocation("");
      setCategory("meeting");
      setCustomCategory("");
      setRecurrence("none");
      setReminderMinutes(null);
      setAttendees([]);
      setAllDay(false);
      setDate(defaultDate ?? new Date().toISOString().slice(0, 10));
      setStartTime("09:00");
      setEndTime("10:00");
    }
    setConfirmDelete(false);
    setError(null);
  }, [open, event, defaultDate]);

  function buildTimes() {
    if (allDay) {
      const startAt = new Date(`${date}T00:00:00`).toISOString();
      const endAt = new Date(`${date}T23:59:59`).toISOString();
      return { startAt, endAt };
    }
    const startAt = new Date(`${date}T${startTime}:00`).toISOString();
    const endAt = new Date(`${date}T${endTime}:00`).toISOString();
    return { startAt, endAt };
  }

  function categoryPayload() {
    if (category === "other") {
      const custom = customCategory.trim() || "Other";
      return { calendarLabel: "Other", customCategory: custom };
    }
    const label =
      EVENT_CATEGORIES.find((c) => c.id === category)?.label ?? "Meeting";
    return { calendarLabel: label, customCategory: undefined as string | undefined };
  }

  function saveCreateOrEdit(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    const trimmed = title.trim();
    if (!trimmed || !date) {
      setError("Add a title and date.");
      return;
    }
    const { startAt, endAt } = buildTimes();
    if (endAt <= startAt) {
      setError("End time must be after start.");
      return;
    }
    const { calendarLabel, customCategory: customCat } = categoryPayload();
    const recur =
      recurrence !== "none" ? recurrence : undefined;
    const reminder =
      reminderMinutes != null ? reminderMinutes : undefined;
    const guestList =
      attendees.length > 0 ? attendees : undefined;

    if (mode === "create") {
      addEvent({
        title: trimmed,
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        startAt,
        endAt,
        allDay,
        calendarLabel,
        customCategory: customCat,
        recurrence: recur,
        reminderMinutes: reminder,
        attendees: guestList,
      });
      onClose();
      return;
    }

    if (event && mode === "edit") {
      updateEvent(event.id, {
        title: trimmed,
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        startAt,
        endAt,
        allDay,
        calendarLabel,
        customCategory: customCat,
        recurrence: recur,
        reminderMinutes: reminder,
        attendees: guestList,
      });
      onClose();
    }
  }

  function remove() {
    if (!event) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteEvent(event.id);
    onClose();
  }

  const catStyle = event
    ? categoryStyle(categoryForEvent(event))
    : categoryStyle(category);

  const showForm = mode === "create" || mode === "edit";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Event"
      bareContent
      className="max-w-lg overflow-hidden rounded-2xl"
    >
      {showForm ? (
        <EventForm
          title={title}
          setTitle={setTitle}
          date={date}
          setDate={setDate}
          startTime={startTime}
          setStartTime={setStartTime}
          endTime={endTime}
          setEndTime={setEndTime}
          location={location}
          setLocation={setLocation}
          description={description}
          setDescription={setDescription}
          category={category}
          setCategory={setCategory}
          customCategory={customCategory}
          setCustomCategory={setCustomCategory}
          recurrence={recurrence}
          setRecurrence={setRecurrence}
          reminderMinutes={reminderMinutes}
          setReminderMinutes={setReminderMinutes}
          allDay={allDay}
          setAllDay={setAllDay}
          attendees={attendees}
          setAttendees={setAttendees}
          contacts={contactsForWorkspace}
          photo={photo}
          executiveName={activeWorkspace.displayName}
          executiveEmail={activeWorkspace.workEmail}
          error={error}
          submitLabel={mode === "create" ? "Add event" : "Save changes"}
          onSubmit={saveCreateOrEdit}
        />
      ) : event ? (
        <div className="bg-surface">
          <div
            className={cn(
              "border-b border-border bg-gradient-to-br from-accent-soft/80 to-surface px-5 pb-4 pt-5",
            )}
          >
            <span
              className={cn(
                "inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                catStyle.chip,
              )}
            >
              {eventCategoryDisplay(event)}
            </span>
            <h2 className="mt-2 text-xl font-semibold leading-snug text-foreground">
              {event.title}
            </h2>
          </div>

          <div className="space-y-4 px-5 py-4">
            <DetailRow
              icon={<Clock className="h-4 w-4 text-accent" />}
              label="When"
              value={
                event.allDay
                  ? `${formatEventDateLong(event.startAt)} · All day`
                  : `${formatEventDateLong(event.startAt)}\n${formatTimeRange(event.startAt, event.endAt, false)}`
              }
            />
            {event.location ? (
              <DetailRow
                icon={<MapPin className="h-4 w-4 text-accent" />}
                label="Location"
                value={event.location}
              />
            ) : null}
            {event.description ? (
              <DetailRow
                icon={<Paperclip className="h-4 w-4 text-accent" />}
                label="Notes"
                value={event.description}
              />
            ) : (
              <p className="text-sm text-muted">No notes for this event.</p>
            )}
            {event.recurrence && event.recurrence !== "none" ? (
              <DetailRow
                icon={<Repeat className="h-4 w-4 text-accent" />}
                label="Repeats"
                value={formatRecurrence(event.recurrence)}
              />
            ) : null}
            {event.reminderMinutes != null ? (
              <DetailRow
                icon={<Bell className="h-4 w-4 text-accent" />}
                label="Reminder"
                value={formatReminder(event.reminderMinutes)}
              />
            ) : null}
            <div className="border-t border-border pt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                People
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <MailAvatar
                  name={activeWorkspace.displayName}
                  email={activeWorkspace.workEmail}
                  photoUrl={photo}
                  size="xs"
                  className="!h-9 !w-9 rounded-full ring-2 ring-accent/20"
                />
                {(event.attendees ?? []).map((a) => (
                  <MailAvatar
                    key={a.email}
                    name={a.name ?? a.email}
                    email={a.email}
                    size="xs"
                    className="!h-9 !w-9 rounded-full ring-2 ring-surface"
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">
                Reminders and recurrence sync with Google Calendar when connected.
              </p>
            </div>
            {confirmDelete ? (
              <p className="rounded-lg bg-[var(--pou-error)]/10 px-3 py-2 text-sm text-[var(--pou-error)]">
                Tap Delete again to remove this event permanently.
              </p>
            ) : null}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-accent-soft/20 px-5 py-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-[var(--pou-error)] hover:bg-[var(--pou-error)]/10"
              onClick={remove}
            >
              <Trash2 className="h-4 w-4" />
              {confirmDelete ? "Confirm delete" : "Delete"}
            </Button>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setMode("edit")}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          </footer>
        </div>
      ) : null}
    </Modal>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
          {label}
        </p>
        <p className="mt-0.5 whitespace-pre-line text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

function EventForm({
  title,
  setTitle,
  date,
  setDate,
  startTime,
  setStartTime,
  endTime,
  setEndTime,
  location,
  setLocation,
  description,
  setDescription,
  category,
  setCategory,
  customCategory,
  setCustomCategory,
  recurrence,
  setRecurrence,
  reminderMinutes,
  setReminderMinutes,
  allDay,
  setAllDay,
  attendees,
  setAttendees,
  contacts,
  photo,
  executiveName,
  executiveEmail,
  error,
  submitLabel,
  onSubmit,
}: {
  title: string;
  setTitle: (v: string) => void;
  date: string;
  setDate: (v: string) => void;
  startTime: string;
  setStartTime: (v: string) => void;
  endTime: string;
  setEndTime: (v: string) => void;
  location: string;
  setLocation: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  category: EventCategory;
  setCategory: (c: EventCategory) => void;
  customCategory: string;
  setCustomCategory: (v: string) => void;
  recurrence: EventRecurrence;
  setRecurrence: (r: EventRecurrence) => void;
  reminderMinutes: number | null;
  setReminderMinutes: (m: number | null) => void;
  allDay: boolean;
  setAllDay: (v: boolean) => void;
  attendees: EventAttendee[];
  setAttendees: (a: EventAttendee[]) => void;
  contacts: Contact[];
  photo?: string;
  executiveName: string;
  executiveEmail?: string;
  error: string | null;
  submitLabel: string;
  onSubmit: (e: FormEvent) => void;
}) {
  const selectClass =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent/40";

  return (
    <form onSubmit={onSubmit} className="max-h-[min(85vh,42rem)] overflow-y-auto bg-surface">
      <div className="border-b border-border px-5 py-4">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Event title"
          className="border-0 bg-transparent px-0 text-lg font-semibold shadow-none focus-visible:ring-0"
        />
      </div>
      <div className="space-y-4 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5">
            <CalendarDays className="h-4 w-4 text-accent" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent text-sm outline-none"
              required
            />
          </span>
          {!allDay ? (
            <>
              <select
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-sm"
              >
                {timeOptions().map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <span className="text-muted">to</span>
              <select
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-sm"
              >
                {timeOptions().map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <span className="text-xs font-medium text-muted">All day</span>
          )}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="rounded border-border text-accent"
          />
          All-day event
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="mb-1.5 block text-xs text-muted">Repeats</Label>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as EventRecurrence)}
              className={selectClass}
            >
              {RECURRENCE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className="mb-1.5 block text-xs text-muted">Reminder</Label>
            <select
              value={reminderMinutes ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                setReminderMinutes(v === "" ? null : Number(v));
              }}
              className={selectClass}
            >
              {REMINDER_OPTIONS.map((o) => (
                <option
                  key={o.label}
                  value={o.minutes ?? ""}
                >
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm">
          <Link2 className="h-4 w-4 shrink-0 text-accent" />
          <Input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Zoom, office, or meet link"
            className="border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="evt-notes" className="text-xs text-muted">
            Notes
          </Label>
          <Textarea
            id="evt-notes"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Agenda, prep…"
            className="rounded-xl"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-muted">Category</Label>
          <select
            value={category}
            onChange={(e) => {
              const next = e.target.value as EventCategory;
              setCategory(next);
              if (next !== "other") setCustomCategory("");
            }}
            className={selectClass}
          >
            {EVENT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          {category === "other" ? (
            <Input
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="Type a custom category"
              className="rounded-xl text-sm"
            />
          ) : null}
        </div>
        <CalendarEventAttendees
          executiveName={executiveName}
          executiveEmail={executiveEmail}
          executivePhoto={photo}
          attendees={attendees}
          onChange={setAttendees}
          contacts={contacts}
        />
        {error ? (
          <p className="text-sm text-[var(--pou-error)]">{error}</p>
        ) : null}
      </div>
      <div className="sticky bottom-0 border-t border-border bg-surface p-4">
        <Button type="submit" className="h-11 w-full rounded-2xl text-base">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function timeOptions() {
  const out: string[] = [];
  for (let h = 6; h <= 21; h++) {
    for (const m of [0, 30]) {
      out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return out;
}