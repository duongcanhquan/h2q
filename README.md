# H2Q — Headless Construction ERP

Monorepo quản lý thi công [h2q.com.vn](https://h2q.com.vn).

| Thư mục | Vai trò |
|---------|---------|
| `h2q_core/` | Frappe app: R2, Telegram, HR seed, H2Q Settings, Measurement APIs, Supabase push |
| `h2q-fastcons-app/` | Next.js PWA FastCons (Vercel) — đăng nhập, báo cáo, duyệt trên Supabase |
| `docs/` | Cài đặt, biến môi trường, sơ đồ hệ thống đang chạy |
| `buildsuite_src/` | Reference BuildSuite (không deploy từ monorepo) |
| `h2q_erp/` | frappe_docker reference |

## Tài liệu vận hành

| Doc | Nội dung |
|-----|----------|
| [`docs/HE_THONG.md`](docs/HE_THONG.md) | Việc đang chạy trên PWA và file SQL cần nhớ |
| [`docs/SETUP_ENV_AND_DATA.md`](docs/SETUP_ENV_AND_DATA.md) | Biến số, secrets, dữ liệu master |
| [`docs/INSTALL.md`](docs/INSTALL.md) | Lộ trình cài Frappe → Supabase → Vercel |
| [`docs/H2Q_SETTINGS.md`](docs/H2Q_SETTINGS.md) | Knob Desk Settings của h2q_core |

## Dev nhanh (frontend)

App hiện trường chạy bằng GitHub + Vercel + Supabase. Không cần Frappe.

```bash
cd h2q-fastcons-app
cp .env.example .env.local
npm install && npm run dev
```

SQL và dữ liệu mẫu: `h2q-fastcons-app/supabase/README.md`.

## Remote

https://github.com/duongcanhquan/h2q
