import Link from "next/link";

const LINKS: { label: string; href: (code: string) => string }[] = [
  { label: "Nhật ký", href: (code) => `/project/${code}/diary` },
  { label: "Phiếu hiện trường", href: (code) => `/project/${code}/report` },
  { label: "Dự toán", href: (code) => `/estimate?project=${code}` },
  { label: "Tiến độ", href: (code) => `/schedule?project=${code}` },
  { label: "Chấm công", href: (code) => `/attendance?project=${code}` },
  { label: "Thanh toán", href: (code) => `/payments?project=${code}` },
  { label: "Báo cáo", href: (code) => `/cost?project=${code}` },
  { label: "Phát sinh", href: (code) => `/changes?project=${code}` },
  { label: "Giao thầu", href: (code) => `/contracts?project=${code}` },
  { label: "Gói việc", href: (code) => `/packages?project=${code}` },
  { label: "Điều hành đội", href: (code) => `/control?project=${code}` },
  { label: "Kho", href: () => "/stock" },
  { label: "Sổ quỹ", href: (code) => `/cash?book=${code}` },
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
