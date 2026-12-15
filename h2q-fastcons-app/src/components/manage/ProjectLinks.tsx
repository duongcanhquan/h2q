import Link from "next/link";

const LINKS: { label: string; href: (code: string) => string }[] = [
  { label: "Ngày công trường", href: (code) => `/project/${code}/diary` },
  { label: "Dự toán", href: (code) => `/estimate?project=${code}` },
  { label: "Báo cáo", href: (code) => `/reports?project=${code}` },
  { label: "Kho", href: () => "/stock" },
];

export function ProjectLinks({ code }: { code: string }) {
  const project = encodeURIComponent(code);
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Việc của công trình">
      {LINKS.map((item) => (
        <Link key={item.label} href={item.href(project)} className="btn btn-secondary text-sm">
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
