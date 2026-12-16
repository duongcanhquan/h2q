-- Sổ cái nội bộ theo Thông tư 99/2025/TT-BTC (thay Thông tư 200 từ năm tài chính 2026), phần tài khoản nhà thầu xây lắp.
-- Bút toán đã ghi không sửa và không xóa. Muốn sửa thì ghi bút toán đảo.
-- Chạy trên Supabase project uaxdbaeyhqcyllksrfiu.

create table if not exists public.gl_accounts (
  code text primary key,
  name text not null,
  normal text not null check (normal in ('no', 'co'))
);

insert into public.gl_accounts (code, name, normal) values
  ('111', 'Tiền mặt', 'no'),
  ('112', 'Tiền gửi không kỳ hạn', 'no'),
  ('128', 'Đầu tư nắm giữ đến ngày đáo hạn', 'no'),
  ('131', 'Phải thu của khách hàng', 'no'),
  ('133', 'Thuế GTGT được khấu trừ', 'no'),
  ('136', 'Phải thu nội bộ', 'no'),
  ('138', 'Phải thu khác', 'no'),
  ('141', 'Tạm ứng', 'no'),
  ('152', 'Nguyên liệu, vật liệu', 'no'),
  ('154', 'Chi phí sản xuất, kinh doanh dở dang', 'no'),
  ('156', 'Hàng hóa', 'no'),
  ('211', 'Tài sản cố định hữu hình', 'no'),
  ('214', 'Hao mòn tài sản cố định', 'co'),
  ('242', 'Chi phí chờ phân bổ', 'no'),
  ('331', 'Phải trả cho người bán', 'co'),
  ('333', 'Thuế và các khoản phải nộp Nhà nước', 'co'),
  ('334', 'Phải trả người lao động', 'co'),
  ('335', 'Chi phí phải trả', 'co'),
  ('338', 'Phải trả, phải nộp khác', 'co'),
  ('341', 'Vay và nợ thuê tài chính', 'co'),
  ('411', 'Vốn đầu tư của chủ sở hữu', 'co'),
  ('421', 'Lợi nhuận sau thuế chưa phân phối', 'co'),
  ('511', 'Doanh thu bán hàng và cung cấp dịch vụ', 'co'),
  ('515', 'Doanh thu hoạt động tài chính', 'co'),
  ('521', 'Các khoản giảm trừ doanh thu', 'no'),
  ('632', 'Giá vốn hàng bán', 'no'),
  ('635', 'Chi phí tài chính', 'no'),
  ('641', 'Chi phí bán hàng', 'no'),
  ('642', 'Chi phí quản lý doanh nghiệp', 'no'),
  ('711', 'Thu nhập khác', 'co'),
  ('811', 'Chi phí khác', 'no'),
  ('821', 'Chi phí thuế thu nhập doanh nghiệp', 'no'),
  ('911', 'Xác định kết quả kinh doanh', 'co')
on conflict (code) do update set name = excluded.name, normal = excluded.normal;

create table if not exists public.gl_journals (
  id uuid primary key default gen_random_uuid(),
  seq int not null unique check (seq > 0),
  code text not null unique,
  voucher_date date not null,
  description text not null,
  source_no text,
  image_url text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.gl_lines (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.gl_journals (id) on delete restrict,
  account_code text not null references public.gl_accounts (code),
  partner text not null default '',
  project_code text not null default '',
  debit numeric not null default 0 check (debit >= 0 and debit = trunc(debit)),
  credit numeric not null default 0 check (credit >= 0 and credit = trunc(credit)),
  check ((debit > 0 and credit = 0) or (credit > 0 and debit = 0))
);

alter table public.gl_journals add column if not exists source_no text;
alter table public.gl_lines add column if not exists project_code text not null default '';

create index if not exists gl_lines_account on public.gl_lines (account_code);
create index if not exists gl_journals_date on public.gl_journals (voucher_date desc);

grant select on public.gl_accounts, public.gl_journals, public.gl_lines to authenticated;

alter table public.gl_accounts enable row level security;
alter table public.gl_journals enable row level security;
alter table public.gl_lines enable row level security;

drop policy if exists gl_accounts_select on public.gl_accounts;
create policy gl_accounts_select on public.gl_accounts
for select to authenticated
using (public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));

drop policy if exists gl_journals_select on public.gl_journals;
create policy gl_journals_select on public.gl_journals
for select to authenticated
using (public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));

drop policy if exists gl_lines_select on public.gl_lines;
create policy gl_lines_select on public.gl_lines
for select to authenticated
using (public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));

drop policy if exists projects_select_accountant on public.projects;
create policy projects_select_accountant on public.projects
for select to authenticated
using (public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));

create or replace function public.post_gl_journal(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date date;
  v_desc text;
  v_source text;
  v_image text;
  v_seq int;
  v_id uuid;
  v_line jsonb;
  v_account text;
  v_partner text;
  v_project text;
  v_debit numeric;
  v_credit numeric;
  v_sum_debit numeric := 0;
  v_sum_credit numeric := 0;
  v_count int := 0;
begin
  if not (public.has_duty('ke_toan') or public.has_duty('ke_toan_truong')) then
    raise exception 'Chỉ kế toán được ghi sổ.';
  end if;
  v_date := (p_body->>'date')::date;
  v_desc := btrim(coalesce(p_body->>'description', ''));
  v_source := nullif(btrim(coalesce(p_body->>'source_no', '')), '');
  v_image := nullif(btrim(coalesce(p_body->>'image_url', '')), '');
  if v_desc = '' then
    raise exception 'Nhập diễn giải.';
  end if;
  if jsonb_typeof(p_body->'lines') <> 'array' or jsonb_array_length(p_body->'lines') < 2 then
    raise exception 'Một bút toán cần ít nhất hai dòng.';
  end if;

  perform pg_advisory_xact_lock(hashtext('gl_journals'));
  select coalesce(max(seq), 0) + 1 into v_seq from public.gl_journals;
  insert into public.gl_journals (seq, code, voucher_date, description, source_no, image_url, created_by)
  values (v_seq, 'NK-' || lpad(v_seq::text, 5, '0'), v_date, v_desc, v_source, v_image, auth.uid())
  returning id into v_id;

  for v_line in select value from jsonb_array_elements(p_body->'lines')
  loop
    v_account := btrim(coalesce(v_line->>'account', ''));
    v_partner := btrim(coalesce(v_line->>'partner', ''));
    v_project := btrim(coalesce(v_line->>'project', ''));
    v_debit := coalesce((v_line->>'debit')::numeric, 0);
    v_credit := coalesce((v_line->>'credit')::numeric, 0);
    if not exists (select 1 from public.gl_accounts where code = v_account) then
      raise exception 'Không có tài khoản %', v_account;
    end if;
    if v_account in ('411', '421', '911') and not public.has_duty('ke_toan_truong') then
      raise exception 'Chỉ kế toán trưởng hoặc giám đốc được ghi vốn, kết chuyển hoặc chốt lãi lỗ.';
    end if;
    if (v_debit > 0 and v_credit > 0) or (v_debit = 0 and v_credit = 0) or v_debit < 0 or v_credit < 0 or v_debit <> trunc(v_debit) or v_credit <> trunc(v_credit) then
      raise exception 'Mỗi dòng chỉ ghi một bên Nợ hoặc Có, bằng số nguyên đồng.';
    end if;
    if v_account in ('131', '136', '138', '141', '331', '334', '338') and v_partner = '' then
      raise exception 'Tài khoản % cần tên đối tượng công nợ.', v_account;
    end if;
    if v_account in ('154', '511', '632') and v_project = '' then
      raise exception 'Tài khoản % phải ghi mã công trình.', v_account;
    end if;
    if v_project <> '' and not exists (select 1 from public.projects where code = v_project) then
      raise exception 'Không có công trình %.', v_project;
    end if;
    insert into public.gl_lines (journal_id, account_code, partner, project_code, debit, credit)
    values (v_id, v_account, v_partner, v_project, v_debit, v_credit);
    v_sum_debit := v_sum_debit + v_debit;
    v_sum_credit := v_sum_credit + v_credit;
    v_count := v_count + 1;
  end loop;

  if v_count < 2 or v_sum_debit <> v_sum_credit or v_sum_debit <= 0 then
    raise exception 'Tổng Nợ phải bằng tổng Có và lớn hơn 0.';
  end if;

  return jsonb_build_object('id', v_id, 'code', 'NK-' || lpad(v_seq::text, 5, '0'));
end;
$$;

revoke all on function public.post_gl_journal(jsonb) from public;
grant execute on function public.post_gl_journal(jsonb) to authenticated;
