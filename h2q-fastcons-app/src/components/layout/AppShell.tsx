"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Building2,
  Calculator,
  BarChart3,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  FileSearch,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Receipt,
  Search,
  Settings2,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";
import { logout } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { warm, warmShell } from "@/lib/api/cache";

const PREFETCH: Record<string, string[]> = {
  "/dashboard": ["/api/projects"],
  "/approvals": ["/api/approvals"],
  "/manage": ["/api/projects?all=1", "/api/auth/session"],
  "/packages": ["/api/registers/packages", "/api/auth/session"],
  "/estimate": ["/api/registers/boq", "/api/auth/session"],
  "/schedule": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/payments": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/cost": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/contracts": ["/api/registers/contracts", "/api/auth/session"],
  "/changes": ["/api/registers/changes", "/api/auth/session"],
  "/control": ["/api/registers/control"],
  "/supply": ["/api/registers/supply"],
  "/stock": ["/api/registers/stock"],
  "/cash": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/letters": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/quotes": ["/api/registers/quotes"],
  "/audit": ["/api/registers/audit"],
  "/archive": ["/api/projects?all=1&lite=1"],
  "/users": ["/api/admin/users", "/api/auth/session"],
};

function prefetchRoute(href: string) {
  for (const url of PREFETCH[href] || []) warm(url);
}

type NavItem = { href: string; label: string; icon: typeof Home };

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Hiện trường",
    items: [
      { href: "/dashboard", label: "Công trình", icon: Home },
      { href: "/approvals", label: "Chờ duyệt", icon: CheckSquare },
    ],
  },
  {
    label: "Văn phòng",
    items: [
      { href: "/manage", label: "Quản lý công trình", icon: LayoutDashboard },
      { href: "/estimate", label: "Dự toán", icon: Calculator },
      { href: "/schedule", label: "Tiến độ", icon: CalendarDays },
      { href: "/payments", label: "Thanh toán", icon: Receipt },
      { href: "/cost", label: "Báo cáo", icon: BarChart3 },
      { href: "/control", label: "Điều hành", icon: Settings2 },
      { href: "/packages", label: "Gói việc", icon: Package },
      { href: "/contracts", label: "Giao thầu", icon: ClipboardList },
      { href: "/changes", label: "Phát sinh", icon: FileSearch },
      { href: "/supply", label: "Nhà cung cấp", icon: Truck },
      { href: "/stock", label: "Kho", icon: Warehouse },
      { href: "/cash", label: "Sổ quỹ", icon: Wallet },
      { href: "/letters", label: "Công văn", icon: Mail },
      { href: "/archive", label: "Hồ sơ", icon: Archive },
      { href: "/search", label: "Tìm kiếm", icon: Search },
      { href: "/quotes", label: "Báo giá", icon: Building2 },
      { href: "/audit", label: "Kiểm toán", icon: ShieldCheck },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      { href: "/users", label: "Người dùng", icon: Users },
      { href: "/guide", label: "Hướng dẫn", icon: BookOpen },
    ],
  },
];

const PHONE_TABS: NavItem[] = [
  { href: "/dashboard", label: "Công trình", icon: Home },
  { href: "/approvals", label: "Chờ duyệt", icon: CheckSquare },
  { href: "/stock", label: "Kho", icon: Warehouse },
];

function phoneTabOn(pathname: string, href: string) {
  if (pathActive(pathname, href)) return true;
  if (href === "/dashboard" && pathname.startsWith("/project")) return true;
  return false;
}

function pathActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function groupHasActive(pathname: string, items: NavItem[]) {
  return items.some((item) => pathActive(pathname, item.href));
}

export function AppShell({
  title,
  subtitle,
  backHref,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const t = window.setTimeout(() => {
      setOpenGroups((prev) => {
        const next = { ...prev };
        for (const g of GROUPS) {
          if (groupHasActive(pathname, g.items)) next[g.label] = true;
          else if (next[g.label] === undefined) next[g.label] = g.label === "Hiện trường";
        }
        return next;
      });
    }, 0);
    return () => window.clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  useEffect(() => {
    let idleHandle: number | null = null;
    let timeoutHandle: number | null = null;
    if (typeof window.requestIdleCallback === "function") {
      idleHandle = window.requestIdleCallback(() => warmShell());
    } else {
      timeoutHandle = window.setTimeout(() => warmShell(), 400);
    }
    return () => {
      if (idleHandle != null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle != null) window.clearTimeout(timeoutHandle);
    };
  }, []);

  const activeLabel = useMemo(() => {
    for (const g of GROUPS) {
      const hit = g.items.find((item) => pathActive(pathname, item.href));
      if (hit) return hit.label;
    }
    return title;
  }, [pathname, title]);

  function toggleGroup(label: string) {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  }

  async function onLogout(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await logout();
      router.replace("/login");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không đăng xuất được.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-full lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/70 bg-white/70 px-3 py-4 backdrop-blur-xl lg:flex lg:flex-col">
        <div className="mx-auto mb-5 w-36 overflow-hidden rounded-xl bg-black p-1.5">
          <img
            src="/h2q-logo.webp"
            alt="H2Q"
            className="h-auto w-full"
          />
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {GROUPS.map((group) => {
            const open = openGroups[group.label] ?? false;
            const active = groupHasActive(pathname, group.items);
            return (
              <div key={group.label} className="mb-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[11px] font-bold uppercase tracking-wide ${
                    active ? "text-blue-700" : "text-slate-500"
                  }`}
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`size-3.5 transition-transform ${open ? "rotate-0" : "-rotate-90"}`}
                  />
                </button>
                {open ? (
                  <div className="mt-0.5 space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const on = pathActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onMouseEnter={() => prefetchRoute(item.href)}
                          onFocus={() => prefetchRoute(item.href)}
                          onTouchStart={() => prefetchRoute(item.href)}
                          className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium leading-snug transition-colors ${
                            on
                              ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/20"
                              : "text-slate-700 hover:bg-blue-50/80"
                          }`}
                        >
                          <Icon className="size-4 shrink-0 opacity-90" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <form onSubmit={onLogout} className="mt-3 border-t border-slate-200/70 pt-3">
          <button
            type="submit"
            disabled={busy}
            className="btn btn-ghost w-full justify-start gap-2 px-2.5 text-sm font-medium text-slate-600"
          >
            <LogOut className="size-4" />
            {busy ? "Đang thoát…" : "Đăng xuất"}
          </button>
        </form>
      </aside>

      <div className="flex min-h-full min-w-0 flex-1 flex-col">
        {/* Mobile top bar only — desktop uses sidebar, no duplicate horizontal menu */}
        <header className="sticky top-0 z-20 border-b border-slate-200/60 bg-white/80 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <img src="/h2q-mark.webp" alt="" className="size-11 shrink-0 rounded-xl" />
            <h1 className="min-w-0 flex-1 truncate text-base font-bold text-slate-900">{title || activeLabel}</h1>
            <form onSubmit={onLogout}>
              <button
                type="submit"
                disabled={busy}
                className="btn btn-ghost size-11 !min-h-0 !p-0 text-slate-600"
                aria-label="Đăng xuất"
              >
                <LogOut className="size-5" />
              </button>
            </form>
          </div>
        </header>

        <main
          className={`mx-auto w-full min-w-0 flex-1 px-4 py-5 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:px-8 lg:pb-8 ${
            wide ? "max-w-7xl" : "max-w-3xl"
          }`}
        >
          {error ? (
            <div className="mb-4">
              <ErrorBanner message={error} />
            </div>
          ) : null}

          {(title || subtitle || backHref) && (
            <header className="page-head">
              {backHref ? (
                <Link
                  href={backHref}
                  className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800"
                >
                  <ArrowLeft className="size-3.5" />
                  Quay lại
                </Link>
              ) : null}
              {title ? <h1 className="page-head__title hidden lg:block">{title}</h1> : null}
              {subtitle ? <p className="page-head__desc">{subtitle}</p> : null}
            </header>
          )}

          {children}
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/70 bg-white/90 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-lg items-stretch justify-between gap-1">
            {PHONE_TABS.map((item) => {
              const Icon = item.icon;
              const active = phoneTabOn(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onTouchStart={() => prefetchRoute(item.href)}
                  className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-semibold leading-tight ${
                    active ? "bg-blue-600 text-white shadow-md shadow-blue-500/25" : "text-slate-600"
                  }`}
                >
                  <Icon className="size-5" />
                  <span className="text-center">{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="phone-menu"
              onClick={() => setMenuOpen(true)}
              className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-semibold leading-tight ${
                menuOpen || !PHONE_TABS.some((item) => phoneTabOn(pathname, item.href))
                  ? "bg-blue-600 text-white shadow-md shadow-blue-500/25"
                  : "text-slate-600"
              }`}
            >
              <Menu className="size-5" />
              <span className="text-center">Mục khác</span>
            </button>
          </div>
        </nav>

        {menuOpen ? (
          <div id="phone-menu" className="fixed inset-0 z-30 flex flex-col bg-white lg:hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
              <p className="text-base font-bold text-slate-900">Mục khác</p>
              <button type="button" className="btn btn-secondary min-h-11 px-4" onClick={() => setMenuOpen(false)}>
                Đóng
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {GROUPS.map((group) => (
                <section key={group.label} className="mb-4">
                  <p className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-slate-500">{group.label}</p>
                  <div className="mt-1 space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const on = pathActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onTouchStart={() => prefetchRoute(item.href)}
                          className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-medium ${
                            on ? "bg-blue-600 text-white" : "text-slate-800 active:bg-blue-50"
                          }`}
                        >
                          <Icon className="size-5 shrink-0" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
