"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { RuleTabId } from "@/lib/rules/meiko";

function subscribeMotion(onStoreChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function motionReduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const SCENES: Record<RuleTabId, { id: string; title: string; steps: string[] }[]> = {
  vao: [
    { id: "the", title: "Làm thẻ cổng", steps: ["Nộp hồ sơ trước 15 ngày", "Gửi scan tới hành chính", "Nhận thẻ Thứ 2 hàng tuần"] },
    { id: "dao-tao", title: "Đào tạo rồi mới vào", steps: ["Học quy định Meiko", "Làm bài và cam kết", "Dán tem trên mũ bảo hộ"] },
    { id: "buoc", title: "Vào thi công", steps: ["Xin giấy phép", "Họp 8h15 tại QLTC", "Thi công có giám sát"] },
  ],
  "noi-quy": [
    { id: "the-deo", title: "Vào nhà máy", steps: ["Đeo thẻ được cấp", "Mặc đồng phục nhà thầu", "Đi đúng khu đã đăng ký"] },
    { id: "ss", title: "Thẻ SS Meiko", steps: ["Thẻ xanh: nhắc rồi lập biên bản", "2 thẻ xanh = 1 thẻ vàng", "2 thẻ vàng = 1 thẻ đỏ"] },
    { id: "mte", title: "H2Q chấm theo MTE", steps: ["Đọc đủ nội quy SS", "Điểm lấy theo Excel MTE", "Hotline 0904882045"] },
  ],
  the: [
    { id: "cong", title: "Một lỗi vào sổ", steps: ["Ghi lỗi 10 điểm", "Cộng ngày, tuần, tháng", "Thẻ đổi màu theo ngưỡng"] },
    { id: "tai", title: "Tái phạm 30 ngày", steps: ["Lần 1: 10 điểm", "Lần 2: 12 điểm", "Lần 3 trở đi: 15 điểm"] },
    { id: "muoi-lam", title: "Ba lỗi 15 điểm", steps: ["Lỗi 15 điểm thứ nhất", "Lỗi 15 điểm thứ hai", "Lỗi thứ ba: thẻ đỏ ngay"] },
  ],
  "giay-phep": [
    { id: "nop", title: "Nộp giấy thi công", steps: ["Z2703-01, 02, 03", "Kèm biên bản đào tạo", "ATVSLĐ trước 1 ngày làm việc"] },
    { id: "hien", title: "Giấy phải treo hiện trường", steps: ["In bản đã duyệt", "Treo tại khu thi công", "Hết hạn thì xin lại"] },
    { id: "doi", title: "Đổi người hoặc máy", steps: ["Phát hiện thay đổi", "Đăng ký bổ sung", "Mới được làm tiếp"] },
  ],
  lua: [
    { id: "xin", title: "Xin lửa", steps: ["Nộp trước 16:00 hôm trước", "Chuẩn bị 2 bình ABC", "Nhận giấy đỏ tại hiện trường"] },
    { id: "lam", title: "Khi hàn cắt", steps: ["Che chắn xung quanh", "Cách vật cháy 10 m", "Có người giám sát"] },
    { id: "xong", title: "Sau khi xong", steps: ["Dọn sạch hiện trường", "Đợi 30 phút kiểm tra", "Ký và trả giấy cho SC"] },
  ],
  "tren-cao": [
    { id: "xin", title: "Xin làm trên cao", steps: ["Nộp Z2703-09 trước 15:00", "QLTC kiểm tra hiện trường", "Giấy chỉ hiệu lực trong ngày"] },
    { id: "deo", title: "Khi đang làm", steps: ["Đeo dây vào chỗ chắc", "Trên 6 m thêm lưới", "Cấm đùa, cấm rượu bia"] },
    { id: "giao", title: "Giàn giáo", steps: ["Duyệt biện pháp", "Nghiệm thu rồi mới dùng", "Không di chuyển khi có người"] },
  ],
  "chat-thai": [
    { id: "loai", title: "Phân loại", steps: ["Thường: gỗ, giấy, sắt", "Nguy hại: sơn, dầu, bóng đèn", "Nước thải phải thu gom"] },
    { id: "luu", title: "Lưu tạm trong ngày", steps: ["Có mái che", "Có biển từng loại", "Nguy hại đựng kín"] },
    { id: "giao", title: "Bàn giao", steps: ["Báo CT trước", "Đủ nhà thầu, CT, LG", "Ký biên bản Z1801-04"] },
  ],
  kho: [
    { id: "xin", title: "Xin lập kho tạm", steps: ["Làm công văn", "Ghi vị trí và quy mô", "QLTC xin hành chính duyệt"] },
    { id: "bien", title: "Biển trước kho", steps: ["Tên khu vực", "Tên nhà thầu", "Người chịu trách nhiệm"] },
    { id: "giu", title: "Giữ kho", steps: ["5S và an toàn điện", "MSDS hóa chất", "Cắt điện khi không có người"] },
  ],
  "su-co": [
    { id: "bao", title: "Báo sự cố", steps: ["Dừng việc nguy hiểm", "Gọi 0904882045", "Báo QLTC ngay"] },
    { id: "giu", title: "Giữ hiện trường", steps: ["Cứu người trước", "Không xóa dấu vết", "Phối hợp điều tra"] },
    { id: "giao", title: "Bàn giao", steps: ["Nghiệm thu hệ thống", "Ký bàn giao", "Xuất hóa đơn 100%"] },
  ],
  loi: [
    { id: "tim", title: "Tra một lỗi", steps: ["Gõ số lỗi hoặc từ khóa", "Mở đúng nhóm", "Đọc việc khắc phục"] },
    { id: "diem", title: "Đọc điểm", steps: ["Điểm gốc 1 đến 15", "Tái phạm nhân hệ số", "Cộng vào ngày tuần tháng"] },
    { id: "capa", title: "Làm CAPA", steps: ["Dừng việc nếu cần", "Khắc phục theo hướng dẫn", "Báo người phụ trách"] },
  ],
};

export function RuleMotion({ tab }: { tab: RuleTabId }) {
  const scenes = SCENES[tab];
  const [scene, setScene] = useState(0);
  const [step, setStep] = useState(0);
  const reduce = useSyncExternalStore(subscribeMotion, motionReduced, () => false);

  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => {
      setStep((current) => {
        if (current >= 2) {
          setScene((value) => (value + 1) % scenes.length);
          return 0;
        }
        return current + 1;
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [reduce, scenes.length]);

  const current = scenes[scene] || scenes[0];
  return (
    <section id={tab === "the" ? "the-dong" : `dong-${tab}`} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-950">Hình động ghi nhớ</h3>
        <div className="phone-chips flex flex-wrap gap-2">
          {scenes.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${index === scene ? "bg-[#EA580C] text-[#111111]" : "bg-slate-50 text-slate-700 ring-1 ring-slate-200"}`}
              onClick={() => {
                setScene(index);
                setStep(0);
              }}
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl bg-[#FFF7ED] px-3 py-4">
        <svg viewBox="0 0 320 72" className="h-16 w-full" aria-hidden>
          <path d="M36 36 H284" stroke="#FDBA74" strokeWidth="6" strokeLinecap="round" />
          <path
            d="M36 36 H284"
            stroke="#EA580C"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="248"
            strokeDashoffset={248 - (step / 2) * 248}
            className={reduce ? "" : "transition-[stroke-dashoffset] duration-500"}
          />
          {[0, 1, 2].map((index) => {
            const x = 36 + index * 124;
            const active = index <= step;
            return (
              <g key={index}>
                <circle cx={x} cy="36" r={active ? 16 : 13} fill={active ? "#EA580C" : "#FFFFFF"} stroke="#EA580C" strokeWidth="3" />
                <text x={x} y="41" textAnchor="middle" fontSize="13" fontWeight="700" fill={active ? "#111111" : "#9A3412"}>{index + 1}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <ol className="mt-3 grid gap-2 sm:grid-cols-3">
        {current.steps.map((label, index) => (
          <li
            key={label}
            className={`rounded-2xl px-3 py-4 text-sm font-semibold transition-colors duration-300 ${index <= step ? "bg-[#FFF7ED] text-[#9A3412] ring-1 ring-[#FDBA74]" : "bg-slate-50 text-slate-500"}`}
          >
            <span className="mb-2 flex size-8 items-center justify-center rounded-full bg-white text-sm font-bold text-[#9A3412] ring-1 ring-[#FDBA74]">{index + 1}</span>
            <span className="block text-xs text-slate-500">Bước {index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
    </section>
  );
}
