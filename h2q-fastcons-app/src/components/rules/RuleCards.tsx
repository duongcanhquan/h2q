"use client";

import { CARD_BANDS, type CardId } from "@/lib/rules/score";

const TONE: Record<CardId, { bg: string; ring: string; ink: string; chip: string }> = {
  cai_tien: { bg: "bg-[#ECFDF5]", ring: "ring-[#6EE7B7]", ink: "text-[#065F46]", chip: "bg-[#059669]" },
  vang: { bg: "bg-[#FFFBEB]", ring: "ring-[#FCD34D]", ink: "text-[#92400E]", chip: "bg-[#D97706]" },
  cam: { bg: "bg-[#FFF7ED]", ring: "ring-[#FDBA74]", ink: "text-[#9A3412]", chip: "bg-[#EA580C]" },
  do: { bg: "bg-[#FEF2F2]", ring: "ring-[#FCA5A5]", ink: "text-[#991B1B]", chip: "bg-[#DC2626]" },
};

function CardArt({ id }: { id: CardId }) {
  if (id === "cai_tien") {
    return (
      <svg viewBox="0 0 160 88" className="h-20 w-full" aria-hidden>
        <circle cx="48" cy="30" r="12" fill="#059669" />
        <circle cx="80" cy="26" r="14" fill="#047857" />
        <circle cx="112" cy="30" r="12" fill="#059669" />
        <rect x="28" y="50" width="104" height="22" rx="8" fill="#A7F3D0" />
        <text x="80" y="65" textAnchor="middle" fontSize="11" fill="#065F46">Họp đầu ca</text>
      </svg>
    );
  }
  if (id === "vang") {
    return (
      <svg viewBox="0 0 160 88" className="h-20 w-full" aria-hidden>
        <rect x="38" y="14" width="54" height="62" rx="6" fill="#FDE68A" stroke="#D97706" />
        <rect x="48" y="26" width="34" height="4" rx="2" fill="#92400E" />
        <rect x="48" y="36" width="28" height="4" rx="2" fill="#92400E" />
        <circle cx="112" cy="46" r="20" fill="#FEF3C7" stroke="#D97706" strokeWidth="3" />
        <path d="M112 46 L112 34 M112 46 L122 46" stroke="#92400E" strokeWidth="3" strokeLinecap="round" />
        <text x="112" y="78" textAnchor="middle" fontSize="10" fill="#92400E">CAPA 24h</text>
      </svg>
    );
  }
  if (id === "cam") {
    return (
      <svg viewBox="0 0 160 88" className="h-20 w-full" aria-hidden>
        <rect x="24" y="28" width="18" height="44" fill="#FDBA74" />
        <rect x="118" y="28" width="18" height="44" fill="#FDBA74" />
        <rect x="42" y="40" width="76" height="10" fill="#EA580C" />
        <rect x="42" y="56" width="76" height="10" fill="#EA580C" />
        <text x="80" y="24" textAnchor="middle" fontSize="11" fill="#9A3412">Dừng phân đoạn</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 88" className="h-20 w-full" aria-hidden>
      <rect x="46" y="16" width="68" height="56" rx="8" fill="#FECACA" stroke="#DC2626" strokeWidth="3" />
      <text x="80" y="50" textAnchor="middle" fontSize="16" fontWeight="700" fill="#991B1B">STOP</text>
    </svg>
  );
}

export function RuleCards() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {CARD_BANDS.map((band) => {
        const tone = TONE[band.id];
        return (
          <article key={band.id} className={`rounded-2xl p-4 ring-1 ${tone.bg} ${tone.ring}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className={`text-lg font-semibold ${tone.ink}`}>{band.label}</h3>
              <span className={`rounded-full px-2 py-1 text-xs font-semibold text-white ${tone.chip}`}>{band.id === "cai_tien" ? "Nhắc" : band.label.replace("Thẻ ", "")}</span>
            </div>
            <CardArt id={band.id} />
            <dl className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-white/80 px-2 py-2"><dt className="text-slate-500">Ngày</dt><dd className={`font-semibold ${tone.ink}`}>{band.day}</dd></div>
              <div className="rounded-xl bg-white/80 px-2 py-2"><dt className="text-slate-500">Tuần</dt><dd className={`font-semibold ${tone.ink}`}>{band.week}</dd></div>
              <div className="rounded-xl bg-white/80 px-2 py-2"><dt className="text-slate-500">Tháng</dt><dd className={`font-semibold ${tone.ink}`}>{band.month}</dd></div>
            </dl>
            <p className="mt-3 text-sm text-slate-700">{band.action}</p>
          </article>
        );
      })}
    </div>
  );
}

export function ScoreMeters({ day, week, month }: { day: number; week: number; month: number }) {
  const rows = [
    { label: "Ngày", value: day, max: 70 },
    { label: "Tuần", value: week, max: 500 },
    { label: "Tháng", value: month, max: 1500 },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {rows.map((row) => {
        const pct = Math.min(100, Math.round((row.value / row.max) * 100));
        const color = pct > 100 || row.value > row.max ? "#DC2626" : pct >= 66 ? "#EA580C" : pct >= 37 ? "#D97706" : "#059669";
        return (
          <article key={row.label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{row.label}</h3>
            <p className="mt-1 text-2xl font-semibold text-slate-950">{row.value}<span className="text-sm font-medium text-slate-500"> / {row.max}</span></p>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${row.label} ${row.value} trên ${row.max}`}>
              <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
