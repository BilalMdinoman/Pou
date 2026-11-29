import type {
  AppNotification,
  CalendarEvent,
  Contact,
  Task,
} from "@/lib/types/records";

const STORAGE_KEY = "pou-records-v2";
const LEGACY_KEY = "pou-records-v1";

export type RecordsSnapshot = {
  tasks: Task[];
  contacts: Contact[];
  notifications: AppNotification[];
  events: CalendarEvent[];
};

const empty: RecordsSnapshot = {
  tasks: [],
  contacts: [],
  notifications: [],
  events: [],
};

export function loadRecords(): RecordsSnapshot {
  if (typeof window === "undefined") return empty;
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        const parsed = JSON.parse(legacy) as Partial<RecordsSnapshot>;
        const migrated: RecordsSnapshot = {
          tasks: parsed.tasks ?? [],
          contacts: parsed.contacts ?? [],
          notifications: parsed.notifications ?? [],
          events: [],
        };
        saveRecords(migrated);
        return migrated;
      }
      return empty;
    }
    const parsed = JSON.parse(raw) as RecordsSnapshot;
    return {
      tasks: parsed.tasks ?? [],
      contacts: parsed.contacts ?? [],
      notifications: parsed.notifications ?? [],
      events: parsed.events ?? [],
    };
  } catch {
    return empty;
  }
}

export function saveRecords(snapshot: RecordsSnapshot) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

export function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}