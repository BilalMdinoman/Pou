import { CalendarView } from "@/components/calendar/calendar-view";
import { Suspense } from "react";

export default function CalendarPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading calendar…</p>}>
      <CalendarView />
    </Suspense>
  );
}