import type { LucideIcon } from "lucide-react";
import {
  Bot,
  Calendar,
  CheckSquare,
  LayoutDashboard,
  Mail,
  Settings,
  Users,
  BarChart3,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const primaryNav: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Mail", href: "/mail", icon: Mail },
  { label: "Calendar", href: "/calendar", icon: Calendar },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Contacts", href: "/contacts", icon: Users },
  { label: "Pöü", href: "/agent", icon: Bot },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];