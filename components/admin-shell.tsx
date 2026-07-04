"use client";

import Link from "next/link";
import {
  BarChart3,
  Bell,
  FileBadge2,
  Fingerprint,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  ReceiptText,
  Settings,
  ShieldCheck,
  TicketPercent,
  Users,
  WalletCards,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";

import { NotificationBellLink } from "@/components/notification-bell-link";
import { useUnreadNotificationCount } from "@/components/use-unread-notification-count";

const adminNavItems = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) =>
      pathname === "/admin/dashboard" && !dashboardTab,
  },
  {
    href: "/admin/dashboard?tab=users",
    label: "Pengguna",
    icon: Users,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) =>
      pathname.startsWith("/admin/users/") ||
      (pathname === "/admin/dashboard" && dashboardTab === "users"),
  },
  {
    href: "/admin/dashboard?tab=verification",
    label: "Verifikasi",
    icon: FileBadge2,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) =>
      pathname.startsWith("/admin/verifications/") ||
      (pathname === "/admin/dashboard" && dashboardTab === "verification"),
  },
  {
    href: "/admin/dashboard?tab=transactions",
    label: "Transaksi",
    icon: ReceiptText,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) =>
      pathname.startsWith("/admin/transactions/") ||
      pathname.startsWith("/admin/refunds/") ||
      (pathname === "/admin/dashboard" && dashboardTab === "transactions"),
  },
  {
    href: "/admin/vouchers",
    label: "Voucher",
    icon: TicketPercent,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) => {
      void dashboardTab;
      return pathname === "/admin/vouchers";
    },
  },
  {
    href: "/admin/payouts",
    label: "Pencairan",
    icon: WalletCards,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) => {
      void dashboardTab;
      return pathname === "/admin/payouts";
    },
  },
  {
    href: "/admin/dashboard?tab=analytics",
    label: "Analitik",
    icon: BarChart3,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) =>
      pathname === "/admin/dashboard" && dashboardTab === "analytics",
  },
  {
    href: "/admin/support",
    label: "Support",
    icon: LifeBuoy,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) => {
      void dashboardTab;
      return pathname === "/admin/support";
    },
  },
  {
    href: "/admin/audit",
    label: "Audit",
    icon: Fingerprint,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) => {
      void dashboardTab;
      return pathname === "/admin/audit";
    },
  },
  {
    href: "/admin/permissions",
    label: "Izin Admin",
    icon: ShieldCheck,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) => {
      void dashboardTab;
      return pathname === "/admin/permissions";
    },
  },
  {
    href: "/admin/notifications",
    label: "Notifikasi",
    icon: Bell,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) => {
      void dashboardTab;
      return pathname === "/admin/notifications";
    },
  },
  {
    href: "/admin/settings",
    label: "Pengaturan",
    icon: Settings,
    badge: undefined,
    match: (pathname: string, dashboardTab: string | null) => {
      void dashboardTab;
      return pathname === "/admin/settings";
    },
  },
] as const;

const pageLabelByPath = [
  {
    test: (pathname: string) => pathname === "/admin/dashboard",
    label: "Control Center",
  },
  {
    test: (pathname: string) => pathname === "/admin/notifications",
    label: "Notification Center",
  },
  {
    test: (pathname: string) => pathname === "/admin/support",
    label: "Support Desk",
  },
  {
    test: (pathname: string) => pathname === "/admin/audit",
    label: "Audit Trail",
  },
  {
    test: (pathname: string) => pathname === "/admin/permissions",
    label: "Admin Permissions",
  },
  {
    test: (pathname: string) => pathname === "/admin/settings",
    label: "Admin Settings",
  },
  {
    test: (pathname: string) => pathname === "/admin/vouchers",
    label: "Voucher Control",
  },
  {
    test: (pathname: string) => pathname === "/admin/payouts",
    label: "Payout Review",
  },
  {
    test: (pathname: string) => pathname.startsWith("/admin/users/"),
    label: "User Audit",
  },
  {
    test: (pathname: string) => pathname.startsWith("/admin/verifications/"),
    label: "Verification Review",
  },
  {
    test: (pathname: string) => pathname.startsWith("/admin/transactions/"),
    label: "Transaction Review",
  },
  {
    test: (pathname: string) => pathname.startsWith("/admin/refunds/"),
    label: "Refund Review",
  },
] as const;

export function AdminShell({ children }: Readonly<{ children: ReactNode }>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { unreadNotificationCount } = useUnreadNotificationCount();
  const dashboardTab = searchParams.get("tab");
  const pageLabel =
    pageLabelByPath.find((item) => item.test(pathname))?.label ??
    "Admin Console";
  const handleLogout = async () => {
    setIsLoggingOut(true);

    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-gray-50 font-[family-name:var(--font-plus-jakarta-sans)] text-gray-900 selection:bg-emerald-200">
      <div className="flex h-screen">
        <aside className="hidden h-screen w-[260px] shrink-0 flex-col bg-gray-950 text-white shadow-[12px_0_36px_rgba(0,0,0,0.08)] lg:flex">
          <div className="border-b border-white/10 px-6 py-6">
            <Link href="/admin/dashboard" className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 ring-1 ring-emerald-400/20">
                <ShieldCheck size={24} className="text-emerald-400" />
              </div>
              <div>
                <p className="text-xl font-extrabold tracking-tight">
                  ResQfood <span className="text-emerald-400">admin</span>
                </p>
                <p className="text-xs font-semibold text-gray-400">
                  {pageLabel}
                </p>
              </div>
            </Link>
          </div>

          <nav className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <p className="px-3 text-xs font-extrabold tracking-wider text-gray-500 uppercase">
              Navigasi Admin
            </p>
            {adminNavItems.map(({ href, label, icon: Icon, badge, match }) => {
              const isActive = match(pathname, dashboardTab);
              const itemBadge =
                label === "Notifikasi" && unreadNotificationCount > 0
                  ? unreadNotificationCount > 9
                    ? "9+"
                    : String(unreadNotificationCount)
                  : badge;

              return (
                <Link
                  key={label}
                  href={href}
                  className={`motion-press flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold transition-all ${
                    isActive
                      ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/10"
                      : "text-gray-400 hover:bg-emerald-500/10 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      size={20}
                      className={isActive ? "text-emerald-400" : "text-gray-500"}
                    />
                    {label}
                  </span>
                  {itemBadge ? (
                    <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {itemBadge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="shrink-0 border-t border-white/10 p-4">
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="motion-press flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-extrabold text-gray-300 transition-colors hover:bg-red-500/10 hover:text-red-200 disabled:cursor-not-allowed disabled:text-gray-600"
            >
              <LogOut size={18} />
              {isLoggingOut ? "Keluar..." : "Keluar Akun"}
            </button>
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 px-4 py-3 shadow-[0_4px_20px_rgba(0,0,0,0.03)] backdrop-blur lg:hidden">
            <div className="flex items-center justify-between gap-3">
              <Link
                href="/admin/dashboard"
                className="flex min-h-11 items-center gap-2 text-sm font-extrabold text-gray-950"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-950 text-emerald-300">
                  <ShieldCheck size={19} />
                </span>
                ResQfood admin
              </Link>
              <div className="flex items-center gap-2">
                <NotificationBellLink
                  href="/admin/notifications"
                  unreadCount={unreadNotificationCount}
                  active={pathname === "/admin/notifications"}
                  ariaLabel="Buka notifikasi admin"
                />
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-600 disabled:cursor-not-allowed disabled:text-red-300"
                  aria-label="Keluar akun admin"
                >
                  <LogOut size={18} />
                </button>
              </div>
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {adminNavItems.map(({ href, label, match }) => (
                <Link
                  key={label}
                  href={href}
                  className={`motion-press flex min-h-11 shrink-0 items-center rounded-xl px-3 py-2 text-xs font-extrabold ${
                    match(pathname, dashboardTab)
                      ? "bg-emerald-500 text-white"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </div>
          </header>

          <div
            key={`${pathname}-${dashboardTab ?? ""}`}
            className="admin-shell-content app-page-enter min-w-0 flex-1 overflow-y-auto bg-gray-50"
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
