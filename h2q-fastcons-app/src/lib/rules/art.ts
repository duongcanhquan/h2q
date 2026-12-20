import type { RuleTabId } from "./meiko.ts";

export type RuleArtItem = { src: string; alt: string; caption: string };

const ART: Record<RuleTabId, RuleArtItem[]> = {
  vao: [
    { src: "/rules-art/the-nt1.webp", alt: "Trang cấp thẻ NT1 trong Z0810", caption: "Thẻ NT1: nhà thầu thường xuyên" },
    { src: "/rules-art/the-nt2.webp", alt: "Trang cấp thẻ NT2 trong Z0810", caption: "Thẻ NT2: nhà thầu không thường xuyên" },
    { src: "/rules-art/the-khach.webp", alt: "Trang thẻ khách GUEST CARD", caption: "Thẻ khách G-01 đến G-50" },
    { src: "/rules-art/the-uv-tt.webp", alt: "Trang thẻ ứng viên và thẻ tạm", caption: "Thẻ ứng viên UV và thẻ tạm TT" },
    { src: "/rules-art/dao-tao-mu.webp", alt: "Trang đào tạo và tem mũ Z2703", caption: "Tem hoàn thành đào tạo trên mũ" },
  ],
  "noi-quy": [
    { src: "/rules-art/ss-the-do.webp", alt: "Bảng thẻ đỏ nội quy SS", caption: "Thẻ đỏ SS Meiko" },
    { src: "/rules-art/ss-the-vang-xanh.webp", alt: "Bảng thẻ vàng và xanh nội quy SS", caption: "Thẻ vàng và thẻ xanh SS" },
  ],
  the: [
    { src: "/rules-art/ss-the-do.webp", alt: "Bảng thẻ đỏ nội quy SS để đối chiếu", caption: "Thẻ đỏ SS: đối chiếu, điểm H2Q lấy Excel MTE" },
    { src: "/rules-art/ss-the-vang-xanh.webp", alt: "Bảng thẻ vàng và xanh SS để đối chiếu", caption: "Thẻ vàng và xanh SS: đối chiếu, điểm H2Q lấy Excel MTE" },
  ],
  "giay-phep": [
    { src: "/rules-art/z2703-bia.webp", alt: "Bìa quy trình quản lý thi công Z2703", caption: "Z2703 quy trình quản lý thi công" },
    { src: "/rules-art/dao-tao-mu.webp", alt: "Đào tạo nhà thầu trước khi vào cổng", caption: "Chỉ người đã đào tạo mới vào nhà máy" },
  ],
  lua: [
    { src: "/rules-art/lua-so-do.webp", alt: "Sơ đồ giấy phép sử dụng lửa Z2701", caption: "Sơ đồ xin giấy phép lửa trước 16:00" },
  ],
  "tren-cao": [
    { src: "/rules-art/tren-cao.webp", alt: "Trang quy định thi công trên cao TLĐK 05", caption: "Từ 2 m phải có giấy phép và dây an toàn" },
  ],
  "chat-thai": [
    { src: "/rules-art/chat-thai.webp", alt: "Trang quản lý chất thải thi công Z1801", caption: "Phân loại, lưu tạm, bàn giao CT và LG" },
  ],
  kho: [
    { src: "/rules-art/kho.webp", alt: "Trang kho vật tư TLĐK 06", caption: "Kho, gia công, văn phòng QLTC tạm" },
  ],
  "su-co": [
    { src: "/rules-art/z2703-bia.webp", alt: "Z2703 phần sự cố và bàn giao", caption: "Báo sự cố, dừng việc, bàn giao" },
    { src: "/rules-art/ss-the-do.webp", alt: "Nội quy SS phần sự cố", caption: "Sự cố phải báo ngay theo nội quy SS" },
  ],
  loi: [
    { src: "/rules-art/tren-cao.webp", alt: "Ví dụ lỗi làm việc trên cao", caption: "Ví dụ nhóm trên cao: dây an toàn, lan can, thang" },
    { src: "/rules-art/lua-so-do.webp", alt: "Ví dụ lỗi sử dụng lửa", caption: "Ví dụ nhóm lửa: giấy phép, bình chữa cháy" },
  ],
};

export function artForTab(tab: RuleTabId): RuleArtItem[] {
  return ART[tab];
}
