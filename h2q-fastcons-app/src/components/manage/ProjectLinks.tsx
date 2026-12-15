import Link from "next/link";

export const PROJECT_JOBS: { label: string; path: string; href: (code: string) => string }[] = [
  { label: "Công trình", path: "/dashboard", href: (code) => `/dashboard?project=${encodeURIComponent(code)}` },
  { label: "Ngày công trường", path: "/project", href: (code) => `/project/${encodeURIComponent(code)}/diary` },
  { label: "Sổ", path: "/manage", href: (code) => `/manage/${encodeURIComponent(code)}` },
  { label: "Dự toán", path: "/estimate", href: (code) => `/estimate?project=${encodeURIComponent(code)}` },
  { label: "Báo giá", path: "/client-quote", href: (code) => `/client-quote?project=${encodeURIComponent(code)}` },
  { label: "Báo cáo", path: "/reports", href: (code) => `/reports?project=${encodeURIComponent(code)}` },
  { label: "Kho", path: "/stock", href: (code) => `/stock?project=${encodeURIComponent(code)}` },
];

export function ProjectLinks({ code, pathname, jobs = PROJECT_JOBS }: { code: string; pathname: string; jobs?: typeof PROJECT_JOBS }) {
  if (!jobs.length) return null;
  return (
    <nav
      className="desk-tabs sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 mb-4 lg:top-0"
      aria-label="Cửa sổ của công trình"
    >
      {jobs.map((item) => {
        const on = pathname === item.path || pathname.startsWith(`${item.path}/`);
        return (
          <Link key={item.path} href={item.href(code)} aria-current={on ? "page" : undefined} className={on ? "is-on" : ""}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
