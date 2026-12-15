import Link from "next/link";

const LINKS: { label: string; href: (code: string) => string }[] = [
  { label: "Công trình", href: (code) => `/dashboard?project=${encodeURIComponent(code)}` },
  { label: "Ngày công trường", href: (code) => `/project/${encodeURIComponent(code)}/diary?from=manage` },
  { label: "Dự toán", href: (code) => `/estimate?project=${encodeURIComponent(code)}` },
  { label: "Báo cáo", href: (code) => `/reports?project=${encodeURIComponent(code)}` },
  { label: "Kho", href: () => "/stock" },
];

export function ProjectLinks({ code }: { code: string }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Việc của công trình">
      {LINKS.map((item) => (
        <Link key={item.label} href={item.href(code)} className="btn btn-secondary text-sm">
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
