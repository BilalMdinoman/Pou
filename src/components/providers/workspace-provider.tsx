"use client";

import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import {
  loadActiveWorkspaceId,
  loadOperatorFromStorage,
  loadWorkspacesFromStorage,
  saveActiveWorkspaceId,
  saveOperatorToStorage,
  saveWorkspacesToStorage,
  type StoredOperator,
} from "@/lib/workspace-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type ExecutiveWorkspace = {
  id: string;
  displayName: string;
  fullName: string;
  organization?: string;
  jobTitle?: string;
  workEmail?: string;
  timeZone?: string;
  notes?: string;
  initials: string;
  avatarUrl?: string;
  preferences?: {
    dueSoon: boolean;
    overdue: boolean;
    meetings: boolean;
    suggestions: boolean;
  };
};

const INITIAL_WORKSPACES: ExecutiveWorkspace[] = [
  {
    id: "daniel-read",
    displayName: "Daniel Read",
    fullName: "Daniel Read",
    organization: "OmniTender",
    jobTitle: "Executive",
    initials: "DR",
  },
  {
    id: "bilal-dinoman",
    displayName: "Bilal M Dinoman",
    fullName: "Bilal M Dinoman",
    organization: "DINOMAN",
    jobTitle: "Executive Assistant",
    initials: "BD",
  },
  {
    id: "samuel-steve",
    displayName: "Samuel Steve",
    fullName: "Samuel Steve",
    organization: "Privacy Scribe",
    jobTitle: "CEO",
    workEmail: "samuel@privacyscribe.io",
    timeZone: "America/New_York",
    initials: "SS",
  },
];

const FAKE_WORKSPACE_IDS = new Set(["bilal-dinoman", "samuel-steve"]);
const SEEDED_NAMES = new Set([
  "Daniel Read",
  "Bilal M Dinoman",
  "Samuel Steve",
]);

const DEFAULT_OPERATOR: StoredOperator = {
  name: "",
  email: "",
};

function isSeededOperator(op: StoredOperator) {
  return (
    op.email.trim().toLowerCase() === "bilal@dinoman.io" ||
    SEEDED_NAMES.has(op.name.trim())
  );
}

type WorkspaceContextValue = {
  workspaces: ExecutiveWorkspace[];
  activeWorkspace: ExecutiveWorkspace;
  setActiveWorkspaceId: (id: string) => void;
  addWorkspace: (workspace: ExecutiveWorkspace) => void;
  updateWorkspace: (
    id: string,
    patch: Partial<Omit<ExecutiveWorkspace, "id">>,
  ) => void;
  removeWorkspace: (id: string) => boolean;
  operator: StoredOperator;
  updateOperator: (next: StoredOperator) => void;
  hydrated: boolean;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState(INITIAL_WORKSPACES);
  const [activeId, setActiveId] = useState(INITIAL_WORKSPACES[0]!.id);
  const [operator, setOperator] = useState(DEFAULT_OPERATOR);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadWorkspacesFromStorage(INITIAL_WORKSPACES).filter(
      (w) => !FAKE_WORKSPACE_IDS.has(w.id),
    );
    const storedWorkspaces = (loaded.length ? loaded : INITIAL_WORKSPACES.filter((w) => w.id === "daniel-read")).map((w) => ({
      ...w,
      avatarUrl: usableProfilePhoto(w.avatarUrl),
    }));
    const storedActive = loadActiveWorkspaceId(storedWorkspaces[0]!.id);
    const validActive = storedWorkspaces.some((w) => w.id === storedActive)
      ? storedActive
      : storedWorkspaces[0]!.id;
    const op = loadOperatorFromStorage(DEFAULT_OPERATOR);
    setWorkspaces(storedWorkspaces);
    setActiveId(validActive);
    const operator = isSeededOperator(op)
      ? { ...DEFAULT_OPERATOR }
      : {
          ...op,
          avatarUrl: usableProfilePhoto(op.avatarUrl),
        };
    setOperator(operator);
    const strippedDemo =
      loaded.some((w) => FAKE_WORKSPACE_IDS.has(w.id)) ||
      loaded.some((w) => w.avatarUrl && !usableProfilePhoto(w.avatarUrl)) ||
      isSeededOperator(op) ||
      Boolean(op.avatarUrl && !usableProfilePhoto(op.avatarUrl));
    if (strippedDemo) {
      saveWorkspacesToStorage(storedWorkspaces);
      saveOperatorToStorage(operator);
    }
    setHydrated(true);
  }, []);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeId) ?? workspaces[0]!,
    [workspaces, activeId],
  );

  const setActiveWorkspaceId = useCallback(
    (id: string) => {
      setActiveId(id);
      if (hydrated) saveActiveWorkspaceId(id);
    },
    [hydrated],
  );

  const addWorkspace = useCallback(
    (workspace: ExecutiveWorkspace) => {
      setWorkspaces((prev) => {
        const next = [...prev, workspace];
        if (hydrated) saveWorkspacesToStorage(next);
        return next;
      });
    },
    [hydrated],
  );

  const updateWorkspace = useCallback(
    (id: string, patch: Partial<Omit<ExecutiveWorkspace, "id">>) => {
      setWorkspaces((prev) => {
        const next = prev.map((w) => (w.id === id ? { ...w, ...patch, id } : w));
        if (hydrated) saveWorkspacesToStorage(next);
        return next;
      });
    },
    [hydrated],
  );

  const removeWorkspace = useCallback(
    (id: string) => {
      const next = workspaces.filter((w) => w.id !== id);
      if (next.length === 0 || next.length === workspaces.length) return false;
      setWorkspaces(next);
      if (hydrated) saveWorkspacesToStorage(next);
      if (activeId === id) {
        const nextId = next[0]!.id;
        setActiveId(nextId);
        if (hydrated) saveActiveWorkspaceId(nextId);
      }
      return true;
    },
    [workspaces, activeId, hydrated],
  );

  const updateOperator = useCallback(
    (next: StoredOperator) => {
      setOperator(next);
      if (hydrated) saveOperatorToStorage(next);
    },
    [hydrated],
  );

  const value = useMemo(
    () => ({
      workspaces,
      activeWorkspace,
      setActiveWorkspaceId,
      addWorkspace,
      updateWorkspace,
      removeWorkspace,
      operator,
      updateOperator,
      hydrated,
    }),
    [
      workspaces,
      activeWorkspace,
      setActiveWorkspaceId,
      addWorkspace,
      updateWorkspace,
      removeWorkspace,
      operator,
      updateOperator,
      hydrated,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}