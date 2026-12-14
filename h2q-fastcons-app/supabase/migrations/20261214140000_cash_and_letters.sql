-- Cash book S07-DN and incoming/outgoing letter registers.
-- Posted vouchers and issued numbers are insert-only.

create table if not exists public.cash_books (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete restrict,
  name text not null,
  opening_balance numeric not null default 0,
  opening_on date not null default current_date,
  created_at timestamptz not null default now(),
  check (opening_balance >= 0 and opening_balance = trunc(opening_balance))
);

create unique index if not exists cash_books_one_project
  on public.cash_books (project_id) where project_id is not null;
create unique index if not exists cash_books_one_office
  on public.cash_books ((1)) where project_id is null;

create table if not exists public.cash_entries (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.cash_books (id) on delete restrict,
  kind text not null check (kind in ('thu', 'chi')),
  code text not null,
  book_date date not null,
  voucher_date date not null,
  description text not null,
  amount numeric not null check (amount > 0 and amount = trunc(amount)),
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (book_id, code)
);

create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('den', 'di')),
  book_year int not null check (book_year between 2000 and 2100),
  seq int not null check (seq > 0),
  symbol text not null default '',
  arrived_on date,
  issued_on date,
  document_on date,
  sender text,
  recipient text,
  signer text,
  summary text not null,
  copy_count int,
  sent_on date,
  note text,
  file_url text,
  project_id uuid references public.projects (id) on delete set null,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (direction, book_year, seq)
);

grant select on public.cash_books, public.cash_entries, public.letters to authenticated;

alter table public.cash_books enable row level security;
alter table public.cash_entries enable row level security;
alter table public.letters enable row level security;

drop policy if exists cash_books_select on public.cash_books;
create policy cash_books_select on public.cash_books
for select to authenticated
using (
  (project_id is null and public.is_admin())
  or (project_id is not null and public.is_project_member(project_id))
);

drop policy if exists cash_entries_select on public.cash_entries;
create policy cash_entries_select on public.cash_entries
for select to authenticated
using (
  exists (
    select 1 from public.cash_books b
    where b.id = cash_entries.book_id
      and (
        (b.project_id is null and public.is_admin())
        or (b.project_id is not null and public.is_project_member(b.project_id))
      )
  )
);

drop policy if exists letters_select on public.letters;
create policy letters_select on public.letters
for select to authenticated
using (true);

create or replace function public.post_cash_entry(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_book uuid;
  v_project uuid;
  v_kind text;
  v_amount numeric;
  v_note text;
  v_book_date date;
  v_voucher_date date;
  v_opening numeric;
  v_opening_on date;
  v_balance numeric;
  v_seq int;
  v_code text;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi sổ quỹ.';
  end if;

  v_kind := p_body->>'kind';
  if v_kind not in ('thu', 'chi') then
    raise exception 'Chọn thu hoặc chi.';
  end if;
  v_amount := (p_body->>'amount')::numeric;
  if v_amount is null or v_amount <> trunc(v_amount) or v_amount <= 0 then
    raise exception 'Số tiền phải lớn hơn 0.';
  end if;
  v_note := nullif(btrim(coalesce(p_body->>'description', '')), '');
  if v_note is null then
    raise exception 'Nhập diễn giải.';
  end if;
  v_book_date := (p_body->>'book_date')::date;
  v_voucher_date := (p_body->>'voucher_date')::date;
  if v_book_date is null or v_voucher_date is null then
    raise exception 'Ngày không hợp lệ.';
  end if;

  if coalesce(p_body->>'book', '') = 'van_phong' then
    select id, opening_balance, opening_on into v_book, v_opening, v_opening_on
    from public.cash_books where project_id is null;
    if v_book is null then
      insert into public.cash_books (name) values ('Quỹ văn phòng')
      returning id, opening_balance, opening_on into v_book, v_opening, v_opening_on;
    end if;
  else
    select id into v_project from public.projects where code = p_body->>'book';
    if v_project is null then
      raise exception 'Không tìm thấy công trình.';
    end if;
    select id, opening_balance, opening_on into v_book, v_opening, v_opening_on
    from public.cash_books where project_id = v_project;
    if v_book is null then
      insert into public.cash_books (project_id, name)
      select id, name from public.projects where id = v_project
      returning id, opening_balance, opening_on into v_book, v_opening, v_opening_on;
    end if;
  end if;

  perform pg_advisory_xact_lock(814202, hashtext(v_book::text));

  if v_book_date < v_opening_on then
    raise exception 'Ngày ghi sổ không trước ngày tồn đầu.';
  end if;

  select v_opening + coalesce(sum(case when kind = 'thu' then amount else -amount end), 0)
  into v_balance
  from public.cash_entries
  where book_id = v_book;

  if v_kind = 'chi' and v_amount > v_balance then
    raise exception 'Không đủ tiền trong quỹ.';
  end if;

  select coalesce(max(substring(code from 4)::int), 0) + 1
  into v_seq
  from public.cash_entries
  where book_id = v_book and code like case when v_kind = 'thu' then 'PT-%' else 'PC-%' end;
  v_code := case when v_kind = 'thu' then 'PT-' else 'PC-' end || lpad(v_seq::text, 5, '0');

  insert into public.cash_entries (
    book_id, kind, code, book_date, voucher_date, description, amount, created_by
  ) values (
    v_book, v_kind, v_code, v_book_date, v_voucher_date, v_note, v_amount, auth.uid()
  ) returning id into v_id;

  return jsonb_build_object(
    'id', v_id,
    'code', v_code,
    'balance', case when v_kind = 'thu' then v_balance + v_amount else v_balance - v_amount end
  );
end;
$$;

create or replace function public.set_cash_opening(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_book uuid;
  v_project uuid;
  v_amount numeric;
  v_on date;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi sổ quỹ.';
  end if;
  v_amount := (p_body->>'opening_balance')::numeric;
  if v_amount is null or v_amount < 0 or v_amount <> trunc(v_amount) then
    raise exception 'Tồn đầu phải là số tiền không âm.';
  end if;
  v_on := (p_body->>'opening_on')::date;
  if v_on is null then
    raise exception 'Ngày không hợp lệ.';
  end if;

  if coalesce(p_body->>'book', '') = 'van_phong' then
    select id into v_book from public.cash_books where project_id is null;
    if v_book is null then
      insert into public.cash_books (name, opening_balance, opening_on)
      values ('Quỹ văn phòng', v_amount, v_on)
      returning id into v_book;
      return jsonb_build_object('id', v_book, 'opening_balance', v_amount);
    end if;
  else
    select id into v_project from public.projects where code = p_body->>'book';
    if v_project is null then
      raise exception 'Không tìm thấy công trình.';
    end if;
    select id into v_book from public.cash_books where project_id = v_project;
    if v_book is null then
      insert into public.cash_books (project_id, name, opening_balance, opening_on)
      select id, name, v_amount, v_on from public.projects where id = v_project
      returning id into v_book;
      return jsonb_build_object('id', v_book, 'opening_balance', v_amount);
    end if;
  end if;

  if exists (select 1 from public.cash_entries where book_id = v_book) then
    raise exception 'Đã có phiếu thì không sửa tồn đầu.';
  end if;
  update public.cash_books set opening_balance = v_amount, opening_on = v_on where id = v_book;
  return jsonb_build_object('id', v_book, 'opening_balance', v_amount);
end;
$$;

create or replace function public.register_letter(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_direction text;
  v_year int;
  v_seq int;
  v_symbol text;
  v_summary text;
  v_date date;
  v_id uuid;
  v_copies int;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi sổ công văn.';
  end if;

  v_direction := p_body->>'direction';
  if v_direction not in ('den', 'di') then
    raise exception 'Chọn văn bản đến hoặc đi.';
  end if;
  v_summary := nullif(btrim(coalesce(p_body->>'summary', '')), '');
  if v_summary is null then
    raise exception 'Nhập trích yếu.';
  end if;
  v_symbol := btrim(coalesce(p_body->>'symbol', ''));
  v_date := (p_body->>'on')::date;
  if v_date is null then
    raise exception 'Ngày không hợp lệ.';
  end if;
  v_year := extract(year from v_date)::int;

  if v_direction = 'den' then
    if nullif(btrim(coalesce(p_body->>'sender', '')), '') is null then
      raise exception 'Nhập nơi gửi.';
    end if;
    if nullif(btrim(coalesce(p_body->>'recipient', '')), '') is null then
      raise exception 'Nhập người nhận.';
    end if;
    if nullif(p_body->>'document_on', '') is null then
      raise exception 'Ngày không hợp lệ.';
    end if;
  else
    if v_symbol = '' then
      raise exception 'Nhập ký hiệu.';
    end if;
    if nullif(btrim(coalesce(p_body->>'signer', '')), '') is null then
      raise exception 'Nhập người ký.';
    end if;
    if nullif(btrim(coalesce(p_body->>'recipient', '')), '') is null then
      raise exception 'Nhập nơi nhận.';
    end if;
    v_copies := coalesce((p_body->>'copy_count')::int, 0);
    if v_copies < 1 then
      raise exception 'Số bản ít nhất là 1.';
    end if;
  end if;

  perform pg_advisory_xact_lock(814203, v_year + case when v_direction = 'den' then 0 else 10000 end);

  select coalesce(max(seq), 0) + 1 into v_seq
  from public.letters
  where direction = v_direction and book_year = v_year;

  insert into public.letters (
    direction, book_year, seq, symbol, arrived_on, issued_on, document_on,
    sender, recipient, signer, summary, copy_count, sent_on, note, file_url, project_id, created_by
  ) values (
    v_direction,
    v_year,
    v_seq,
    v_symbol,
    case when v_direction = 'den' then v_date else null end,
    case when v_direction = 'di' then v_date else null end,
    case when v_direction = 'den' then nullif(p_body->>'document_on', '')::date else v_date end,
    nullif(btrim(coalesce(p_body->>'sender', '')), ''),
    nullif(btrim(coalesce(p_body->>'recipient', '')), ''),
    nullif(btrim(coalesce(p_body->>'signer', '')), ''),
    v_summary,
    case when v_direction = 'di' then v_copies else null end,
    nullif(p_body->>'sent_on', '')::date,
    nullif(btrim(coalesce(p_body->>'note', '')), ''),
    nullif(btrim(coalesce(p_body->>'file_url', '')), ''),
    nullif(p_body->>'project_id', '')::uuid,
    auth.uid()
  ) returning id into v_id;

  return jsonb_build_object('id', v_id, 'seq', v_seq, 'symbol', v_symbol, 'year', v_year);
end;
$$;

revoke all on function public.post_cash_entry(jsonb) from public;
revoke all on function public.set_cash_opening(jsonb) from public;
revoke all on function public.register_letter(jsonb) from public;
grant execute on function public.post_cash_entry(jsonb) to authenticated;
grant execute on function public.set_cash_opening(jsonb) to authenticated;
grant execute on function public.register_letter(jsonb) to authenticated;
