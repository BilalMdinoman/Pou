import { ContactsView } from "@/components/contacts/contacts-view";
import { Suspense } from "react";

export default function ContactsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading contacts…</p>}>
      <ContactsView />
    </Suspense>
  );
}