import type { ExecutiveWorkspace } from "@/components/providers/workspace-provider";

const WORKSPACES_KEY = "pou-workspaces";
const ACTIVE_ID_KEY = "pou-active-workspace-id";
const OPERATOR_KEY = "pou-operator";

export type StoredOperator = {
  name: string;
  email: string;
  avatarUrl?: string;
};

export function loadWorkspacesFromStorage(
  fallback: ExecutiveWorkspace[],
): ExecutiveWorkspace[] {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(WORKSPACES_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as ExecutiveWorkspace[];
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

export function saveWorkspacesToStorage(workspaces: ExecutiveWorkspace[]) {
  window.localStorage.setItem(WORKSPACES_KEY, JSON.stringify(workspaces));
}

export function loadActiveWorkspaceId(fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const id = window.localStorage.getItem(ACTIVE_ID_KEY);
  return id || fallback;
}

export function saveActiveWorkspaceId(id: string) {
  window.localStorage.setItem(ACTIVE_ID_KEY, id);
}

export function loadOperatorFromStorage(
  fallback: StoredOperator,
): StoredOperator {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(OPERATOR_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as StoredOperator;
    if (!parsed || typeof parsed !== "object") return fallback;
    if (!parsed.name && !parsed.email && !parsed.avatarUrl) return fallback;
    return {
      name: parsed.name ?? "",
      email: parsed.email ?? "",
      avatarUrl: parsed.avatarUrl,
    };
  } catch {
    return fallback;
  }
}

export function saveOperatorToStorage(operator: StoredOperator) {
  window.localStorage.setItem(OPERATOR_KEY, JSON.stringify(operator));
}