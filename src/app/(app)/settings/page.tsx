import { SettingsLayout } from "@/components/settings/settings-layout";
import { Suspense } from "react";

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading settings…</p>}>
      <SettingsLayout />
    </Suspense>
  );
}