"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Copy, MapPin, Phone, Search } from "lucide-react";
import { uploadQuotePhoto } from "@/lib/api/client";
import { getJson, invalidate } from "@/lib/api/cache";
import { areaMatch, foldSearch, mapPoint, matchesQuery, metersApart, rankOffers, type DealKind, type GroupKind } from "@/lib/construction/supplier-catalog";
import { SupplyBoard } from "@/components/manage/SupplyBoard";

type Customer = { id: string; name: string; address: string | null; phone: string | null; site_lat?: number | null; site_lng?: number | null; clock_radius_m?: number | null; map_url?: string | null };
type Project = { id: string; code: string; name: string; customer: string | null; customer_id?: string | null; site_address?: string | null };
type Supplier = { id: string; name: string; phone: string | null; address?: string | null; area?: string | null; map_url?: string | null; tax_code?: string | null; note?: string | null };
type Group = { id: string; kind: GroupKind; name: string; sort_no: number };
type Tick = { supplier_id: string; customer_id: string };
type Item = { id: string; supplier_id: string; group_id: string; name: string; unit: string | null; deal: DealKind; rent_unit: string | null };
type Quote = { id: string; item_id: string; price: number; note: string; photo_1: string | null; photo_2: string | null; quoted_on: string };
type Pack = {
  customers: Customer[];
  projects: Project[];
  suppliers: Supplier[];
  groups: Group[];
  ticks: Tick[];
  items: Item[];
  quotes: Quote[];
  ratesHidden: boolean;
  sql?: string;
};

const money = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n || 0);

export function CatalogDesk() {
  const [tab, setTab] = useState<"so" | "dinh_muc">("so");
  const [pack, setPack] = useState<Pack | null>(null);
  const [message, setMessage] = useState("");
  const [find, setFind] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [projectCode, setProjectCode] = useState("");
  const [pickSite, setPickSite] = useState(false);
  const [kind, setKind] = useState<GroupKind>("vat_lieu");
  const [groupId, setGroupId] = useState("");
  const [deal, setDeal] = useState<DealKind | "">("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState("");
  const [form, setForm] = useState<"none" | "supplier" | "quote" | "group" | "more">("none");
  const [editId, setEditId] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(force = false) {
    const entry = await getJson("/api/registers/catalog", force);
    const body = (entry.body || {}) as Pack & { message?: string };
    if (!entry.ok) {
      setMessage(body.message || "Không tải được sổ nhà cung cấp.");
      return;
    }
    setPack(body);
    setMessage(body.sql || "");
    if ((body.customers || []).length === 1) setCustomerId(body.customers[0].id);
  }

  useEffect(() => {
    void load();
  }, []);

  const customers = pack?.customers || [];
  const projects = pack?.projects || [];
  const customer = customers.find((row) => row.id === customerId);
  const project = projects.find((row) => row.code === projectCode);
  const customerProjects = projects.filter((row) => row.customer_id === customerId || row.customer === customer?.name);
  const addresses = [
    customer?.address || "",
    project?.site_address || "",
    ...customerProjects.map((row) => row.site_address || ""),
  ].filter(Boolean);

  const shownCustomers = useMemo(() => {
    const needle = foldSearch(find);
    if (!needle) return customers;
    const hitProjects = projects.filter((row) => matchesQuery(find, [row.name, row.code, row.customer, row.site_address]));
    const names = new Set(hitProjects.map((row) => row.customer || ""));
    return customers.filter((row) => matchesQuery(find, [row.name, row.address]) || names.has(row.name));
  }, [customers, find, projects]);

  const groups = (pack?.groups || []).filter((row) => row.kind === kind).sort((a, b) => a.sort_no - b.sort_no || a.name.localeCompare(b.name, "vi"));
  const ticks = pack?.ticks || [];
  const suppliers = pack?.suppliers || [];
  const items = pack?.items || [];
  const quotes = pack?.quotes || [];
  const latest = new Map<string, Quote>();
  for (const quote of quotes) {
    if (!latest.has(quote.item_id)) latest.set(quote.item_id, quote);
  }

  const factory = customer?.site_lat != null && customer?.site_lng != null
    ? { lat: Number(customer.site_lat), lng: Number(customer.site_lng) }
    : mapPoint(customer?.map_url);
  const cards = useMemo(() => {
    const rows = items.flatMap((item) => {
      const group = (pack?.groups || []).find((row) => row.id === item.group_id);
      if (!group || group.kind !== kind) return [];
      if (groupId && item.group_id !== groupId) return [];
      const supplier = suppliers.find((row) => row.id === item.supplier_id);
      if (!supplier) return [];
      const assigned = Boolean(customerId && ticks.some((tick) => tick.supplier_id === supplier.id && tick.customer_id === customerId));
      const areaHit = areaMatch(supplier.area || "", addresses);
      const quote = latest.get(item.id);
      const nameHit = matchesQuery(query, [supplier.name, item.name, group.name, supplier.area, supplier.phone]);
      if (query && !nameHit) return [];
      if (!customerId && !query) return [];
      if (customerId && !assigned && !areaHit && !query) return [];
      if (customerId && query && !assigned && !areaHit && !matchesQuery(query, [supplier.name])) return [];
      const meters = metersApart(factory, mapPoint(supplier.map_url));
      return [{
        item,
        supplier,
        group,
        quote,
        assigned,
        areaHit,
        meters,
        supplierName: supplier.name,
        itemName: item.name,
        price: Number(quote?.price) || 0,
        deal: item.deal,
      }];
    });
    return rankOffers(rows, { showRates: !pack?.ratesHidden, deal: kind === "may_moc" ? deal : "ban" });
  }, [addresses, customerId, deal, factory, groupId, items, kind, pack?.groups, pack?.ratesHidden, query, suppliers, ticks]);

  const open = suppliers.find((row) => row.id === openId);

  async function copyMap(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Đã sao chép link định vị.");
    } catch {
      setMessage(url);
    }
  }

  if (tab === "dinh_muc") {
    return (
      <div className="space-y-3">
        <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setTab("so")}>Về sổ nhà cung cấp</button>
        <SupplyBoard />
      </div>
    );
  }

  if (form === "supplier") {
    const editing = suppliers.find((row) => row.id === editId);
    return <Sheet title={editing ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp"} message={message} onClose={() => { setForm("none"); setEditId(""); }}><SupplierForm customers={customers} defaultCustomer={customerId} existing={editing} existingCustomers={ticks.filter((tick) => tick.supplier_id === editId).map((tick) => tick.customer_id)} busy={busy} onClose={() => { setForm("none"); setEditId(""); }} onSaved={async () => { setForm("none"); setEditId(""); setOpenId(""); invalidate("/api/registers/catalog"); await load(true); }} setBusy={setBusy} setMessage={setMessage} /></Sheet>;
  }
  if (form === "quote") {
    return <Sheet title="Khảo giá" message={message} onClose={() => setForm("none")}><QuoteForm suppliers={suppliers} groups={(pack?.groups || []).filter((row) => row.kind === kind)} items={items} defaultSupplier={openId} defaultGroup={groupId} busy={busy} onClose={() => setForm("none")} onSaved={async () => { setForm("none"); invalidate("/api/registers/catalog"); await load(true); }} setBusy={setBusy} setMessage={setMessage} /></Sheet>;
  }
  if (form === "group") {
    return <Sheet title="Thêm hạng mục" message={message} onClose={() => setForm("none")}><GroupForm kind={kind} busy={busy} onClose={() => setForm("none")} onSaved={async () => { setForm("none"); invalidate("/api/registers/catalog"); await load(true); }} setBusy={setBusy} setMessage={setMessage} /></Sheet>;
  }

  return (
    <div className="space-y-3 pb-24">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {!customerId ? (
        <>
          <label className="block rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <span className="field-label">Chọn khách</span>
            <span className="mt-1 flex items-center gap-2">
              <Search className="size-5 shrink-0 text-slate-500" aria-hidden />
              <input className="min-h-12 w-full bg-transparent text-base outline-none" value={find} onChange={(event) => setFind(event.target.value)} placeholder="Tìm khách, công trình hoặc địa chỉ" />
            </span>
          </label>
          <div className="grid gap-2">
            {shownCustomers.map((row) => (
              <button key={row.id} type="button" onClick={() => { setCustomerId(row.id); setProjectCode(""); setOpenId(""); setFind(""); }} className="min-h-14 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-slate-200">
                <span className="block text-base font-semibold text-slate-950">{row.name}</span>
                {row.address ? <span className="mt-0.5 block text-sm text-slate-600">{row.address}</span> : null}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setForm("supplier")}>Thêm nhà cung cấp</button>
          <button type="button" className="text-sm font-semibold text-[#9A3412]" onClick={() => setTab("dinh_muc")}>Định mức cũ</button>
        </>
      ) : pickSite ? (
        <section className="space-y-2">
          <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setPickSite(false)}>Xong</button>
          <button type="button" className={`min-h-14 w-full rounded-2xl px-4 text-left ring-1 ${!projectCode ? "bg-[#EA580C] font-semibold ring-[#EA580C]" : "bg-white ring-slate-200"}`} onClick={() => { setProjectCode(""); setPickSite(false); }}>Mọi công trình của khách</button>
          {customerProjects.map((row) => (
            <button key={row.id} type="button" onClick={() => { setProjectCode(row.code); setPickSite(false); }} className={`min-h-14 w-full rounded-2xl px-4 py-3 text-left ring-1 ${projectCode === row.code ? "bg-[#EA580C] font-semibold ring-[#EA580C]" : "bg-white ring-slate-200"}`}>
              <span className="block text-base">{row.name}</span>
              <span className="mt-0.5 block text-sm opacity-80">{row.site_address || row.code}</span>
            </button>
          ))}
        </section>
      ) : (
        <>
          <button type="button" className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-white px-4 text-left ring-1 ring-slate-200" onClick={() => { setCustomerId(""); setProjectCode(""); setQuery(""); setGroupId(""); setOpenId(""); }}>
            <span>
              <span className="block text-xs text-slate-500">Khách</span>
              <span className="block text-base font-semibold text-slate-950">{customer?.name}</span>
            </span>
            <span className="text-sm font-semibold text-[#9A3412]">Đổi khách</span>
          </button>
          <p className="text-sm text-slate-600">
            {factory
              ? `Nhà máy ${factory.lat}, ${factory.lng}${customer?.clock_radius_m ? ` · bán kính ${customer.clock_radius_m} m` : ""}`
              : customer?.address || "Chưa cài vị trí nhà máy. Vào Kho dữ liệu để ghim toạ độ."}
          </p>
          {customerProjects.length ? (
            <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-4 text-left ring-1 ring-slate-200" onClick={() => setPickSite(true)}>
              <span className="text-sm text-slate-700">{project ? project.name : "Mọi công trình của khách"}</span>
              <span className="text-sm font-semibold text-[#9A3412]">Chọn công trình</span>
            </button>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={`btn min-h-12 ${kind === "vat_lieu" ? "btn-primary" : "btn-secondary"}`} onClick={() => { setKind("vat_lieu"); setGroupId(""); setDeal(""); }}>Vật liệu</button>
            <button type="button" className={`btn min-h-12 ${kind === "may_moc" ? "btn-primary" : "btn-secondary"}`} onClick={() => { setKind("may_moc"); setGroupId(""); }}>Máy móc</button>
          </div>
          {kind === "may_moc" ? (
            <div className="grid grid-cols-3 gap-2">
              <button type="button" className={`btn min-h-12 ${deal === "" ? "btn-primary" : "btn-secondary"}`} onClick={() => setDeal("")}>Tất cả</button>
              <button type="button" className={`btn min-h-12 ${deal === "ban" ? "btn-primary" : "btn-secondary"}`} onClick={() => setDeal("ban")}>Bán</button>
              <button type="button" className={`btn min-h-12 ${deal === "thue" ? "btn-primary" : "btn-secondary"}`} onClick={() => setDeal("thue")}>Thuê</button>
            </div>
          ) : null}
          <label className="block rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <span className="field-label">Tìm món hoặc nhà cung cấp</span>
            <input className="field mt-1 min-h-12 text-base" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ví dụ: sắt thép, máy hàn" />
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button type="button" className={`btn min-h-12 shrink-0 ${!groupId ? "btn-primary" : "btn-secondary"}`} onClick={() => setGroupId("")}>Tất cả</button>
            {groups.map((row) => (
              <button key={row.id} type="button" className={`btn min-h-12 shrink-0 ${groupId === row.id ? "btn-primary" : "btn-secondary"}`} onClick={() => setGroupId(row.id)}>{row.name}</button>
            ))}
          </div>
          <ul className="space-y-2">
            {cards.map((card) => (
              <li key={card.item.id}>
                <button type="button" className="min-h-16 w-full rounded-2xl bg-white p-3 text-left ring-1 ring-slate-200" onClick={() => setOpenId(card.supplier.id)}>
                  <p className="text-base font-semibold text-slate-950">{card.supplier.name}</p>
                  <p className="text-sm text-slate-700">{card.item.name}{card.item.unit ? ` · ${card.item.unit}` : ""}{card.item.deal === "thue" ? " · Thuê" : ""}</p>
                  {pack?.ratesHidden ? <p className="text-sm text-slate-500">Giá ẩn</p> : card.quote ? <p className="text-sm font-semibold">{money(card.quote.price)}</p> : <p className="text-sm text-slate-500">Chưa khảo giá</p>}
                  {card.meters != null ? <p className="text-sm text-slate-600">Cách nhà máy {card.meters >= 1000 ? `${(card.meters / 1000).toFixed(1)} km` : `${card.meters} m`}</p> : null}
                </button>
              </li>
            ))}
          </ul>
          {cards.length === 0 ? <p className="text-sm text-slate-600">Chưa có nhà hoặc món khớp. Bấm Khảo giá hoặc Thêm.</p> : null}
        </>
      )}
      {customerId && !pickSite ? (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 grid grid-cols-2 gap-2 bg-[#f8fafc]/95 px-3 py-2 lg:static lg:bg-transparent lg:px-0">
          <button type="button" className="btn btn-primary min-h-12" onClick={() => setForm("quote")}>Khảo giá</button>
          <button type="button" className="btn btn-secondary min-h-12" onClick={() => setForm("more")}>Thêm</button>
        </div>
      ) : null}
      {form === "more" ? (
        <div className="fixed inset-0 z-40 lg:absolute">
          <button type="button" className="absolute inset-0 bg-slate-950/40" aria-label="Đóng" onClick={() => setForm("none")} />
          <div className="absolute inset-x-0 bottom-0 space-y-2 rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button type="button" className="btn btn-primary min-h-12 w-full" onClick={() => setForm("supplier")}>Thêm nhà cung cấp</button>
            <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setForm("group")}>Thêm hạng mục</button>
            <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setForm("none")}>Đóng</button>
          </div>
        </div>
      ) : null}
      {open ? (
        <div className="fixed inset-0 z-40">
          <button type="button" className="absolute inset-0 bg-slate-950/40" aria-label="Đóng" onClick={() => setOpenId("")} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80dvh] space-y-3 overflow-y-auto rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="text-lg font-semibold">{open.name}</p>
            <p className="text-sm text-slate-600">{[open.phone, open.address, open.area].filter(Boolean).join(" · ")}</p>
            <div className="grid grid-cols-3 gap-2">
              {open.phone ? <a className="btn btn-primary min-h-12" href={`tel:${open.phone}`}><Phone className="size-4" /> Gọi</a> : <span className="btn btn-secondary min-h-12 opacity-50">Chưa có số</span>}
              {open.map_url ? <a className="btn btn-secondary min-h-12" href={open.map_url} target="_blank" rel="noreferrer"><MapPin className="size-4" /> Bản đồ</a> : <span className="btn btn-secondary min-h-12 opacity-50">Chưa ghim</span>}
              {open.map_url ? <button type="button" className="btn btn-secondary min-h-12" onClick={() => void copyMap(open.map_url || "")}><Copy className="size-4" /> Chép</button> : <span className="btn btn-secondary min-h-12 opacity-50">Chép</span>}
            </div>
            <ul className="space-y-2">
              {items.filter((item) => item.supplier_id === open.id).map((item) => {
                const history = quotes.filter((quote) => quote.item_id === item.id);
                const last = history[0];
                return (
                  <li key={item.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <p className="font-semibold">{item.name}</p>
                    {last ? <p>{pack?.ratesHidden ? "Giá ẩn" : money(last.price)} · {last.note}</p> : <p>Chưa khảo giá</p>}
                    {history.length > 1 ? <p className="text-xs text-slate-500">{history.length} lần khảo</p> : null}
                    {last?.photo_1 || last?.photo_2 ? (
                      <div className="mt-2 flex gap-2">
                        {[last.photo_1, last.photo_2].filter(Boolean).map((src) => (
                          <a key={src} href={src || "#"} target="_blank" rel="noreferrer"><img src={src || ""} alt={item.name} className="h-16 w-16 rounded-lg object-cover" /></a>
                        ))}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <button type="button" className="btn btn-primary min-h-12 w-full" onClick={() => { setForm("quote"); }}>Khảo giá nhà này</button>
            <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => { setEditId(open.id); setForm("supplier"); }}>Sửa nhà</button>
            <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setOpenId("")}>Đóng</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Sheet({ title, message, onClose, children }: { title: string; message: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-base font-semibold">{title}</p>
        <button type="button" className="btn btn-secondary min-h-12" onClick={onClose}>Đóng</button>
      </div>
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {children}
    </div>
  );
}

async function postCatalog(body: unknown) {
  const response = await fetch("/api/registers/catalog", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string; id?: string };
  if (!response.ok) throw new Error(data.message || "Không lưu được.");
  return data;
}

function SupplierForm({ customers, defaultCustomer, existing, existingCustomers, busy, onClose, onSaved, setBusy, setMessage }: { customers: Customer[]; defaultCustomer: string; existing?: Supplier; existingCustomers?: string[]; busy: boolean; onClose: () => void; onSaved: () => Promise<void>; setBusy: (value: boolean) => void; setMessage: (value: string) => void }) {
  const [name, setName] = useState(existing?.name || "");
  const [phone, setPhone] = useState(existing?.phone || "");
  const [address, setAddress] = useState(existing?.address || "");
  const [area, setArea] = useState(existing?.area || "");
  const [mapUrl, setMapUrl] = useState(existing?.map_url || "");
  const [tax, setTax] = useState(existing?.tax_code || "");
  const [more, setMore] = useState(Boolean(existing?.address || existing?.tax_code));
  const [picked, setPicked] = useState<string[]>(existingCustomers?.length ? existingCustomers : defaultCustomer ? [defaultCustomer] : []);
  const [find, setFind] = useState("");
  const shown = customers.filter((row) => matchesQuery(find, [row.name]));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await postCatalog({ kind: "supplier", id: existing?.id || "", name, phone, address, area, map_url: mapUrl, tax_code: tax, customer_ids: picked });
      await onSaved();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không lưu được nhà cung cấp.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
      <label className="block"><span className="field-label">Tên nhà cung cấp</span><input className="field mt-1 min-h-12" required value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="block"><span className="field-label">Điện thoại</span><input className="field mt-1 min-h-12" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
      <label className="block"><span className="field-label">Khu vực</span><input className="field mt-1 min-h-12" value={area} onChange={(event) => setArea(event.target.value)} placeholder="Ví dụ: Bắc Ninh" /></label>
      <label className="block"><span className="field-label">Link định vị</span><input className="field mt-1 min-h-12" value={mapUrl} onChange={(event) => setMapUrl(event.target.value)} /></label>
      <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setMore((open) => !open)}>{more ? "Ẩn địa chỉ và mã số thuế" : "Thêm địa chỉ và mã số thuế"}</button>
      {more ? (
        <>
          <label className="block"><span className="field-label">Địa chỉ</span><input className="field mt-1 min-h-12" value={address} onChange={(event) => setAddress(event.target.value)} /></label>
          <label className="block"><span className="field-label">Mã số thuế</span><input className="field mt-1 min-h-12" value={tax} onChange={(event) => setTax(event.target.value)} /></label>
        </>
      ) : null}
      <p className="field-label">Tick khách phục vụ</p>
      <input className="field min-h-12" value={find} onChange={(event) => setFind(event.target.value)} placeholder="Tìm khách" />
      <div className="grid gap-2">
        {shown.map((row) => (
          <button key={row.id} type="button" aria-pressed={picked.includes(row.id)} onClick={() => setPicked((current) => current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id])} className={`min-h-12 rounded-xl px-3 text-left ring-1 ${picked.includes(row.id) ? "bg-[#EA580C] font-semibold ring-[#EA580C]" : "bg-white ring-slate-200"}`}>{row.name}</button>
        ))}
      </div>
      <button disabled={busy} className="btn btn-primary min-h-12 w-full">Lưu nhà cung cấp</button>
      <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={onClose}>Hủy</button>
    </form>
  );
}

function QuoteForm({ suppliers, groups, items, defaultSupplier, defaultGroup, busy, onClose, onSaved, setBusy, setMessage }: { suppliers: Supplier[]; groups: Group[]; items: Item[]; defaultSupplier: string; defaultGroup: string; busy: boolean; onClose: () => void; onSaved: () => Promise<void>; setBusy: (value: boolean) => void; setMessage: (value: string) => void }) {
  const [supplierId, setSupplierId] = useState(defaultSupplier);
  const [groupId, setGroupId] = useState(defaultGroup);
  const [itemName, setItemName] = useState("");
  const [unit, setUnit] = useState("");
  const [deal, setDeal] = useState<DealKind>("ban");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const group = groups.find((row) => row.id === groupId);
  const shown = suppliers.filter((row) => matchesQuery(find, [row.name, row.phone]));
  const picked = suppliers.find((row) => row.id === supplierId);

  async function addPhoto(file: File | undefined) {
    if (!file) return;
    if (photos.length >= 2) {
      setMessage("Mỗi lần khảo tối đa 2 ảnh.");
      return;
    }
    setBusy(true);
    try {
      const stored = await uploadQuotePhoto(file);
      setPhotos((current) => [...current, stored.file_url].slice(0, 2));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không lưu được ảnh.");
    }
    setBusy(false);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      let itemId = items.find((row) => row.supplier_id === supplierId && row.group_id === groupId && foldSearch(row.name) === foldSearch(itemName) && row.deal === deal)?.id || "";
      if (!itemId) {
        const created = await postCatalog({ kind: "item", supplier_id: supplierId, group_id: groupId, name: itemName, unit, deal });
        itemId = created.id || "";
      }
      await postCatalog({ kind: "quote", item_id: itemId, price, note, photos });
      await onSaved();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không lưu được khảo giá.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
      {picked ? (
        <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-4 ring-1 ring-slate-200" onClick={() => setSupplierId("")}>
          <span className="font-semibold">{picked.name}</span>
          <span className="text-sm font-semibold text-[#9A3412]">Đổi nhà</span>
        </button>
      ) : (
        <>
          <p className="field-label">Nhà cung cấp</p>
          <input className="field min-h-12" value={find} onChange={(event) => setFind(event.target.value)} placeholder="Tìm nhà cung cấp" />
          <div className="grid gap-2">
            {shown.map((row) => (
              <button key={row.id} type="button" onClick={() => setSupplierId(row.id)} className="min-h-12 rounded-xl bg-white px-3 text-left ring-1 ring-slate-200">{row.name}</button>
            ))}
          </div>
        </>
      )}
      {group ? (
        <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-4 ring-1 ring-slate-200" onClick={() => setGroupId("")}>
          <span className="font-semibold">{group.name}</span>
          <span className="text-sm font-semibold text-[#9A3412]">Đổi hạng mục</span>
        </button>
      ) : (
        <>
          <p className="field-label">Hạng mục</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {groups.map((row) => (
              <button key={row.id} type="button" className="btn btn-secondary min-h-12 shrink-0" onClick={() => setGroupId(row.id)}>{row.name}</button>
            ))}
          </div>
        </>
      )}
      <label className="block"><span className="field-label">Tên món</span><input className="field mt-1 min-h-12" required value={itemName} onChange={(event) => setItemName(event.target.value)} /></label>
      <label className="block"><span className="field-label">Đơn vị</span><input className="field mt-1 min-h-12" value={unit} onChange={(event) => setUnit(event.target.value)} /></label>
      {group?.kind === "may_moc" ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={`btn min-h-12 ${deal === "ban" ? "btn-primary" : "btn-secondary"}`} onClick={() => setDeal("ban")}>Bán</button>
          <button type="button" className={`btn min-h-12 ${deal === "thue" ? "btn-primary" : "btn-secondary"}`} onClick={() => setDeal("thue")}>Thuê</button>
        </div>
      ) : null}
      <label className="block"><span className="field-label">Giá</span><input className="field mt-1 min-h-12" required inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} /></label>
      <label className="block"><span className="field-label">Ghi chú</span><textarea className="field mt-1 min-h-20" required value={note} onChange={(event) => setNote(event.target.value)} /></label>
      <label className="block">
        <span className="field-label">Ảnh, tối đa 2 tấm</span>
        <input className="mt-1 block w-full text-sm" type="file" accept="image/*" capture="environment" onChange={(event) => void addPhoto(event.target.files?.[0])} />
      </label>
      {photos.length ? <p className="text-sm text-slate-600">Đã có {photos.length} ảnh.</p> : null}
      <button disabled={busy || !supplierId || !groupId} className="btn btn-primary min-h-12 w-full">Lưu khảo giá</button>
      <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={onClose}>Hủy</button>
    </form>
  );
}

function GroupForm({ kind, busy, onClose, onSaved, setBusy, setMessage }: { kind: GroupKind; busy: boolean; onClose: () => void; onSaved: () => Promise<void>; setBusy: (value: boolean) => void; setMessage: (value: string) => void }) {
  const [name, setName] = useState("");
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await postCatalog({ kind: "group", group_kind: kind, name });
      await onSaved();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không lưu được hạng mục.");
    }
    setBusy(false);
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
      <p className="text-sm text-slate-600">{kind === "may_moc" ? "Hạng mục máy móc" : "Hạng mục vật liệu"}</p>
      <label className="block"><span className="field-label">Tên hạng mục</span><input className="field mt-1 min-h-12" required value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button disabled={busy} className="btn btn-primary min-h-12 w-full">Lưu hạng mục</button>
      <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={onClose}>Hủy</button>
    </form>
  );
}
