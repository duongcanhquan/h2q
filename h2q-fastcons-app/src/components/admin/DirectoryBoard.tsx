"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { LookupField } from "@/components/ui/LookupField";
import { useGeolocation } from "@/hooks/useGeolocation";
import { foldSearch, mapPoint } from "@/lib/construction/supplier-catalog";

const TABS = [
  ["customer", "Khách hàng"],
  ["contractor", "Nhà thầu"],
  ["supplier", "Nhà cung cấp"],
  ["worker", "Nhân công"],
  ["engineer", "Kỹ sư"],
] as const;

type Kind = (typeof TABS)[number][0];

type Person = { id: string; full_name: string; phone: string | null; role_title: string | null; profile_id: string | null; note?: string | null };
type Party = {
  id: string;
  name: string;
  phone: string | null;
  tax_code?: string | null;
  address?: string | null;
  trade?: string | null;
  note?: string | null;
  site_lat?: number | null;
  site_lng?: number | null;
  clock_radius_m?: number | null;
  map_url?: string | null;
};
type Account = { id: string; full_name: string | null; email: string | null };

type Payload = {
  can_write?: boolean;
  location_ready?: boolean;
  customers: Party[];
  contractors: Party[];
  suppliers: Party[];
  workers: Person[];
  engineers: Person[];
  accounts: Account[];
  sql?: string;
};

const empty = { name: "", phone: "", tax_code: "", address: "", trade: "", note: "", role_title: "", profile_id: "", site_lat: "", site_lng: "", clock_radius_m: "300", map_url: "" };

export function DirectoryBoard() {
  const [tab, setTab] = useState<Kind>("customer");
  const [data, setData] = useState<Payload | null>(null);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { capture, loading: gpsLoading, error: gpsError } = useGeolocation();
  const formRef = useRef<HTMLFormElement>(null);
  const valuesRef = useRef(empty);
  const editIdRef = useRef("");

  async function reload(force = false) {
    const response = await getJson("/api/directory", force);
    const body = (response.body || {}) as Payload & { message?: string };
    if (!response.ok) throw new ApiError(body.message || "Không tải được kho dữ liệu.", response.status);
    setData(body);
  }

  useEffect(() => {
    valuesRef.current = form;
    editIdRef.current = editId;
  }, [form, editId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được kho dữ liệu.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function startEdit(row: Party) {
    const mapped = row.site_lat != null && row.site_lng != null
      ? { lat: row.site_lat, lng: row.site_lng }
      : mapPoint(row.map_url);
    const next = {
      ...empty,
      name: row.name,
      phone: row.phone || "",
      tax_code: row.tax_code || "",
      address: row.address || "",
      note: row.note || "",
      site_lat: mapped ? String(mapped.lat) : "",
      site_lng: mapped ? String(mapped.lng) : "",
      clock_radius_m: String(row.clock_radius_m || 300),
      map_url: row.map_url || "",
    };
    setEditId(row.id);
    editIdRef.current = row.id;
    writeForm(next);
    setError("");
    setNotice("");
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  function writeForm(next: typeof empty) {
    valuesRef.current = next;
    setForm(next);
  }

  async function persistCustomer(nextForm: typeof empty, id: string) {
    const editing = tab === "customer" && Boolean(id);
    const response = await fetch("/api/directory", {
      method: editing ? "PATCH" : "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: tab, id, ...nextForm }),
    });
    const body = (await response.json().catch(() => ({}))) as { message?: string; customer?: Party };
    if (!response.ok) throw new ApiError(body.message || "Không lưu được.", response.status);
    if (editing && nextForm.site_lat && nextForm.site_lng && (body.customer?.site_lat == null || body.customer?.site_lng == null)) {
      throw new ApiError("Chưa lưu được vị trí nhà máy.", 400);
    }
    if (body.customer?.id) {
      setData((current) => current ? {
        ...current,
        customers: current.customers.map((row) => row.id === body.customer?.id ? { ...row, ...body.customer } : row),
      } : current);
    }
    invalidate("/api/directory");
    await reload(true);
    return body.customer || null;
  }

  async function pinHere() {
    const fix = await capture(true);
    if (!fix) return;
    const current = valuesRef.current;
    const next = {
      ...current,
      site_lat: String(fix.lat),
      site_lng: String(fix.lng),
      map_url: current.map_url || `https://maps.google.com/?q=${fix.lat},${fix.lng}`,
    };
    writeForm(next);
    const id = editIdRef.current;
    if (tab !== "customer" || !id || !next.name.trim()) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await persistCustomer(next, id);
      writeForm(next);
      setNotice("Đã lưu vị trí nhà máy.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được vị trí nhà máy.");
    } finally {
      setSaving(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (gpsLoading) {
      setError("Đang lấy vị trí. Đợi xong rồi lưu.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const nextForm = valuesRef.current;
      const id = editIdRef.current;
      const editing = tab === "customer" && Boolean(id);
      const saved = await persistCustomer(nextForm, id);
      if (editing && saved) {
        startEdit({
          id,
          name: saved.name || nextForm.name,
          phone: saved.phone ?? (nextForm.phone || null),
          tax_code: saved.tax_code ?? (nextForm.tax_code || null),
          address: saved.address ?? (nextForm.address || null),
          note: saved.note ?? (nextForm.note || null),
          site_lat: saved.site_lat ?? null,
          site_lng: saved.site_lng ?? null,
          clock_radius_m: saved.clock_radius_m ?? (Number(nextForm.clock_radius_m) || 300),
          map_url: saved.map_url ?? (nextForm.map_url || null),
        });
        setError("");
        setNotice(saved.site_lat != null && saved.site_lng != null ? "Đã lưu vị trí nhà máy." : "Đã lưu khách hàng.");
        return;
      }
      writeForm(empty);
      setEditId("");
      setNotice(nextForm.site_lat && nextForm.site_lng ? "Đã lưu vị trí nhà máy." : "Đã lưu.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được.");
    } finally {
      setSaving(false);
    }
  }

  const rows = useMemo(() => {
    if (!data) return [];
    return tab === "customer" ? data.customers : tab === "contractor" ? data.contractors : tab === "supplier" ? data.suppliers : tab === "worker" ? data.workers : data.engineers;
  }, [data, tab]);
  const shown = useMemo(() => {
    const needle = foldSearch(query);
    if (!needle) return rows;
    return rows.filter((row) => {
      const person = "full_name" in row ? row.full_name : "";
      const party = "name" in row ? row : null;
      return foldSearch([person, party?.name, party?.address, party?.phone, party?.note, party?.tax_code].filter(Boolean).join(" ")).includes(needle);
    });
  }, [query, rows]);

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">{notice}</p> : null}
      {data?.sql ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{data.sql}</p> : null}
      <div role="tablist" className="desk-tabs">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setEditId(""); editIdRef.current = ""; writeForm(empty); setQuery(""); }} className={tab === id ? "is-on" : ""}>
            {label}
          </button>
        ))}
      </div>
      {loading ? <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải kho dữ liệu…</p> : null}
      <div className={`grid items-start gap-4 ${data?.can_write ? "xl:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]" : ""}`}>
      {data?.can_write ? <form ref={formRef} onSubmit={onSubmit} className="order-2 grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 xl:order-1">
        {tab === "customer" ? (
          <p className="text-sm text-slate-600">{editId ? "Đang sửa khách hàng đã chọn. Bổ sung địa chỉ và định vị nhà máy rồi lưu." : "Chọn khách hàng cũ trong danh sách để sửa, hoặc nhập form này để thêm mới."}</p>
        ) : null}
        <input className="field text-sm" placeholder="Tên" value={form.name} onChange={(event) => writeForm({ ...form, name: event.target.value })} required />
        <input className="field text-sm" placeholder="Mô tả" value={form.note} onChange={(event) => writeForm({ ...form, note: event.target.value })} />
        <input className="field text-sm" placeholder="Điện thoại" value={form.phone} onChange={(event) => writeForm({ ...form, phone: event.target.value })} />
        {tab === "customer" || tab === "contractor" || tab === "supplier" ? (
          <input className="field text-sm" placeholder="Mã số thuế" value={form.tax_code} onChange={(event) => writeForm({ ...form, tax_code: event.target.value })} />
        ) : null}
        {tab === "customer" ? (
          <>
            <p className="field-label">Vị trí nhà máy</p>
            <input className="field text-sm" placeholder="Địa chỉ" value={form.address} onChange={(event) => writeForm({ ...form, address: event.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input className="field text-sm" placeholder="Vĩ độ" inputMode="decimal" value={form.site_lat} onChange={(event) => writeForm({ ...form, site_lat: event.target.value })} aria-label="Vĩ độ nhà máy" disabled={data?.location_ready === false} />
              <input className="field text-sm" placeholder="Kinh độ" inputMode="decimal" value={form.site_lng} onChange={(event) => writeForm({ ...form, site_lng: event.target.value })} aria-label="Kinh độ nhà máy" disabled={data?.location_ready === false} />
            </div>
            <input className="field text-sm" placeholder="Bán kính chấm công (m)" inputMode="numeric" value={form.clock_radius_m} onChange={(event) => writeForm({ ...form, clock_radius_m: event.target.value })} aria-label="Bán kính chấm công" disabled={data?.location_ready === false} />
            <input className="field text-sm" placeholder="Link bản đồ" value={form.map_url} onChange={(event) => {
              const map_url = event.target.value;
              const point = mapPoint(map_url);
              writeForm(point && !form.site_lat && !form.site_lng ? { ...form, map_url, site_lat: String(point.lat), site_lng: String(point.lng) } : { ...form, map_url });
            }} disabled={data?.location_ready === false} />
            <button type="button" className="btn btn-secondary text-sm" onClick={() => void pinHere()} disabled={data?.location_ready === false || gpsLoading || saving}>{gpsLoading ? "Đang lấy vị trí…" : "Lấy vị trí hiện tại"}</button>
            {gpsError ? <p className="text-sm text-amber-800">{gpsError}</p> : null}
          </>
        ) : null}
        {tab === "supplier" ? <input className="field text-sm" placeholder="Ngành hàng" value={form.trade} onChange={(event) => writeForm({ ...form, trade: event.target.value })} /> : null}
        {tab === "worker" ? <input className="field text-sm" placeholder="Việc làm" value={form.role_title} onChange={(event) => writeForm({ ...form, role_title: event.target.value })} /> : null}
        {tab === "engineer" ? (
          <LookupField
            label="Tài khoản đăng nhập"
            placeholder="Gõ tên tài khoản"
            text={(data?.accounts || []).find((account) => account.id === form.profile_id)?.full_name || (data?.accounts || []).find((account) => account.id === form.profile_id)?.email || ""}
            options={(data?.accounts || []).map((account) => ({ id: account.id, label: account.full_name || account.email || "Không tên", hint: account.email || "" }))}
            onPick={(option) => writeForm({ ...form, profile_id: option.id })}
          />
        ) : null}
        <button type="submit" disabled={saving || gpsLoading} className="btn btn-primary text-sm">{saving ? "Đang lưu…" : gpsLoading ? "Đang lấy vị trí…" : editId ? "Lưu khách hàng" : "Thêm vào kho"}</button>
        {editId ? <button type="button" className="btn btn-secondary text-sm" onClick={() => { setEditId(""); editIdRef.current = ""; writeForm(empty); }}>Hủy sửa</button> : null}
      </form> : null}
      <div className="order-1 space-y-2 xl:order-2">
        {tab === "customer" ? (
          <input className="field text-sm" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm khách hàng cũ" aria-label="Tìm khách hàng cũ" />
        ) : null}
        <ul className="list-rows overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          {shown.length === 0 ? <li className="px-4 py-6 text-sm text-slate-500">{query.trim() ? "Không thấy khách hàng này." : "Chưa có dòng nào."}</li> : null}
          {shown.map((row) => {
            const person = "full_name" in row ? row : null;
            const party = "name" in row ? row : null;
            const mapped = party && party.site_lat != null && party.site_lng != null
              ? { lat: party.site_lat, lng: party.site_lng }
              : mapPoint(party?.map_url);
            const located = Boolean(mapped);
            const selectable = tab === "customer" && data?.can_write && party;
            const on = Boolean(party && editId === party.id);
            return (
              <li key={row.id} className={`border-b border-slate-100 last:border-0 ${on ? "bg-[#FFF7ED]" : ""}`}>
                {selectable && party ? (
                  <button type="button" className="w-full px-4 py-3 text-left" onClick={() => startEdit(party)} aria-pressed={on}>
                    <p className="font-semibold text-slate-950">{party.name}</p>
                    <p className="mt-0.5 text-sm text-slate-600">{(party.note || "").trim() || "Chưa có mô tả"}</p>
                    <p className="mt-0.5 text-sm text-slate-600">{located && mapped ? `${party.address || "Nhà máy"} · ${mapped.lat}, ${mapped.lng} · bán kính ${party.clock_radius_m || 300} m` : party.address || "Chưa cài vị trí nhà máy"}</p>
                    <span className="mt-2 inline-block text-sm font-semibold text-[#9A3412]">{on ? "Đang sửa" : "Chọn để sửa địa chỉ / định vị"}</span>
                  </button>
                ) : (
                  <div className="px-4 py-3">
                    <p className="font-semibold text-slate-950">{person ? person.full_name : party?.name}</p>
                    <p className="mt-0.5 text-sm text-slate-600">{(person?.note || party?.note || "").trim() || "Chưa có mô tả"}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      </div>
    </div>
  );
}
