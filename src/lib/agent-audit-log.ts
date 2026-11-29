const KEY = "pou-agent-audit-v1";

export type AgentAuditEntry = {
  id: string;
  workspaceId: string;
  tool: string;
  ok: boolean;
  summary: string;
  at: string;
};

export function logAgentAction(
  workspaceId: string,
  tool: string,
  ok: boolean,
  summary: string,
) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(KEY);
    const all = raw ? (JSON.parse(raw) as AgentAuditEntry[]) : [];
    all.unshift({
      id: `aud-${crypto.randomUUID()}`,
      workspaceId,
      tool,
      ok,
      summary,
      at: new Date().toISOString(),
    });
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, 200)));
  } catch {
    /* ignore */
  }
}