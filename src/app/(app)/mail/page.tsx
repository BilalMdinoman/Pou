import { MailView } from "@/components/mail/mail-view";
import { Suspense } from "react";

export default function MailPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-border bg-surface p-10 text-center text-sm text-muted">
          Loading mail…
        </div>
      }
    >
      <MailView />
    </Suspense>
  );
}