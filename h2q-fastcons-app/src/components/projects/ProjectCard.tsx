export function progressLabel(source?: string) {
  if (source === "BOQ Amount") return "theo giá trị";
  if (source === "Project Percent Complete") return "theo dự án";
  return "theo khối lượng";
}

export function projectStatusLabel(status?: string | null) {
  const s = (status || "Open").toLowerCase();
  if (s === "open" || s.includes("progress")) return "Đang thi công";
  if (s.includes("hold")) return "Tạm dừng";
  if (s.includes("complet")) return "Hoàn thành";
  if (s.includes("cancel")) return "Đã hủy";
  return status || "Đang thi công";
}

export function statusTone(status?: string) {
  const s = (status || "Open").toLowerCase();
  if (s === "sap_bat_dau" || s === "thuc_dia" || s === "cho_valid") return "bg-[#FFF7ED] text-[#9A3412]";
  if (s === "xong" || s.includes("complet")) return "bg-emerald-100 text-emerald-800";
  if (s === "tam_dung" || s === "huy" || s.includes("cancel") || s.includes("hold")) return "bg-slate-200 text-slate-700";
  if (s.includes("overdue")) return "bg-red-100 text-red-800";
  return "bg-blue-100 text-blue-800";
}

export function projectPercent(project: {
  percent_complete_display?: number | null;
  boq_progress_percent?: number | null;
  percent_complete?: number;
}) {
  return Math.round(
    Number(project.percent_complete_display ?? project.boq_progress_percent ?? project.percent_complete ?? 0),
  );
}
