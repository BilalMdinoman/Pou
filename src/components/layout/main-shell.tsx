"use client";

import { AppShell } from "@/components/layout/app-shell";
import { usePathname } from "next/navigation";

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/mail": "Mail",
  "/calendar": "Calendar",
  "/tasks": "Tasks",
  "/contacts": "Contacts",
  "/agent": "Pöü",
  "/reports": "Reports",
  "/settings": "Settings",
};

export function MainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const title = titles[pathname] ?? "Pöü";

  return <AppShell title={title}>{children}</AppShell>;
}