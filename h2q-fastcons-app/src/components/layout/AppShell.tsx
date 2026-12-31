"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, ReactNode, Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Home,
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  Users,
  Wallet,
  Warehouse,
  BookMarked,
} from "lucide-react";
import { BrandSlogan } from "@/components/brand/BrandSlogan";
import { canOpenPath, type Duty } from "@/lib/construction/duties";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { projectOnScreen, screenHref } from "@/lib/construction/screens";
import { logout } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, warm, warmShell } from "@/lib/api/cache";
import { ProjectRail } from "@/components/projects/ProjectRail";

const PREFETCH: Record<string, string[]> = {
  "/overview": ["/api/admin/overview"],
  "/dashboard": ["/api/projects?lite=1"],
  "/day": ["/api/projects?lite=1&started=1", "/api/auth/session"],
  "/surveys": ["/api/surveys"],
  "/approvals": ["/api/approvals"],
  "/manage": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/packages": ["/api/registers/packages", "/api/auth/session"],
  "/estimate": ["/api/registers/boq", "/api/auth/session"],
  "/schedule": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/payments": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/cost": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/contracts": ["/api/registers/contracts", "/api/auth/session"],
  "/changes": ["/api/registers/changes", "/api/auth/session"],
  "/control": ["/api/registers/control"],
  "/people": ["/api/auth/session"],
  "/pay-setup": ["/api/pay-setup", "/api/auth/session"],
  "/gate": ["/api/papers", "/api/auth/session"],
  "/supply": ["/api/registers/catalog"],
  "/stock": ["/api/registers/stock"],
  "/cash": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/letters": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/quotes": ["/api/registers/quotes"],
  "/audit": ["/api/registers/audit"],
  "/archive": ["/api/projects?all=1&lite=1"],
  "/users": ["/api/admin/users", "/api/auth/session"],
  "/directory": ["/api/directory", "/api/auth/session"],
  "/reports": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/client-quote": ["/api/projects?all=1&lite=1", "/api/auth/session"],
  "/attendance": ["/api/projects?all=1&lite=1", "/api/auth/session", "/api/attendance/mine"],
};

function prefetchRoute(href: string, prefetch?: (path: string) => void) {
  const path = href.split("?")[0];
  for (const url of PREFETCH[path] || []) warm(url);
  if (path === "/people") {
    const month = todayInHoChiMinh().slice(0, 7);
    warm(`/api/payroll?period=${month}`);
    warm(`/api/attendance/month?period=${month}`);
  }
  prefetch?.(path);
}

type NavItem = { href: string; label: string; icon: typeof Home };

const HOME_LINK: NavItem = { href: "/overview", label: "Bảng điều khiển", icon: BarChart3 };
const RULES_LINK: NavItem = { href: "/rules", label: "Quy định nhà máy", icon: BookMarked };

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Thi công",
    items: [
      { href: "/day", label: "Báo cáo ngày", icon: BookOpen },
      { href: "/surveys", label: "Thực địa", icon: ClipboardList },
      { href: "/dashboard", label: "Quản lý công trình", icon: Home },
      { href: "/manage", label: "Sổ công trình", icon: LayoutDashboard },
      { href: "/schedule", label: "Tiến độ", icon: CalendarDays },
      { href: "/attendance", label: "Chấm công", icon: Clock },
      { href: "/gate", label: "Hồ sơ vào cổng", icon: ShieldCheck },
    ],
  },
  {
    label: "Quản lý",
    items: [
      { href: "/directory", label: "Kho dữ liệu", icon: Building2 },
      { href: "/stock", label: "Kho", icon: Warehouse },
      { href: "/supply", label: "Nhà cung cấp", icon: Warehouse },
      { href: "/quotes", label: "Báo giá mua", icon: Warehouse },
    ],
  },
  {
    label: "Kế toán",
    items: [
      { href: "/accounting", label: "Sổ kế toán", icon: Wallet },
      { href: "/cash", label: "Tiền", icon: Wallet },
    ],
  },
  {
    label: "Nhân sự",
    items: [
      { href: "/users", label: "Người dùng", icon: Users },
      { href: "/control", label: "Điều hành đội", icon: ShieldCheck },
      { href: "/people", label: "Hồ Sơ Nhân Sự", icon: Users },
      { href: "/pay-setup", label: "Cài đặt lương", icon: Wallet },
    ],
  },
  {
    label: "Chung",
    items: [
      { href: "/account", label: "Tài khoản", icon: User },
      { href: "/guide", label: "Hướng dẫn", icon: BookOpen },
      { href: "/audit", label: "Kiểm toán", icon: ShieldCheck },
    ],
  },
];

const SECTIONS: { roots: string[]; links: { href: string; label: string }[] }[] = [
  {
    roots: ["/manage", "/estimate", "/reports", "/client-quote", "/schedule", "/cost", "/changes", "/contracts", "/packages"],
    links: [
      { href: "/manage", label: "Sổ công trình" },
      { href: "/schedule", label: "Tiến độ" },
    ],
  },
  {
    roots: ["/stock", "/supply", "/quotes"],
    links: [
      { href: "/stock", label: "Kho" },
      { href: "/supply", label: "Nhà cung cấp" },
      { href: "/quotes", label: "Báo giá mua" },
    ],
  },
  {
    roots: ["/letters", "/archive", "/search"],
    links: [
      { href: "/archive", label: "Hồ sơ" },
      { href: "/search", label: "Tìm kiếm" },
    ],
  },
];

function sectionFor(pathname: string) {
  if (pathname.startsWith("/surveys") || pathname.startsWith("/project")) return null;
  return SECTIONS.find((section) => section.roots.some((href) => pathActive(pathname, href))) || null;
}

const PHONE_TABS: NavItem[] = [
  { href: "/day", label: "Báo cáo ngày", icon: BookOpen },
  { href: "/attendance", label: "Chấm công", icon: Clock },
  { href: "/overview", label: "Tổng quan", icon: BarChart3 },
  { href: "/dashboard", label: "Quản lý công trình", icon: Home },
  { href: "/account", label: "Tài khoản", icon: User },
];

function phoneTabOn(pathname: string, href: string) {
  if (pathActive(pathname, href)) return true;
  if (href === "/dashboard" && pathname.startsWith("/project")) return true;
  if (href === "/day" && pathname.startsWith("/manage/")) return true;
  return false;
}

function MenuTabProbe({ onTab }: { onTab: (tab: string) => void }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = pathname.startsWith("/accounting") ? params.get("tab") || "ghi" : "";
  useEffect(() => {
    onTab(tab);
  }, [onTab, tab]);
  return null;
}

function OpenProjectProbe({ onCode }: { onCode: (code: string) => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const code = projectOnScreen(pathname, searchParams.get("project"));
  useEffect(() => {
    onCode(code);
  }, [code, onCode]);
  return null;
}

function pathActive(pathname: string, href: string) {
  const path = href.split("?")[0];
  return pathname === path || pathname.startsWith(`${path}/`);
}

function itemOn(pathname: string, href: string, tab: string) {
  const [path, query] = href.split("?");
  if (!pathActive(pathname, path)) return false;
  if (path !== "/accounting" && path !== "/people") return !query;
  const fallback = path === "/people" ? "ho-so" : "ghi";
  const want = new URLSearchParams(query || "").get("tab") || fallback;
  return (tab || fallback) === want;
}

function groupHasActive(pathname: string, items: NavItem[]) {
  return items.some((item) => pathActive(pathname, item.href));
}

export function AppShell({
  title,
  backHref,
  children,
  wide = false,
}: {
  title: string;
  backHref?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [openProject, setOpenProject] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [navPinned, setNavPinned] = useState(false);
  const [navPeek, setNavPeek] = useState(false);
  const navOpen = navPinned || navPeek;
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [menuTab, setMenuTab] = useState("");
  const [role, setRole] = useState("");
  const [duties, setDuties] = useState<Duty[]>([]);
  const [accessReady, setAccessReady] = useState(false);
  const showHome = !accessReady || canOpenPath(role, duties, HOME_LINK.href);
  const groups = useMemo(() => {
    const seen = new Set<string>();
    return GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (seen.has(item.href)) return false;
        if (accessReady && !canOpenPath(role, duties, item.href)) return false;
        seen.add(item.href);
        return true;
      }),
    })).filter((group) => group.items.length > 0);
  }, [accessReady, duties, role]);
  const section = sectionFor(pathname);

  useEffect(() => {
    let cancelled = false;
    getJson("/api/auth/session")
      .then((entry) => entry.body as { app_role?: string; duties?: Duty[] })
      .then((data) => {
        if (!cancelled) {
          setRole(data.app_role || "");
          setDuties(Array.isArray(data.duties) ? data.duties : []);
          setAccessReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRole("");
          setDuties([]);
          setAccessReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      for (const g of groups) {
        if (groupHasActive(pathname, g.items)) next[g.label] = true;
        else if (next[g.label] === undefined) next[g.label] = g.label === "Thi công";
      }
      return next;
    });
  }, [pathname, groups]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const original = window.fetch.bind(window);
    const chip = document.createElement("div");
    chip.className = "press-chip";
    chip.setAttribute("role", "status");
    chip.hidden = true;
    document.body.appendChild(chip);
    let tracked = 0;
    let hideTimer = 0;
    function say(text: string) {
      chip.hidden = false;
      chip.textContent = text;
    }
    function hideSoon(ms: number) {
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        if (tracked === 0) chip.hidden = true;
      }, ms);
    }
    window.fetch = async (...args) => {
      const watching = !chip.hidden;
      if (watching) {
        tracked += 1;
        say("Đã nhận. Đang xử lý…");
      }
      try {
        return await original(...args);
      } finally {
        if (watching) {
          tracked -= 1;
          if (tracked <= 0) {
            tracked = 0;
            document.querySelectorAll("button.is-working").forEach((node) => node.classList.remove("is-working"));
            say("Đã xử lý");
            hideSoon(700);
          }
        }
      }
    };
    function onClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest("button");
      if (!button || button.disabled || button.hasAttribute("data-quiet") || button.closest("nav") || button.closest(".desk-tabs") || button.closest("[role=dialog]") || button.getAttribute("aria-expanded") != null || button.hasAttribute("data-file-trigger")) return;
      button.classList.add("is-working");
      say("Đã nhận");
      window.setTimeout(() => {
        if (tracked === 0) {
          document.querySelectorAll("button.is-working").forEach((node) => node.classList.remove("is-working"));
          hideSoon(400);
        }
      }, 0);
    }
    document.addEventListener("click", onClick, true);
    return () => {
      window.fetch = original;
      document.removeEventListener("click", onClick, true);
      chip.remove();
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setNavPinned(window.localStorage.getItem("h2q-nav") === "open"), 0);
    return () => window.clearTimeout(timer);
  }, []);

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
    warmShell();
    prefetchRoute(pathname, (path) => router.prefetch(path));
  }, [pathname, router]);

  const activeLabel = useMemo(() => {
    if (pathActive(pathname, RULES_LINK.href)) return RULES_LINK.label;
    if (pathActive(pathname, HOME_LINK.href)) return HOME_LINK.label;
    for (const g of groups) {
      const hit = g.items.find((item) => itemOn(pathname, item.href, menuTab));
      if (hit) return hit.label;
    }
    return title;
  }, [groups, menuTab, pathname, title]);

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

  function warmRoute(href: string) {
    prefetchRoute(href, (path) => router.prefetch(path));
  }

  function pinNav(next: boolean) {
    setNavPinned(next);
    window.localStorage.setItem("h2q-nav", next ? "open" : "shut");
  }

  return (
    <div className="min-h-dvh w-full lg:flex">
      <Suspense fallback={null}>
        <OpenProjectProbe onCode={setOpenProject} />
        <MenuTabProbe onTab={setMenuTab} />
      </Suspense>
      {navPinned ? <div className="hidden w-[calc(16rem+2.75rem)] shrink-0 lg:block" /> : null}
      <div
        className="fixed inset-y-0 left-0 z-30 hidden lg:block"
        onMouseEnter={() => setNavPeek(true)}
        onMouseLeave={() => setNavPeek(false)}
      >
        <aside className={`glass-bar absolute inset-y-0 left-11 flex w-64 flex-col border-r px-3 py-4 transition-transform duration-200 ${navOpen ? "translate-x-0" : "-translate-x-[calc(100%+2.75rem)]"}`}>
        <div className="mb-5 text-center">
          <img src="/h2q-logo.webp" alt="H2Q Cons" className="mx-auto h-auto w-36" />
          <BrandSlogan className="mt-0.5 text-[10px] font-semibold uppercase leading-snug tracking-[0.12em] text-[#475569]" />
          <button type="button" className="btn btn-ghost mt-2 min-h-11 w-full text-sm" onClick={() => pinNav(!navPinned)}>
            {navPinned ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
            {navPinned ? "Thu menu" : "Ghim menu"}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          <Link
            href={RULES_LINK.href}
            onMouseEnter={() => warmRoute(RULES_LINK.href)}
            onFocus={() => warmRoute(RULES_LINK.href)}
            className={`mb-1 flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium leading-snug transition-colors duration-200 ${
              pathActive(pathname, RULES_LINK.href)
                ? "bg-[#EA580C] text-[#111111]"
                : "text-slate-800 hover:bg-[#FFF7ED]"
            }`}
          >
            <BookMarked className="size-5 shrink-0" aria-hidden strokeWidth={1.75} />
            {RULES_LINK.label}
          </Link>
          {showHome ? (
            <Link
              href={HOME_LINK.href}
              onMouseEnter={() => warmRoute(HOME_LINK.href)}
              onFocus={() => warmRoute(HOME_LINK.href)}
              className={`mb-1 flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium leading-snug transition-colors duration-200 ${
                pathActive(pathname, HOME_LINK.href)
                  ? "bg-[#EA580C] text-[#111111]"
                  : "text-slate-800 hover:bg-[#FFF7ED]"
              }`}
            >
              <BarChart3 className="size-5 shrink-0" aria-hidden strokeWidth={1.75} />
              {HOME_LINK.label}
            </Link>
          ) : null}
          {groups.map((group) => {
            const open = openGroups[group.label] ?? false;
            const active = groupHasActive(pathname, group.items);
            return (
              <div key={group.label} className="mb-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label)}
                  className={`flex min-h-11 w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wide ${
                    active ? "text-[#9A3412]" : "text-slate-500"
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
                      const on = itemOn(pathname, item.href, menuTab);
                      return (
                        <Link
                          key={item.href}
                          href={screenHref(item.href, openProject)}
                          onMouseEnter={() => warmRoute(item.href)}
                          onFocus={() => warmRoute(item.href)}
                          onTouchStart={() => warmRoute(item.href)}
                          className={`flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium leading-snug transition-colors duration-200 ${
                            on
                              ? "bg-[#EA580C] text-[#111111]"
                              : "text-slate-800 hover:bg-[#FFF7ED]"
                          }`}
                        >
                          <Icon className="size-5 shrink-0" aria-hidden strokeWidth={1.75} />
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
        <button
          type="button"
          aria-label={navOpen ? "Thu menu" : "Mở menu"}
          aria-expanded={navOpen}
          onClick={() => pinNav(!navPinned)}
          className="glass-bar absolute top-1/2 left-0 flex h-28 w-11 -translate-y-1/2 items-center justify-center rounded-r-xl border text-xs font-semibold text-[#9A3412]"
        >
          <span className="[writing-mode:vertical-rl]">Menu</span>
        </button>
      </div>

      <div className={`flex min-h-full min-w-0 flex-1 flex-col ${navPinned ? "" : "lg:pl-11"}`}>
        {/* Mobile top bar only — desktop uses sidebar, no duplicate horizontal menu */}
        <header className="glass-bar sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] lg:hidden">
          <div className="flex min-h-14 w-full items-center gap-2 px-2 py-1.5">
            {backHref ? (
              <Link href={backHref} className="phone-tab flex size-11 items-center justify-center text-[#9A3412]" aria-label="Quay lại">
                <ArrowLeft className="size-6" aria-hidden strokeWidth={1.75} />
              </Link>
            ) : (
              <img src="/h2q-mark.webp" alt="" className="size-9 shrink-0 object-contain" />
            )}
            <div className="min-w-0 flex-1">
              {backHref ? null : (
                <BrandSlogan className="line-clamp-2 text-xs font-semibold uppercase leading-tight tracking-[0.06em] text-[#475569]" />
              )}
              <h1 className="line-clamp-2 text-lg font-semibold leading-tight text-slate-950">{title || activeLabel}</h1>
            </div>
            <form onSubmit={onLogout}>
              <button
                type="submit"
                disabled={busy}
                className="phone-tab flex size-11 items-center justify-center text-slate-600"
                aria-label="Đăng xuất"
              >
                <LogOut className="size-5" aria-hidden strokeWidth={1.75} />
              </button>
            </form>
          </div>
        </header>

        <main
          className={`w-full min-w-0 flex-1 px-3 py-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] ${wide && pathname === "/schedule" ? "lg:px-4" : "lg:px-8"} lg:!pr-16 lg:pb-8 ${pathname === "/attendance" ? "pr-3" : "pr-12"}`}
        >
          {error ? (
            <div className="mb-4">
              <ErrorBanner message={error} />
            </div>
          ) : null}

          {backHref ? (
            <header className="page-head hidden lg:block">
              <Link
                href={backHref}
                className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[#9A3412] hover:text-[#7C2D12]"
              >
                <ArrowLeft className="size-3.5" />
                Quay lại
              </Link>
            </header>
          ) : null}

          {accessReady && !canOpenPath(role, duties, pathname) ? (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-slate-800">Bạn không có quyền vào phần này. Menu chỉ hiện việc được giao.</p>
          ) : (
            <>
              {section && !openProject ? (
                <nav className="phone-chips mb-4 flex flex-wrap gap-2" aria-label="Trong mục này">
                  {section.links.filter((link) => canOpenPath(role, duties, link.href)).map((link) => {
                    const on = link.href === "/manage" ? pathname.startsWith("/manage") : pathActive(pathname, link.href);
                    return (
                      <Link
                        key={link.href}
                        href={screenHref(link.href, openProject)}
                        onMouseEnter={() => warmRoute(link.href)}
                        onFocus={() => warmRoute(link.href)}
                        className={`inline-flex min-h-11 max-w-full items-center rounded-2xl px-3 text-sm font-semibold break-words ${
                          on ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-800 ring-1 ring-[#E2E8F0]"
                        }`}
                      >
                        {link.label}
                      </Link>
                    );
                  })}
                </nav>
              ) : null}
              {children}
            </>
          )}
        </main>

        <nav className="phone-bar glass-bar fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Điều hướng chính">
          <div className="flex min-h-16 w-full items-stretch">
            {PHONE_TABS.filter((item) => !accessReady || canOpenPath(role, duties, item.href)).map((item) => {
              const Icon = item.icon;
              const active = phoneTabOn(pathname, item.href);
              const short = item.href === "/dashboard" ? "Quản lý" : item.href === "/day" ? "Ngày" : item.href === "/overview" ? "Tổng" : item.href === "/attendance" ? "Chấm" : item.label;
              return (
                <Link
                  key={item.href}
                  href={item.href === "/dashboard" ? screenHref("/dashboard", openProject) : item.href}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  onTouchStart={() => warmRoute(item.href)}
                  className={`phone-tab flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-xs font-semibold ${
                    active ? "text-[#9A3412]" : "text-slate-600"
                  }`}
                >
                  <Icon className="size-6" aria-hidden strokeWidth={1.75} />
                  <span className="max-w-full truncate">{short}</span>
                </Link>
              );
            })}
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="phone-menu"
              onClick={() => setMenuOpen(true)}
              className={`phone-tab flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-xs font-semibold ${
                menuOpen || !PHONE_TABS.some((item) => phoneTabOn(pathname, item.href))
                  ? "text-[#9A3412]"
                  : "text-slate-600"
              }`}
            >
              <Menu className="size-6" aria-hidden strokeWidth={1.75} />
              <span className="max-w-full truncate">Thêm</span>
            </button>
          </div>
        </nav>

        {menuOpen ? (
          <div className="fixed inset-0 z-30 lg:hidden">
            <button type="button" className="absolute inset-0 bg-slate-950/40" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />
            <div id="phone-menu" role="dialog" aria-modal="true" aria-label="Mục khác" className="glass-bar absolute inset-x-0 bottom-0 flex max-h-[min(85dvh,40rem)] flex-col rounded-t-3xl pb-[env(safe-area-inset-bottom)]">
            <div className="relative flex h-14 shrink-0 items-center justify-center px-4">
              <span className="absolute top-2 h-1.5 w-10 rounded-full bg-slate-300" aria-hidden />
              <p className="text-base font-semibold text-slate-950">Mục khác</p>
              <button type="button" className="phone-tab absolute right-2 flex h-11 items-center px-3 text-sm font-semibold text-[#9A3412]" onClick={() => setMenuOpen(false)}>
                Đóng
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2">
              <Link
                href={RULES_LINK.href}
                onClick={() => setMenuOpen(false)}
                onTouchStart={() => warmRoute(RULES_LINK.href)}
                className={`mb-3 flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-medium ${
                  pathActive(pathname, RULES_LINK.href) ? "bg-[#EA580C] text-[#111111]" : "text-slate-800 active:bg-[#FFF7ED]"
                }`}
              >
                <BookMarked className="size-5 shrink-0" aria-hidden strokeWidth={1.75} />
                {RULES_LINK.label}
              </Link>
              {showHome ? (
                <Link
                  href={HOME_LINK.href}
                  onClick={() => setMenuOpen(false)}
                  onTouchStart={() => warmRoute(HOME_LINK.href)}
                  className={`mb-3 flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-medium ${
                    pathActive(pathname, HOME_LINK.href) ? "bg-[#EA580C] text-[#111111]" : "text-slate-800 active:bg-[#FFF7ED]"
                  }`}
                >
                  <BarChart3 className="size-5 shrink-0" aria-hidden strokeWidth={1.75} />
                  {HOME_LINK.label}
                </Link>
              ) : null}
              {groups.map((group) => (
                <section key={group.label} className="mb-4">
                  <p className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-slate-500">{group.label}</p>
                  <div className="mt-1 space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const on = itemOn(pathname, item.href, menuTab);
                      return (
                        <Link
                          key={item.href}
                          href={screenHref(item.href, openProject)}
                          onClick={() => setMenuOpen(false)}
                          onTouchStart={() => warmRoute(item.href)}
                          className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-medium ${
                            on ? "bg-[#EA580C] text-[#111111]" : "text-slate-800 active:bg-[#FFF7ED]"
                          }`}
                        >
                          <Icon className="size-5 shrink-0" aria-hidden strokeWidth={1.75} />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
            </div>
          </div>
        ) : null}
      </div>
      {pathname === "/attendance" ? null : <ProjectRail code={openProject} />}
    </div>
  );
}
