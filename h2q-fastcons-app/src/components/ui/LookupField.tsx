"use client";

import { FormEvent, useEffect, useState } from "react";
import { canCreateLookup, lookupHits, type LookupOption } from "@/lib/construction/lookup";
import { invalidate } from "@/lib/api/cache";
import { askConfirm } from "@/components/ui/ConfirmHost";

export type CreateKind = "customer" | "worker";

const CREATE_FORM: Record<CreateKind, { title: string; fields: { key: string; label: string }[] }> = {
  customer: { title: "Tạo khách hàng", fields: [{ key: "phone", label: "Điện thoại" }, { key: "address", label: "Địa chỉ" }] },
  worker: { title: "Tạo công nhân", fields: [{ key: "phone", label: "Điện thoại" }, { key: "role_title", label: "Việc làm" }] },
};

export function LookupField({
  label,
  options,
  text,
  onPick,
  onCreate,
  createKind,
  placeholder,
}: {
  label: string;
  options: LookupOption[];
  text: string;
  onPick: (option: LookupOption) => void;
  onCreate?: (name: string) => void;
  createKind?: CreateKind;
  placeholder?: string;
}) {
  const [query, setQuery] = useState(text);
  const [open, setOpen] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  useEffect(() => {
    setQuery(text);
  }, [text]);
  const hits = lookupHits(options, query);
  const create = (Boolean(onCreate) || Boolean(createKind)) && canCreateLookup(options, query);

  return (
    <div className="relative">
      {label ? <span className="field-label mb-1 block">{label}</span> : null}
      <input
        className="field text-sm"
        aria-label={label}
        placeholder={placeholder || label}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 160)}
      />
      {open ? (
        <ul className="list-rows absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl bg-white py-1 shadow-lg ring-1 ring-slate-200">
          {hits.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                data-quiet
                className="min-h-11 w-full px-3 text-left text-sm hover:bg-slate-50"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onPick(option);
                  setQuery(option.label);
                  setOpen(false);
                }}
              >
                {option.label}
                {option.hint ? <span className="block text-xs text-slate-500">{option.hint}</span> : null}
              </button>
            </li>
          ))}
          {create ? (
            <li>
              <button
                type="button"
                data-quiet
                className="min-h-11 w-full px-3 text-left text-sm font-semibold text-[#9A3412] hover:bg-[#FFF7ED]"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  const name = query.trim();
                  setOpen(false);
                  if (createKind) {
                    setDraftName(name);
                    return;
                  }
                  onCreate?.(name);
                }}
              >
                Tạo mới: {query.trim()}
              </button>
            </li>
          ) : null}
          {!hits.length && !create ? <li className="px-3 py-2 text-sm text-slate-500">Không có trong danh sách.</li> : null}
        </ul>
      ) : null}
      {draftName !== null && createKind ? (
        <QuickCreate
          kind={createKind}
          name={draftName}
          onClose={() => setDraftName(null)}
          onSaved={(option) => {
            onPick(option);
            setQuery(option.label);
            setDraftName(null);
          }}
        />
      ) : null}
    </div>
  );
}

function QuickCreate({
  kind,
  name,
  onClose,
  onSaved,
}: {
  kind: CreateKind;
  name: string;
  onClose: () => void;
  onSaved: (option: LookupOption) => void;
}) {
  const form = CREATE_FORM[kind];
  const [values, setValues] = useState<Record<string, string>>({ name });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    const title = values.name.trim();
    if (!title) {
      setError("Nhập tên.");
      return;
    }
    if (!(await askConfirm(`Thêm ${title} vào kho?`))) return;
    setBusy(true);
    setError("");
    const response = await fetch("/api/directory", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, ...values, name: title }),
    });
    const body = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    setBusy(false);
    if (!response.ok || !body.id) {
      setError(body.message || "Không tạo được.");
      return;
    }
    invalidate("/api/directory");
    onSaved({ id: body.id, label: title, hint: values.role_title || values.phone || "" });
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={form.title} onClick={onClose}>
      <form className="w-full max-w-md space-y-3 rounded-3xl bg-white p-4 shadow-xl" onClick={(event) => event.stopPropagation()} onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => void save(event)}>
        <h2 className="text-lg font-semibold text-slate-950">{form.title}</h2>
        <input className="field text-sm" aria-label="Tên" value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} required />
        {form.fields.map((field) => (
          <input key={field.key} className="field text-sm" aria-label={field.label} placeholder={field.label} value={values[field.key] || ""} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })} />
        ))}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary min-h-11 flex-1 text-sm" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary min-h-11 flex-1 text-sm" disabled={busy}>{busy ? "Đang lưu…" : "Lưu vào kho"}</button>
        </div>
      </form>
    </div>
  );
}
