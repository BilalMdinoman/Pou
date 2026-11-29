import { AgentView } from "@/components/agent/agent-view";
import { Suspense } from "react";

export default function AgentPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted">Loading…</div>}>
      <AgentView />
    </Suspense>
  );
}