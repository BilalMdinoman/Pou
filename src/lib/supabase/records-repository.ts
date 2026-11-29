import type { RecordsSnapshot } from "@/lib/records-storage";
import {
  rowsFromSnapshot,
  snapshotFromRows,
} from "@/lib/supabase/records-mapper";
import { createSupabaseServiceClient } from "@/lib/supabase/server";

async function deleteIdsNotIn(
  table: "tasks" | "contacts" | "notifications" | "calendar_events",
  keepIds: string[],
) {
  const db = createSupabaseServiceClient();
  if (keepIds.length === 0) {
    const { error } = await db.from(table).delete().neq("id", "");
    if (error) throw error;
    return;
  }
  const { data, error: listErr } = await db.from(table).select("id");
  if (listErr) throw listErr;
  const remove = (data ?? [])
    .map((r: { id: string }) => r.id)
    .filter((id) => !keepIds.includes(id));
  if (remove.length === 0) return;
  const { error } = await db.from(table).delete().in("id", remove);
  if (error) throw error;
}

export async function loadRecordsFromSupabase(): Promise<RecordsSnapshot> {
  const db = createSupabaseServiceClient();
  const [tasks, contacts, notifications, events] = await Promise.all([
    db.from("tasks").select("*"),
    db.from("contacts").select("*"),
    db.from("notifications").select("*"),
    db.from("calendar_events").select("*"),
  ]);

  if (tasks.error) throw tasks.error;
  if (contacts.error) throw contacts.error;
  if (notifications.error) throw notifications.error;
  if (events.error) throw events.error;

  return snapshotFromRows({
    tasks: tasks.data ?? [],
    contacts: contacts.data ?? [],
    notifications: notifications.data ?? [],
    events: events.data ?? [],
  });
}

export async function saveRecordsToSupabase(snapshot: RecordsSnapshot) {
  const db = createSupabaseServiceClient();
  const rows = rowsFromSnapshot(snapshot);

  if (rows.tasks.length) {
    const { error } = await db.from("tasks").upsert(rows.tasks, { onConflict: "id" });
    if (error) throw error;
  }
  await deleteIdsNotIn(
    "tasks",
    rows.tasks.map((t) => t.id),
  );

  if (rows.contacts.length) {
    const { error } = await db.from("contacts").upsert(rows.contacts, {
      onConflict: "id",
    });
    if (error) throw error;
  }
  await deleteIdsNotIn(
    "contacts",
    rows.contacts.map((c) => c.id),
  );

  if (rows.notifications.length) {
    const { error } = await db.from("notifications").upsert(rows.notifications, {
      onConflict: "id",
    });
    if (error) throw error;
  }
  await deleteIdsNotIn(
    "notifications",
    rows.notifications.map((n) => n.id),
  );

  if (rows.events.length) {
    const { error } = await db.from("calendar_events").upsert(rows.events, {
      onConflict: "id",
    });
    if (error) throw error;
  }
  await deleteIdsNotIn(
    "calendar_events",
    rows.events.map((e) => e.id),
  );
}