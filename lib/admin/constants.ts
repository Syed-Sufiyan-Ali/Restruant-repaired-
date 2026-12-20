import {
  LayoutDashboard,
  ShoppingBag,
  UtensilsCrossed,
  LayoutGrid,
  TicketPercent,
  CalendarCheck,
  Star,
  Users,
  BarChart3,
  Settings,
  Mail,
  Receipt,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type AdminRole = "SUPER_ADMIN" | "ADMIN" | "MANAGER";

export const ADMIN_ROLES: AdminRole[] = ["SUPER_ADMIN", "ADMIN", "MANAGER"];

export const AUTH_TOKEN_KEY = "pizza_token";

export const THEME_STORAGE_KEY = "admin-theme";
export const SIDEBAR_STORAGE_KEY = "admin-sidebar-collapsed";

export const LOGIN_ROUTE = "/login";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  roles: AdminRole[];
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard, roles: ["SUPER_ADMIN", "ADMIN", "MANAGER"] },
  { label: "POS Billing", href: "/admin/pos", icon: Receipt, roles: ["SUPER_ADMIN", "ADMIN", "MANAGER"] },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag, roles: ["SUPER_ADMIN", "ADMIN", "MANAGER"] },
  { label: "Menu", href: "/admin/menu", icon: UtensilsCrossed, roles: ["SUPER_ADMIN", "ADMIN"] },
  { label: "Categories", href: "/admin/categories", icon: LayoutGrid, roles: ["SUPER_ADMIN", "ADMIN"] },
  { label: "Coupons", href: "/admin/coupons", icon: TicketPercent, roles: ["SUPER_ADMIN", "ADMIN"] },
  { label: "Reservations", href: "/admin/reservations", icon: CalendarCheck, roles: ["SUPER_ADMIN", "ADMIN", "MANAGER"] },
  { label: "Reviews", href: "/admin/reviews", icon: Star, roles: ["SUPER_ADMIN", "ADMIN", "MANAGER"] },
  { label: "Customers", href: "/admin/customers", icon: Users, roles: ["SUPER_ADMIN", "ADMIN"] },
  { label: "Messages", href: "/admin/messages", icon: Mail, roles: ["SUPER_ADMIN", "ADMIN", "MANAGER"] },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3, roles: ["SUPER_ADMIN", "ADMIN"] },
  { label: "Staff & Roles", href: "/admin/team", icon: ShieldCheck, roles: ["SUPER_ADMIN"] },
  { label: "Settings", href: "/admin/settings", icon: Settings, roles: ["SUPER_ADMIN"] },
];
