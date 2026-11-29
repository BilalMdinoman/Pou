import { MainShell } from "@/components/layout/main-shell";

export default function MainAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MainShell>{children}</MainShell>;
}