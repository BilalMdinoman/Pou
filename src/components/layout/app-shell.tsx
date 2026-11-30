"use client";

import { AppHeader } from "./app-header";
import { MobileNavDrawer } from "./mobile-nav-drawer";
import { Sidebar } from "./sidebar";
import { useState } from "react";

export function AppShell({
  children,
  title,
}: {
  children: React.ReactNode;
  title: string;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex h-[100dvh] min-w-0 overflow-hidden overflow-x-hidden bg-background">
      <Sidebar className="hidden lg:flex" />
      <MobileNavDrawer open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <AppHeader
          title={title}
          onOpenNav={() => setMobileNavOpen(true)}
        />
        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}