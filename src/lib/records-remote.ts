import type { RecordsSnapshot } from "@/lib/records-storage";

const empty: RecordsSnapshot = {
  tasks: [],
  contacts: [],
  notifications: [],
  events: [],
};

export async function fetchRecordsRemote(): Promise<{
  snapshot: RecordsSnapshot;
  source: "supabase" | "unavailable";
}> {
  const res = await fetch("/api/records", { cache: "no-store" });
  if (res.status === 503) {
    return { snapshot: empty, source: "unavailable" };
  }
  if (!res.ok) {
    throw new Error(`Records load failed (${res.status})`);
  }
  const data = (await res.json()) as RecordsSnapshot & { source?: string };
  return {
    source: "supabase",
    snapshot: {
      tasks: data.tasks ?? [],
      contacts: data.contacts ?? [],
      notifications: data.notifications ?? [],
      events: data.events ?? [],
    },
  };
}

export async function persistRecordsRemote(snapshot: RecordsSnapshot) {
  const res = await fetch("/api/records", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(snapshot),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Records save failed (${res.status})`);
  }
}