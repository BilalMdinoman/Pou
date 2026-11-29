import { DashboardView } from "@/components/dashboard/dashboard-view";
import { Suspense } from "react";

function DashboardFallback() {
  return (
    <div className="-m-4 min-h-[40vh] animate-pulse bg-[var(--pou-bg)]/70 p-6 lg:-m-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="h-16 rounded-2xl bg-surface" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-surface" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-surface" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardView />
    </Suspense>
  );
}