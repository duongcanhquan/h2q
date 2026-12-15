"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Slice = { label: string; count: number };
type ProgressRow = { code: string; name: string; customer: string; percent: number; pending: number };
type LateRow = { project: string; name: string; task: string; days: number };
type PendingRow = { project: string; name: string; count: number };
type Board = {
  company: boolean;
  viewer: { full_name: string; email: string; role: string; duties: string[]; opensProjects: boolean };
  mine: {
    linked: boolean;
    month: string;
    projects: { code: string; name: string }[];
    present: number;
    absent: number;
    late: number;
    overtimeMinutes: number;
    unconfirmed: number;
    ready: boolean;
  };
  cards: { sites: number; openSites: number; pendingSlips: number; lateTasks: number };
  statuses: Slice[];
  progress: ProgressRow[];
  progressMore: number;
  late: LateRow[];
  lateMore: number;
  pending: PendingRow[];
  field: Slice[];
  attendance: { present: number; late: number; overtime: number; absent: number } | null;
  roster: { admins: number; people: number; unassigned: number; duties: Slice[] } | null;
  money: { open: number; net: number } | null;
};

const TONE: Record<string, string> = {
  "Đang thi công": "bg-blue-600",
  "Tạm dừng": "bg-amber-500",
  "Hoàn thành": "bg-emerald-600",
  "Đã hủy": "bg-slate-400",
};

export function SystemBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch("/api/admin/overview", { credentials: "include" })
        .then((response) => response.json().then((body) => ({ ok: response.ok, body })))
        .then(({ ok, body }) => {
          if (!ok) {
            setMessage(body.message || "Không tải được bảng điều khiển.");
            return;
          }
          setBoard(body as Board);
          setMessage("");
        })
        .catch(() => setMessage("Không tải được bảng điều khiển."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (message) return <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p>;
  if (!board) return <p className="text-sm text-slate-600">Đang lấy số của tài khoản này…</p>;

  const cards = [
    ["Công trình", board.cards.sites, "Tất cả trạng thái"],
    ["Đang thi công", board.cards.openSites, "Công trình còn mở"],
    ["Phiếu chờ duyệt", board.cards.pendingSlips, "Khối lượng đã gửi"],
    ["Hạng mục trễ", board.cards.lateTasks, "Quá ngày kế hoạch"],
  ] as const;
  const statusMax = Math.max(1, ...board.statuses.map((item) => item.count));
  const fieldMax = Math.max(1, ...board.field.map((item) => item.count));

  const overtimeHours = Math.floor(board.mine.overtimeMinutes / 60);
  const overtimeRemain = board.mine.overtimeMinutes % 60;
  const moneyText = new Intl.NumberFormat("vi-VN").format(board.money?.net || 0);

  return (
    <div className="space-y-4">
      <section className="grid gap-3 lg:grid-cols-3">
        <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-950">Nhân sự của tôi</h2>
          <p className="mt-1 text-sm text-slate-700">{board.viewer.full_name}</p>
          <p className="text-sm text-slate-500">{board.viewer.email}</p>
          <p className="mt-2 text-sm text-slate-700">{board.viewer.duties.join(", ") || "Chưa được giao việc"}</p>
          {board.mine.ready ? (
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 px-3 py-2"><dt className="text-slate-600">Có mặt tháng này</dt><dd className="text-2xl font-semibold text-slate-950">{board.mine.present}</dd></div>
              <div className="rounded-xl bg-slate-50 px-3 py-2"><dt className="text-slate-600">Vắng</dt><dd className="text-2xl font-semibold text-slate-950">{board.mine.absent}</dd></div>
              <div className="rounded-xl bg-amber-50 px-3 py-2"><dt className="text-amber-800">Vào muộn</dt><dd className="text-2xl font-semibold text-amber-950">{board.mine.late}</dd></div>
              <div className="rounded-xl bg-blue-50 px-3 py-2"><dt className="text-blue-800">Tăng ca</dt><dd className="text-2xl font-semibold text-blue-950">{overtimeHours}g{overtimeRemain ? `${overtimeRemain}p` : ""}</dd></div>
            </dl>
          ) : (
            <p className="mt-3 text-sm text-slate-600">Chưa đọc được giờ công của tháng này.</p>
          )}
          {board.mine.linked ? (
            <p className="mt-2 text-sm text-slate-500">{board.mine.unconfirmed} ngày có mặt chưa được kiểm soát xác nhận.</p>
          ) : (
            <p className="mt-2 text-sm text-slate-500">Chưa gắn hồ sơ này với người trong Điều hành đội, nên chưa có giờ công cá nhân.</p>
          )}
          <p className="mt-2 text-sm">
            <Link href="/account" className="font-medium text-[#9A3412] hover:underline">Sửa ảnh, họ tên và mật khẩu</Link>
          </p>
        </article>
        <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-base font-semibold text-slate-950">{board.company ? "Công trình toàn công ty" : "Công trình được phân công"}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {board.mine.projects.length === 0 ? <li className="text-slate-500">Chưa có công trình trong phạm vi này.</li> : null}
            {board.mine.projects.slice(0, 8).map((site) => (
              <li key={site.code}>
                {board.viewer.opensProjects ? (
                  <Link href={`/dashboard?project=${encodeURIComponent(site.code)}`} className="font-semibold text-slate-950 hover:underline">{site.name}</Link>
                ) : (
                  <span className="font-semibold text-slate-950">{site.name}</span>
                )}
                <span className="ml-2 text-slate-500">{site.code}</span>
              </li>
            ))}
          </ul>
          {board.mine.projects.length > 8 ? <p className="mt-2 text-sm text-slate-500">Còn {board.mine.projects.length - 8} công trình trong mục Công trình.</p> : null}
        </article>
      </section>

      {board.roster ? (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-base font-semibold text-slate-950">Nhân sự toàn công ty</h2>
          <p className="mt-1 text-sm text-slate-600">{board.roster.people} tài khoản, trong đó {board.roster.admins} admin. {board.roster.unassigned} tài khoản thường chưa được phân công công trình.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {board.roster.duties.map((item) => (
              <li key={item.label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-700">{item.label}</span>
                <span className="font-semibold text-slate-950">{item.count}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {board.money ? (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-base font-semibold text-slate-950">{board.company ? "Hồ sơ thanh toán toàn công ty" : "Hồ sơ thanh toán công trình được giao"}</h2>
          <p className="mt-2 text-sm text-slate-700">{board.money.open} hồ sơ đang nháp hoặc đã trình, tổng thực nhận {moneyText} đ.</p>
          <p className="mt-1 text-sm"><Link href="/payments" className="font-medium text-[#9A3412] hover:underline">Mở thanh toán</Link></p>
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, hint]) => (
          <article key={label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-sm text-slate-600">{label}</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">{value}</p>
            <p className="mt-1 text-sm text-slate-500">{hint}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-3 lg:grid-cols-5">
        <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 lg:col-span-3">
          <h2 className="text-base font-semibold text-slate-950">{board.company ? "Tiến độ các công trình đang làm" : "Tiến độ công trình được phân công"}</h2>
          <p className="mt-1 text-sm text-slate-600">Phần trăm là khối lượng đã duyệt trên khối lượng kế hoạch. Công trình chậm đứng trên.</p>
          <ul className="mt-4 space-y-3">
            {board.progress.length === 0 ? <li className="text-sm text-slate-500">Chưa có công trình đang thi công.</li> : null}
            {board.progress.map((row) => (
              <li key={row.code}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  {board.viewer.opensProjects ? (
                    <Link href={`/dashboard?project=${encodeURIComponent(row.code)}`} className="min-w-0 font-semibold break-words text-slate-950 hover:underline">
                      {row.name}
                      <span className="ml-2 font-normal text-slate-500">{row.code}{row.customer ? ` · ${row.customer}` : ""}</span>
                    </Link>
                  ) : (
                    <span className="min-w-0 font-semibold break-words text-slate-950">
                      {row.name}
                      <span className="ml-2 font-normal text-slate-500">{row.code}{row.customer ? ` · ${row.customer}` : ""}</span>
                    </span>
                  )}
                  <span className="shrink-0 font-semibold text-slate-900">{row.percent}%</span>
                </div>
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-[#EA580C]" style={{ width: `${Math.max(0, Math.min(100, row.percent))}%` }} />
                </div>
                {row.pending > 0 ? <p className="mt-1 text-xs text-amber-800">{row.pending} phiếu chờ duyệt</p> : null}
              </li>
            ))}
          </ul>
          {board.progressMore > 0 ? <p className="mt-3 text-sm text-slate-500">Còn {board.progressMore} công trình nữa trong danh sách Công trình.</p> : null}
        </article>

        <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-950">Trạng thái công trình</h2>
          <ul className="mt-4 space-y-3">
            {board.statuses.map((item) => (
              <li key={item.label}>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-700">{item.label}</span>
                  <span className="font-semibold text-slate-950">{item.count}</span>
                </div>
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${TONE[item.label] || "bg-slate-500"}`} style={{ width: `${Math.round((item.count / statusMax) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <h3 className="mt-6 text-sm font-semibold text-slate-950">Thực địa</h3>
          <ul className="mt-2 space-y-2">
            {board.field.length === 0 ? <li className="text-sm text-slate-500">Chưa có gói thực địa.</li> : null}
            {board.field.map((item) => (
              <li key={item.label} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-700">{item.label}</span>
                <span className="font-semibold text-slate-950">{item.count}</span>
                <span className="h-2 w-16 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full bg-[#0F172A]" style={{ width: `${Math.round((item.count / fieldMax) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="grid gap-3 lg:grid-cols-3">
        <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-base font-semibold text-slate-950">Hạng mục trễ</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {board.late.length === 0 ? <li className="text-slate-500">Không có hạng mục quá ngày kế hoạch.</li> : null}
            {board.late.map((row) => (
              <li key={`${row.project}-${row.task}-${row.days}`} className="rounded-xl bg-red-50 px-3 py-2 text-red-950">
                <b className="block">{row.task}</b>
                <span>{row.project} · {row.name} · trễ {row.days} ngày</span>
              </li>
            ))}
            {board.lateMore > 0 ? <li className="text-slate-500">Còn {board.lateMore} hạng mục trễ nữa.</li> : null}
          </ul>
        </article>
        <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-base font-semibold text-slate-950">Phiếu đang chờ</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {board.pending.length === 0 ? <li className="text-slate-500">Không có phiếu khối lượng chờ duyệt.</li> : null}
            {board.pending.map((row) => (
              <li key={row.project} className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 px-3 py-2">
                <span className="min-w-0">
                  <b className="block break-words text-slate-950">{row.name}</b>
                  <span className="text-slate-600">{row.project}</span>
                </span>
                <span className="shrink-0 text-lg font-semibold text-amber-950">{row.count}</span>
              </li>
            ))}
          </ul>
        </article>
        <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-base font-semibold text-slate-950">{board.company ? "Chấm công hôm nay" : "Chấm công hôm nay trên công trình của tôi"}</h2>
          {board.attendance ? (
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-slate-50 px-3 py-2"><dt className="text-slate-600">Có mặt</dt><dd className="text-2xl font-semibold text-slate-950">{board.attendance.present}</dd></div>
              <div className="rounded-xl bg-slate-50 px-3 py-2"><dt className="text-slate-600">Vắng</dt><dd className="text-2xl font-semibold text-slate-950">{board.attendance.absent}</dd></div>
              <div className="rounded-xl bg-amber-50 px-3 py-2"><dt className="text-amber-800">Vào muộn</dt><dd className="text-2xl font-semibold text-amber-950">{board.attendance.late}</dd></div>
              <div className="rounded-xl bg-blue-50 px-3 py-2"><dt className="text-blue-800">Có tăng ca</dt><dd className="text-2xl font-semibold text-blue-950">{board.attendance.overtime}</dd></div>
            </dl>
          ) : (
            <p className="mt-3 text-sm text-slate-600">Chưa có cột giờ công. Chạy file SQL chấm công rồi tải lại.</p>
          )}
          <p className="mt-3 text-sm text-slate-500">Số này là người được chấm trên công trình, không phải hồ sơ cá nhân ở trên.</p>
        </article>
      </section>
    </div>
  );
}
