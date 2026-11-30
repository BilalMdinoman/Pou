import { MarketingHome } from "@/components/marketing/marketing-home";
import { MainShell } from "@/components/layout/main-shell";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Pöü — Intelligent Executive Operations Workspace",
  description:
    "Manage executive emails, calendars, tasks, contacts and business relationships in one intelligent workspace with Pöü.",
  openGraph: {
    title: "Pöü — Intelligent Executive Operations Workspace",
    description:
      "Manage executive emails, calendars, tasks, contacts and business relationships in one intelligent workspace with Pöü.",
    siteName: "Pöü",
    type: "website",
  },
};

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

export default async function HomePage() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        return (
          <MainShell>
            <Suspense fallback={<DashboardFallback />}>
              <DashboardView />
            </Suspense>
          </MainShell>
        );
      }
    } catch {
      /* show the public homepage when the session cannot be read */
    }
  }

  return <MarketingHome />;
}
