# Supabase cho H2Q Cons

Supabase là nơi giữ tài khoản, công trình, phiếu khối lượng, nhật ký và ảnh. App Next.js trên Vercel chỉ là giao diện.

## 1. Project mới

1. Tạo project trên [supabase.com](https://supabase.com).
2. **Authentication → Providers → Email**: bật Email.
3. Tắt **Confirm email** nếu đội hiện trường không mở hộp thư để bấm link xác nhận.
4. **Project Settings → API**: copy Project URL và `anon` key vào `.env.local` / Vercel.

## 2. Chạy SQL

Với project mới, mở **SQL Editor** và chạy các file trong `migrations` theo tên: `20261102120000_base.sql`, rồi sổ cái, thiết bị, lương, `20261216240000_load_speed.sql`, `20261217120000_worker_care.sql`, `20261220150000_survey_reuse_project.sql`, `20261220160000_site_papers.sql`, `20261220170000_fix_new_systems.sql`, `20261222120000_lock_access.sql`, `20261224100000_staff_clock.sql`, `20261224110000_supplier_catalog.sql`, `20261224120000_clock_credit.sql`, `20261225100000_customer_location.sql`, `20261225120000_copy_quote_boq.sql`, `20261227120000_hr_payroll.sql`, `20261227140000_query_speed.sql`, `20261227200000_claim_photo.sql`, `20261228100000_leave_requests.sql`, `20261228150000_payroll_read.sql` và `20261229120000_gps_fail.sql`. File gốc tạo bảng, quyền theo dòng, bucket `site-photos`, và trigger: user đầu tiên là `admin`. Cơ sở đã chạy bản file rời thì không chạy lại file gốc. Cơ sở đang chạy chỉ dán các file `*_run_*.sql` chưa chạy, cuối cùng là `20261225101000_run_customer_location.sql`, `20261225121000_run_copy_quote_boq.sql`, `20261227121000_run_hr_payroll.sql`, `20261227140000_query_speed.sql`, `20261227201000_run_claim_photo.sql` rồi `20261228101000_run_leave_requests.sql`, `20261228151000_run_payroll_read.sql`, `20261229121000_run_gps_fail.sql`, `20261231101000_run_gps_accuracy.sql`.

## 3. Dữ liệu tối thiểu

Sau khi tạo user bằng Authentication → Users → Add user (hoặc đăng ký), chạy trong SQL Editor. Đổi email cho đúng.

```sql
insert into public.projects (code, name, status)
values ('CT-01', 'Công trình mẫu', 'Open');

insert into public.project_members (project_id, user_id, member_role)
select p.id, pr.id, 'admin'
from public.projects p
join public.profiles pr on pr.email = 'duongcanhquan@gmail.com'
where p.code = 'CT-01';

insert into public.tasks (project_id, code, subject)
select id, 'HM-01', 'Móng' from public.projects where code = 'CT-01';

insert into public.boq_items (project_id, task_id, code, description, unit, planned_qty, rate)
select p.id, t.id, 'BT-01', 'Bê tông móng', 'm3', 100, 1500000
from public.projects p
join public.tasks t on t.project_id = p.id and t.code = 'HM-01'
where p.code = 'CT-01';
```

Admin đăng nhập rồi vào biểu tượng người dùng để tạo, sửa, xóa tài khoản và phân công công trình. Phần quản lý tài khoản đã nằm trong file gốc.

Nếu tài khoản `duongcanhquan@gmail.com` được tạo trước khi chạy SQL, gán lại quyền admin:

```sql
insert into public.profiles (id, email, full_name, app_role)
select id, email, 'Admin', 'admin'
from auth.users
where email = 'duongcanhquan@gmail.com'
on conflict (id) do update set app_role = 'admin', email = excluded.email;
```

Vùng GPS của công trình, nếu cần, là JSON `{"ring":[[vĩ độ, kinh độ], ...]}` với ít nhất 3 điểm, ghi vào `projects.geofence`.

## 4. Biến trên Vercel

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
```

Khóa publishable được phép có mặt trên trình duyệt. `SUPABASE_SECRET_KEY` chỉ để trên Vercel, không thêm tiền tố `NEXT_PUBLIC_`. Đó là Secret key trong Supabase → Project Settings → API Keys. Admin cần khóa này để tạo và xóa tài khoản.

Telegram tuỳ chọn, chỉ trên server: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`. Bật gửi tin bằng `update public.app_settings set telegram_enabled = 1 where id = 1`.
