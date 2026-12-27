"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { getJson, peek } from "@/lib/api/cache";
import { companyProgress } from "@/lib/construction/chart-series";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { RankBars } from "@/components/ui/charts";

type Slice = { label: string; count: number };
type Work = { code: string; name: string; customer: string; status: string; percent: number; pending: number };
type LateRow = { project: string; name: string; task: string; days: number };
type PendingRow = { project: string; name: string; count: number };
type Board = {
  company: boolean;
  viewer: { full_name: string; role: string; duties: string[]; opensProjects: boolean; avatar: string };
  works: Work[];
  mine: { linked: boolean; present: number; absent: number; late: number; overtimeMinutes: number };
  cards: { sites: number; openSites: number; pendingSlips: number; lateTasks: number };
  statuses: Slice[];
  late: LateRow[];
  pending: PendingRow[];
  field: Slice[];
  attendance: { present: number; late: number; overtime: number; absent: number } | null;
  roster: { admins: number; people: number; unassigned: number; duties: Slice[] } | null;
  money: { open: number; net: number } | null;
};

const STATUS_COLOR: Record<string, string> = {
  "Đang thi công": "#EA580C",
  "Tạm dừng": "#D97706",
  "Hoàn thành": "#0F766E",
  "Đã hủy": "#94A3B8",
};

const RANK: Record<string, number> = {
  "Đang thi công": 0,
  "Tạm dừng": 1,
  "Hoàn thành": 2,
  "Đã hủy": 3,
};

export function SystemBoard() {
  const [board, setBoard] = useState<Board | null>(() => {
    const hit = peek("/api/admin/overview");
    return hit && hit.status >= 200 && hit.status < 300 ? hit.body as Board : null;
  });
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    void getJson("/api/admin/overview")
      .then(({ ok, body }) => {
        const data = (body || {}) as Board & { message?: string };
        if (!ok) {
          setMessage(data.message || "Không tải được bảng điều khiển.");
          return;
        }
        setBoard(data);
      })
      .catch(() => setMessage("Không tải được bảng điều khiển."));
  }, []);

  const works = useMemo(() => {
    const text = foldSearch(query);
    const rows = board?.works || [];
    const filtered = text
      ? rows.filter((row) => foldSearch(`${row.name} ${row.code} ${row.customer}`).includes(text))
      : rows.filter((row) => row.status !== "Đã hủy");
    return [...filtered].sort((a, b) => (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) || a.percent - b.percent);
  }, [board, query]);

  if (message) return <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p>;
  if (!board) return <p className="text-sm text-slate-600">Đang lấy số…</p>;

  const href = (code: string) => {
    if (board.viewer.opensProjects) return `/dashboard?project=${encodeURIComponent(code)}`;
    if (board.money) return `/payments?project=${encodeURIComponent(code)}`;
    if (board.company) return `/manage/${encodeURIComponent(code)}?tab=bao-cao`;
    return "/dashboard";
  };
  const moneyText = new Intl.NumberFormat("vi-VN").format(board.money?.net || 0);
  const rollup = companyProgress(board.works);
  const doing = works.filter((work) => work.status === "Đang thi công").slice(0, 8);
  const hours = Math.floor(board.mine.overtimeMinutes / 60);
  const minutes = board.mine.overtimeMinutes % 60;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/account" className="flex min-w-0 items-center gap-3">
          {board.viewer.avatar ? (
            <img src={board.viewer.avatar} alt="" className="size-12 rounded-full object-cover ring-1 ring-slate-200" />
          ) : (
            <span className="grid size-12 place-items-center rounded-full bg-[#EA580C] text-lg font-semibold text-[#111111]">
              {(board.viewer.full_name || "?").slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold text-slate-950">{board.viewer.full_name}</span>
            <span className="block text-xs text-slate-500">{board.company ? "Toàn công ty" : board.viewer.duties[0] || "Cá nhân"}</span>
          </span>
        </Link>
        <label className="ml-auto flex min-h-11 w-full max-w-sm items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200">
          <Search className="size-4 text-slate-500" aria-hidden />
          <input className="min-h-11 w-full bg-transparent text-sm outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm công trình" aria-label="Tìm công trình" />
        </label>
      </div>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile href="/dashboard" label="Quản lý công trình" value={board.cards.sites} />
        <Tile href="/dashboard" label="Đang làm" value={board.cards.openSites} />
        <Tile href={board.company || board.viewer.duties.some((duty) => duty.startsWith("Kiểm soát")) ? "/approvals" : "/dashboard"} label="Số chờ" value={board.cards.pendingSlips} />
        <Tile href="/dashboard" label="Trễ" value={board.cards.lateTasks} />
      </section>

      <section className="grid gap-3 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <article className="rounded-2xl bg-[#0F172A] p-4 text-white">
          <p className="text-xs font-semibold tracking-wide text-slate-300 uppercase">Tiến độ đang mở</p>
          <p className="mt-2 text-4xl font-semibold">{rollup.open ? `${rollup.average}%` : "—"}</p>
          <ul className="mt-3 space-y-1 text-sm text-slate-300">
            <li>{rollup.open} công trình đang thi công hoặc tạm dừng</li>
            <li>{rollup.done} công trình đã xong</li>
            <li>{board.cards.lateTasks} hạng mục trễ</li>
          </ul>
        </article>
        <RankBars
          title="Tiến độ hạng mục"
          empty="Chưa có công trình đang thi công."
          rows={doing.map((work) => ({
            id: work.code,
            label: work.name,
            value: work.percent,
            tone: work.percent >= 100 ? "done" : "doing",
          }))}
        />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {works.length === 0 ? <p className="text-sm text-slate-500">Không có công trình trong phạm vi này.</p> : null}
        {(query.trim() ? works : works.slice(0, 9)).map((work) => (
          <Link key={work.code} href={href(work.code)} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-base font-semibold text-slate-950">{work.name}</p>
              {work.pending > 0 ? <span className="shrink-0 rounded-full bg-[#EA580C] px-2 py-0.5 text-xs font-semibold text-[#111111]">{work.pending}</span> : null}
            </div>
            <p className="mt-1 truncate text-sm text-slate-600">{work.customer || "Chưa có khách"}</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">{work.status}</span>
              <span className="text-xs font-semibold text-slate-500">{work.percent}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, work.percent))}%`, background: work.percent >= 100 ? "#0F766E" : "#EA580C" }} />
            </div>
          </Link>
        ))}
      </section>

      <section className="grid gap-3 lg:grid-cols-3">
        <Chart title="Trạng thái">
          <Donut slices={board.statuses.map((item) => ({ label: item.label, count: item.count, color: STATUS_COLOR[item.label] || "#334155" }))} />
        </Chart>
        {board.attendance ? (
          <Chart title="Công hôm nay">
            <Bars rows={[
              ["Có mặt", board.attendance.present, "#0F766E"],
              ["Vắng", board.attendance.absent, "#94A3B8"],
              ["Muộn", board.attendance.late, "#D97706"],
              ["Làm thêm", board.attendance.overtime, "#EA580C"],
            ]} />
          </Chart>
        ) : board.mine.linked ? (
          <Chart title="Giờ của tôi">
            <Bars rows={[
              ["Có mặt", board.mine.present, "#0F766E"],
              ["Vắng", board.mine.absent, "#94A3B8"],
              ["Muộn", board.mine.late, "#D97706"],
              ["Làm thêm", hours + (minutes ? 1 : 0), "#EA580C"],
            ]} />
          </Chart>
        ) : null}
        {board.money ? (
          <Link href="/payments" className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Thanh toán</p>
            <p className="mt-3 text-3xl font-semibold text-slate-950">{board.money.open}</p>
            <p className="mt-1 text-sm text-slate-600">{moneyText} đ</p>
          </Link>
        ) : null}
        {board.roster ? (
          <Chart title="Nhân sự">
            <Bars rows={board.roster.duties.map((item) => [item.label, item.count, "#0F172A"])} />
            <p className="mt-2 text-xs text-slate-500">{board.roster.people} tài khoản · {board.roster.unassigned} chưa giao công trình</p>
          </Chart>
        ) : null}
        {board.company && board.field.length > 0 ? (
          <Chart title="Thực địa">
            <Bars rows={board.field.map((item) => [item.label, item.count, "#9A3412"])} />
          </Chart>
        ) : null}
      </section>

      {board.late.length > 0 || board.pending.length > 0 ? (
        <section className="grid gap-3 lg:grid-cols-2">
          {board.late.length > 0 ? (
            <ul className="list-rows rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              {board.late.slice(0, 5).map((row) => (
                <li key={`${row.project}-${row.task}`}>
                  <Link href={href(row.project)} className="flex min-h-11 items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold text-slate-950">{row.task}</span>
                    <span className="shrink-0 text-red-700">{row.days} ngày</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {board.pending.length > 0 ? (
            <ul className="list-rows rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              {board.pending.slice(0, 5).map((row) => (
                <li key={row.project}>
                  <Link href={href(row.project)} className="flex min-h-11 items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold text-slate-950">{row.name}</span>
                    <span className="shrink-0 text-[#9A3412]">{row.count} phiếu</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function Tile({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link href={href} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <p className="text-3xl font-semibold tracking-tight text-slate-950">{value}</p>
      <p className="text-sm text-slate-600">{label}</p>
    </Link>
  );
}

function Chart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="section-title">{title}</h2>
      <div className="mt-3">{children}</div>
    </article>
  );
}

function Donut({ slices }: { slices: { label: string; count: number; color: string }[] }) {
  const total = slices.reduce((sum, item) => sum + item.count, 0) || 1;
  const stops = slices.filter((item) => item.count > 0).reduce<{ cursor: number; parts: string[] }>((acc, item) => {
    const start = acc.cursor;
    const cursor = start + (item.count / total) * 100;
    return { cursor, parts: [...acc.parts, `${item.color} ${start}% ${cursor}%`] };
  }, { cursor: 0, parts: [] }).parts;
  const paint = stops.length ? `conic-gradient(${stops.join(",")})` : "#E2E8F0";
  return (
    <div className="flex items-center gap-4">
      <div className="grid size-28 shrink-0 place-items-center rounded-full" style={{ background: paint }}>
        <span className="grid size-16 place-items-center rounded-full bg-white text-lg font-semibold text-slate-950">{slices.reduce((sum, item) => sum + item.count, 0)}</span>
      </div>
      <ul className="list-rows min-w-0 space-y-1 text-sm">
        {slices.map((item) => (
          <li key={item.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: item.color }} />
            <span className="truncate text-slate-700">{item.label}</span>
            <span className="ml-auto font-semibold text-slate-950">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bars({ rows }: { rows: [string, number, string][] }) {
  const max = Math.max(1, ...rows.map((row) => row[1]));
  return (
    <ul className="list-rows space-y-2">
      {rows.map(([label, count, color]) => (
        <li key={label}>
          <div className="flex justify-between text-sm">
            <span className="truncate text-slate-700">{label}</span>
            <span className="font-semibold text-slate-950">{count}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full" style={{ width: `${Math.round((count / max) * 100)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
