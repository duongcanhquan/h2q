"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookMarked,
  ChevronDown,
  Download,
  Flame,
  HardHat,
  Landmark,
  List,
  Recycle,
  Search,
  Shield,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";
import { CATALOG_NOTES, DISASTERS, GLOSSARY, GROUPS, REPEAT_RULES, VIOLATIONS } from "@/lib/rules/catalog";
import { filesForTab } from "@/lib/rules/files";
import { MEIKO_SECTIONS, MISSING_DOCS, RULE_TABS, type RuleTabId } from "@/lib/rules/meiko";
import { searchJumpId, searchRules } from "@/lib/rules/search";
import { tocForTab } from "@/lib/rules/toc";
import { RuleArt } from "@/components/rules/RuleArt";
import { RuleCards, ScoreMeters } from "@/components/rules/RuleCards";
import { RuleMotion } from "@/components/rules/RuleMotion";

const TAB_ICON: Record<RuleTabId, typeof Shield> = {
  vao: Landmark,
  "noi-quy": Shield,
  the: BookMarked,
  "giay-phep": Wrench,
  lua: Flame,
  "tren-cao": HardHat,
  "chat-thai": Recycle,
  kho: Warehouse,
  "su-co": AlertTriangle,
  loi: Search,
};

const REMEMBER: Record<RuleTabId, { title: string; text: string; icon: typeof Shield }[]> = {
  vao: [
    { title: "Có thẻ mới vào", text: "NT1, NT2, khách, ứng viên, tạm. Mất thẻ phạt 100.000 đồng.", icon: Landmark },
    { title: "Đào tạo rồi mới làm", text: "Tem hoàn thành đào tạo dán trước mũ, đổi theo quý.", icon: HardHat },
    { title: "22 bước thi công", text: "Từ đề án đến thanh toán. Giấy phép treo tại hiện trường.", icon: List },
  ],
  "noi-quy": [
    { title: "18 điều chung", text: "Đeo thẻ, đúng khu, 5S, cấm rượu, cấm điện thoại khi lái xe.", icon: Shield },
    { title: "H2Q là nhà thầu CT", text: "Thi công xây dựng phải xin giấy phép Z4517.", icon: Wrench },
    { title: "Điểm chấm theo MTE", text: "Thẻ SS vẫn phải đọc. Sổ điểm H2Q lấy Excel MTE.", icon: BookMarked },
  ],
  the: [
    { title: "Lấy mức nặng nhất", text: "Ngày, tuần, tháng. Một mức đỏ là thẻ đỏ.", icon: AlertTriangle },
    { title: "Tái phạm 30 ngày", text: "Lần 2 nhân 1,2. Lần 3 trở đi nhân 1,5.", icon: BookMarked },
    { title: "3 lỗi 15 điểm", text: "Trong một ngày là thẻ đỏ, dừng toàn gói.", icon: Shield },
  ],
  "giay-phep": [
    { title: "Nộp trước khi làm", text: "Z2703-01/02/03 và hồ sơ ATVSLĐ trước 1 ngày làm việc.", icon: Wrench },
    { title: "Họp 8h15", text: "Mỗi sáng tại văn phòng QLTC nắm tiến độ.", icon: Landmark },
    { title: "Đổi thì đăng ký lại", text: "Thêm người, thêm máy phải bổ sung giấy.", icon: List },
  ],
  lua: [
    { title: "Trước 16:00 hôm trước", text: "Nộp giấy xin lửa. Hiện trường phải có giấy đỏ.", icon: Flame },
    { title: "2 bình ABC", text: "Che chắn, cách vật cháy 10 m.", icon: Shield },
    { title: "Đợi 30 phút", text: "Xong việc kiểm tra lại rồi mới trả giấy.", icon: AlertTriangle },
  ],
  "tren-cao": [
    { title: "Từ 2 m", text: "Xin giấy trước 15:00 hôm trước. Giấy chỉ trong ngày.", icon: HardHat },
    { title: "Dây an toàn", text: "Móc vào chỗ chắc. Trên 6 m thêm lưới.", icon: Shield },
    { title: "Giàn giáo", text: "Nghiệm thu xong mới được lên. Không di chuyển khi có người.", icon: Wrench },
  ],
  "chat-thai": [
    { title: "Phân loại tại nguồn", text: "Thường và nguy hại để riêng. Nước thải phải thu.", icon: Recycle },
    { title: "Lưu trong ngày", text: "Có mái, có biển, nguy hại đựng kín.", icon: Warehouse },
    { title: "Bàn giao đủ bên", text: "Nhà thầu, CT, LG. Ký Z1801-04.", icon: List },
  ],
  kho: [
    { title: "Phải xin phép", text: "Meiko không cấp sẵn kho. Cần thì làm công văn.", icon: Warehouse },
    { title: "Biển trước cửa", text: "Tên khu, tên nhà thầu, người chịu trách nhiệm.", icon: Landmark },
    { title: "Cắt điện khi về", text: "Hóa chất có MSDS. Ống kê cao hơn sàn 10 cm.", icon: AlertTriangle },
  ],
  "su-co": [
    { title: "Gọi ngay", text: "Hotline 0904882045. Báo QLTC và SS.", icon: AlertTriangle },
    { title: "Được dừng việc", text: "Khi nguy hiểm tính mạng, sức khỏe, tài sản Meiko.", icon: Shield },
    { title: "Bàn giao đủ hồ sơ", text: "Nghiệm thu, ký biên bản, rồi mới thanh toán.", icon: BookMarked },
  ],
  loi: [
    { title: "264 lỗi", text: "16 nhóm. Mỗi lỗi có điểm và việc khắc phục.", icon: Search },
    { title: "Tìm số hoặc chữ", text: "Gõ 60 hoặc dây an toàn để ra đúng lỗi.", icon: BookMarked },
    { title: "Mở nhóm để đọc", text: "Bấm nhóm bên mục lục để nhảy tới danh sách.", icon: List },
  ],
};

function isTab(value: string | null): value is RuleTabId {
  return RULE_TABS.some((tab) => tab.id === value);
}

export function RulesBoard({ initialTab, initialQuery }: { initialTab?: string; initialQuery?: string }) {
  const [tab, setTab] = useState<RuleTabId>(isTab(initialTab || null) ? (initialTab as RuleTabId) : "vao");
  const [query, setQuery] = useState(initialQuery || "");
  const [openGroup, setOpenGroup] = useState<number | null>(4);
  const [tocOpen, setTocOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const hits = useMemo(() => searchRules(query), [query]);
  const sections = MEIKO_SECTIONS.filter((section) => section.tab === tab);
  const toc = tocForTab(tab);
  const files = filesForTab(tab);
  const TabIcon = TAB_ICON[tab];

  function scrollToId(id: string) {
    let tries = 0;
    const tick = () => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      tries += 1;
      if (tries < 16) window.setTimeout(tick, 50);
    };
    tick();
  }

  function go(next: RuleTabId, anchor?: string) {
    setTab(next);
    setQuery("");
    setTocOpen(false);
    setFileOpen(false);
    if (anchor?.startsWith("loi-")) {
      const stt = Number(anchor.slice(4));
      const row = VIOLATIONS.find((item) => item.stt === stt);
      if (row) setOpenGroup(row.groupId);
    }
    if (anchor?.startsWith("nhom-")) setOpenGroup(Number(anchor.slice(5)));
    if (anchor) scrollToId(anchor);
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function jump(id: string) {
    setTocOpen(false);
    scrollToId(id);
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(6.5rem,env(safe-area-inset-bottom))] lg:pb-8">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img src="/h2q-logo-clear.webp" alt="H2Q Cons" className="h-10 w-auto" />
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">H2Q Cons · thầu phụ MTE tại Meiko</p>
            <h1 className="text-2xl font-semibold text-slate-950">Quy định nhà máy</h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/login" className="btn btn-ghost min-h-11 px-4">Về đăng nhập</Link>
          <Link href="/overview" className="btn btn-primary min-h-11 px-4">Vào hệ thống</Link>
        </div>
      </header>

      <p className="mb-4 text-base leading-7 text-slate-700">Đọc trước khi vào nhà máy. Thẻ phạt chấm theo bộ điểm MTE. Nội quy Meiko vẫn phải tuân thủ khi thi công.</p>

      <div className="relative mb-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-800">Tìm quy định</span>
          <span className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-slate-400" />
            <input
              className="field min-h-12 !pl-11 text-base"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setTocOpen(false);
                setFileOpen(false);
              }}
              placeholder="Tìm: dây an toàn, lỗi 60, Z2701, giấy phép lửa…"
            />
          </span>
        </label>
        {query.trim() ? (
          <div className="absolute z-[60] mt-1 max-h-80 w-full overflow-auto rounded-2xl bg-white p-2 shadow-lg ring-1 ring-slate-200">
            <p className="px-2 py-1 text-sm font-semibold text-slate-800">{hits.length ? `${hits.length} kết quả` : "Không thấy nội dung khớp"}</p>
            {hits.map((hit) => (
              <button
                key={hit.id}
                type="button"
                className="flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left hover:bg-[#FFF7ED]"
                onClick={() => go(hit.tab, searchJumpId(hit))}
              >
                <Search className="mt-0.5 size-4 shrink-0 text-[#9A3412]" />
                <span>
                  <p className="text-sm font-semibold text-slate-950">{hit.title}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{hit.detail}</p>
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <label className="mb-4 block lg:hidden">
        <span className="mb-1 block text-sm font-semibold text-slate-800">Chọn mục để đọc</span>
        <span className="relative block">
          <span className="pointer-events-none absolute top-1/2 left-3 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg bg-[#FFF7ED] text-[#9A3412]">
            <TabIcon className="size-4" />
          </span>
          <select
            className="field min-h-12 appearance-none !pl-12 pr-10 text-base"
            value={tab}
            onChange={(event) => go(event.target.value as RuleTabId)}
          >
            {RULE_TABS.map((item) => (
              <option key={item.id} value={item.id}>{item.label} · {item.hint}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-slate-500" />
        </span>
      </label>

      <nav className="mb-4 hidden gap-2 overflow-x-auto pb-1 lg:flex" aria-label="Mục quy định">
        {RULE_TABS.map((item) => {
          const Icon = TAB_ICON[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold ${tab === item.id ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
            >
              <Icon className="size-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-4">
          <section id={`tab-${tab}`} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div className="flex items-start gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFF7ED] text-[#9A3412]">
                <TabIcon className="size-6" />
              </span>
              <div>
                <h2 className="text-xl font-semibold text-slate-950">{RULE_TABS.find((item) => item.id === tab)?.label}</h2>
                <p className="mt-1 text-sm text-slate-600">{RULE_TABS.find((item) => item.id === tab)?.hint} · {RULE_TABS.find((item) => item.id === tab)?.doc}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {REMEMBER[tab].map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="rounded-2xl bg-[#FFF7ED] p-3 ring-1 ring-[#FDBA74]">
                    <p className="flex items-center gap-2 text-sm font-semibold text-[#9A3412]">
                      <Icon className="size-4 shrink-0" />
                      {item.title}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-slate-700">{item.text}</p>
                  </article>
                );
              })}
            </div>
          </section>

          <RuleArt tab={tab} />
          <RuleMotion key={tab} tab={tab} />

          {tab === "the" ? (
            <div className="space-y-4">
              <section id="the-he-thong" className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <h2 className="text-lg font-semibold text-slate-950">Hệ thống thẻ phạt MTE</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">Nguồn: Excel MTE ngày 15/12/2026, QCVN 18:2021/BXD. Điểm lấy mức nặng nhất trong ngày, tuần, tháng.</p>
              </section>
              <div id="the-mau"><RuleCards /></div>
              <div id="the-thuoc">
                <ScoreMeters day={28} week={120} month={360} />
                <p className="mt-2 text-xs text-slate-500">Ba thanh trên là ví dụ: 28 điểm ngày đang ở thẻ vàng. Khi công trình chạy, số liệu lấy từ sổ lỗi.</p>
              </div>
              <section id="the-tai-pham" className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <h2 className="text-lg font-semibold text-slate-950">Hệ số tái phạm</h2>
                <p className="mt-2 text-sm leading-6 text-slate-700">{REPEAT_RULES.definition}</p>
                <p className="mt-2 text-sm leading-6 text-slate-700">{REPEAT_RULES.formula}</p>
                <p className="mt-2 text-sm leading-6 text-slate-700">{REPEAT_RULES.exception}</p>
              </section>
              <section id="the-tham-hoa">
                <h2 className="mb-3 text-lg font-semibold text-slate-950">15 sự cố thảm họa</h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  {DISASTERS.map((row) => (
                    <article key={row.id} id={`tham-hoa-${row.id}`} className={`rounded-2xl p-3 ring-1 ${row.card === "do" ? "bg-[#FEF2F2] ring-[#FCA5A5]" : "bg-[#FFF7ED] ring-[#FDBA74]"}`}>
                      <p className="text-xs font-semibold uppercase tracking-wide">{row.card === "do" ? "Thẻ đỏ ngay" : "Thẻ cam ngay"} · mục {row.id}</p>
                      <p className="mt-1 text-sm leading-6 text-slate-800">{row.title}</p>
                    </article>
                  ))}
                </div>
              </section>
              <section id="the-nhom">
                <h2 className="mb-3 text-lg font-semibold text-slate-950">16 nhóm lỗi</h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  {GROUPS.map((group) => (
                    <button
                      key={group.id}
                      type="button"
                      className="rounded-2xl bg-white p-3 text-left ring-1 ring-slate-200"
                      onClick={() => {
                        setOpenGroup(group.id);
                        go("loi", `nhom-${group.id}`);
                      }}
                    >
                      <p className="text-sm font-semibold text-slate-950">Nhóm {group.id}: {group.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{group.ref}</p>
                    </button>
                  ))}
                </div>
              </section>
              <section id="the-thuat-ngu" className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <h2 className="text-lg font-semibold text-slate-950">Thuật ngữ</h2>
                <dl className="mt-3 space-y-3">
                  {GLOSSARY.map((item) => (
                    <div key={item.stt} id={`tu-${item.stt}`}>
                      <dt className="text-sm font-semibold text-slate-950">{item.term}</dt>
                      <dd className="text-sm leading-6 text-slate-600">{item.detail}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-slate-600">
                {CATALOG_NOTES.map((note) => <li key={note}>{note}</li>)}
              </ul>
            </div>
          ) : null}

          {tab === "loi" ? (
            <div className="space-y-3">
              {GROUPS.map((group) => {
                const rows = VIOLATIONS.filter((row) => row.groupId === group.id);
                const open = openGroup === group.id;
                return (
                  <section key={group.id} id={`nhom-${group.id}`} className="rounded-2xl bg-white ring-1 ring-slate-200">
                    <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left" onClick={() => setOpenGroup(open ? null : group.id)}>
                      <span>
                        <span className="block text-sm font-semibold text-slate-950">Nhóm {group.id}: {group.name}</span>
                        <span className="text-xs text-slate-500">{rows.length} lỗi · {group.ref}</span>
                      </span>
                      <span className="text-sm text-slate-500">{open ? "Thu" : "Mở"}</span>
                    </button>
                    {open ? (
                      <div className="space-y-2 border-t border-slate-100 px-3 py-3">
                        {rows.map((row) => (
                          <article key={row.stt} id={`loi-${row.stt}`} className="rounded-xl bg-slate-50 p-3">
                            <p className="text-sm font-semibold text-slate-950">Lỗi {row.stt} · {row.points} điểm</p>
                            <p className="mt-1 text-sm leading-6 text-slate-700">{row.title}</p>
                            <p className="mt-2 text-sm leading-6 text-slate-600">Khắc phục: {row.capa}</p>
                          </article>
                        ))}
                      </div>
                    ) : null}
                  </section>
                );
              })}
            </div>
          ) : null}

          {tab !== "the" && tab !== "loi" ? (
            <div className="space-y-4">
              {sections.map((section) => (
                <section key={section.id} id={`meiko-${section.id}`} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{section.doc}</p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-950">{section.title}</h2>
                  <div className="mt-3 space-y-3">
                    {section.items.map((item) => (
                      <article key={item.id} id={`meiko-${section.id}-${item.id}`} className="rounded-xl bg-slate-50 p-3">
                        <h3 className="text-sm font-semibold text-slate-950">{item.title}</h3>
                        <p className="mt-1 text-base leading-7 text-slate-700">{item.body}</p>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
              <section className="rounded-2xl bg-[#FFF7ED] p-4 ring-1 ring-[#FDBA74]">
                <h2 className="text-sm font-semibold text-[#9A3412]">Tài liệu được dẫn nhưng chưa có trong bộ này</h2>
                <ul className="mt-2 space-y-1 text-sm leading-6 text-slate-700">
                  {MISSING_DOCS.map((doc) => <li key={doc.code}><strong>{doc.code}.</strong> {doc.note}</li>)}
                </ul>
              </section>
            </div>
          ) : null}

          <section id="tai-file" className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="text-lg font-semibold text-slate-950">Tải file gốc phần này</h2>
            <p className="mt-1 text-sm text-slate-600">Bấm để tải bản scan hoặc Excel gốc, dùng khi cần đối chiếu từng câu.</p>
            <div className="mt-3 grid gap-2">
              {files.map((file) => (
                <a key={file.id} href={file.href} download className="btn btn-ghost min-h-12 justify-start gap-2 px-4 text-left text-sm">
                  <Download className="size-4 shrink-0" />
                  {file.title}
                </a>
              ))}
            </div>
          </section>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-4 space-y-3">
            <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <h2 className="px-1 text-sm font-semibold text-slate-950">Mục lục phần này</h2>
              <nav className="mt-2 max-h-[70vh] space-y-1 overflow-auto" aria-label="Mục lục đề mục">
                {toc.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="flex min-h-11 w-full items-start gap-2 rounded-xl px-2 py-2 text-left text-sm text-slate-700 hover:bg-[#FFF7ED]"
                    onClick={() => jump(item.id)}
                  >
                    <List className="mt-0.5 size-4 shrink-0 text-[#9A3412]" />
                    {item.title}
                  </button>
                ))}
              </nav>
            </section>
            <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <h2 className="px-1 text-sm font-semibold text-slate-950">Tải file gốc</h2>
              <div className="mt-2 space-y-2">
                {files.map((file) => (
                  <a key={file.id} href={file.href} download className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-[#9A3412] hover:bg-[#FFF7ED]">
                    <Download className="size-4 shrink-0" />
                    {file.title}
                  </a>
                ))}
              </div>
            </section>
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2">
          <button type="button" className="btn btn-ghost min-h-12 gap-2" onClick={() => { setTocOpen(true); setFileOpen(false); }}>
            <List className="size-4" /> Mục lục
          </button>
          <button type="button" className="btn btn-primary min-h-12 gap-2" onClick={() => { setFileOpen(true); setTocOpen(false); }}>
            <Download className="size-4" /> Tải file
          </button>
        </div>
      </div>

      {tocOpen || fileOpen ? (
        <div className="fixed inset-0 z-50 bg-slate-950/40 lg:hidden" onClick={() => { setTocOpen(false); setFileOpen(false); }}>
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-auto rounded-t-3xl bg-white p-4" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-950">{tocOpen ? "Mục lục phần này" : "Tải file gốc"}</h2>
              <button type="button" className="btn btn-ghost min-h-11 px-3" onClick={() => { setTocOpen(false); setFileOpen(false); }} aria-label="Đóng">
                <X className="size-5" />
              </button>
            </div>
            {tocOpen ? (
              <nav className="space-y-1">
                {toc.map((item) => (
                  <button key={item.id} type="button" className="flex min-h-11 w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-sm text-slate-800 hover:bg-[#FFF7ED]" onClick={() => jump(item.id)}>
                    <List className="mt-0.5 size-4 shrink-0 text-[#9A3412]" />
                    {item.title}
                  </button>
                ))}
              </nav>
            ) : (
              <div className="space-y-2">
                {files.map((file) => (
                  <a key={file.id} href={file.href} download className="btn btn-ghost min-h-12 w-full justify-start gap-2 px-4 text-left text-sm">
                    <Download className="size-4" />
                    {file.title}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
