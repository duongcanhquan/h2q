-- Situations that close acceptance, payment, schedule, cash, letters, and stock.

alter table public.scope_changes
  add column if not exists decision_note text;

alter table public.tasks
  add column if not exists delay_reason text,
  add column if not exists recovery_note text;

alter table public.diaries
  add column if not exists instruction_note text;

alter table public.payment_certificates
  add column if not exists advance_recovery numeric not null default 0,
  add column if not exists return_reason text;

alter table public.payment_certificates drop constraint if exists payment_certificates_status_check;
alter table public.payment_certificates
  add constraint payment_certificates_status_check
  check (status in ('draft', 'submitted', 'confirmed', 'cancelled'));

grant delete on public.payment_lines to authenticated;

create table if not exists public.contract_advances (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  amount numeric not null check (amount > 0 and amount = trunc(amount)),
  received_on date not null,
  note text,
  created_at timestamptz not null default now()
);

grant select, insert on public.contract_advances to authenticated;
alter table public.contract_advances enable row level security;
drop policy if exists contract_advances_select on public.contract_advances;
create policy contract_advances_select on public.contract_advances
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists contract_advances_write on public.contract_advances;
create policy contract_advances_write on public.contract_advances
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.cash_entries drop constraint if exists cash_entries_kind_check;
alter table public.cash_entries
  add constraint cash_entries_kind_check check (kind in ('thu', 'chi', 'tam_ung', 'hoan_ung'));
alter table public.cash_entries
  add column if not exists counterparty text not null default '',
  add column if not exists transfer_group uuid;

alter table public.letters
  add column if not exists status text not null default 'chua_giao',
  add column if not exists due_on date,
  add column if not exists assignee text,
  add column if not exists reply_to uuid references public.letters (id) on delete restrict;
alter table public.letters drop constraint if exists letters_status_check;
alter table public.letters
  add constraint letters_status_check check (status in ('chua_giao', 'dang_xu_ly', 'da_xong'));

alter table public.stock_moves drop constraint if exists stock_moves_kind_check;
alter table public.stock_moves
  add constraint stock_moves_kind_check check (kind in ('nhap', 'xuat', 'chuyen', 'tra'));
alter table public.stock_moves drop constraint if exists stock_moves_status_check;
alter table public.stock_moves
  add constraint stock_moves_status_check check (status in ('draft', 'posted', 'void'));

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
  v_party text;
  v_book_date date;
  v_voucher_date date;
  v_opening numeric;
  v_opening_on date;
  v_balance numeric;
  v_open numeric;
  v_seq int;
  v_prefix text;
  v_code text;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập.'; end if;
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi sổ quỹ.'; end if;
  v_kind := p_body->>'kind';
  if v_kind not in ('thu', 'chi', 'tam_ung', 'hoan_ung') then raise exception 'Chọn thu hoặc chi.'; end if;
  v_amount := (p_body->>'amount')::numeric;
  if v_amount is null or v_amount <> trunc(v_amount) or v_amount <= 0 then raise exception 'Số tiền phải lớn hơn 0.'; end if;
  v_note := nullif(btrim(coalesce(p_body->>'description', '')), '');
  if v_note is null then raise exception 'Nhập diễn giải.'; end if;
  v_party := nullif(btrim(coalesce(p_body->>'counterparty', '')), '');
  if v_party is null then raise exception 'Nhập người nộp hoặc người nhận.'; end if;
  v_book_date := (p_body->>'book_date')::date;
  v_voucher_date := (p_body->>'voucher_date')::date;
  if v_book_date is null or v_voucher_date is null then raise exception 'Ngày không hợp lệ.'; end if;

  if coalesce(p_body->>'book', '') = 'van_phong' then
    select id, opening_balance, opening_on into v_book, v_opening, v_opening_on from public.cash_books where project_id is null;
    if v_book is null then
      insert into public.cash_books (name) values ('Quỹ văn phòng') returning id, opening_balance, opening_on into v_book, v_opening, v_opening_on;
    end if;
  else
    select id into v_project from public.projects where code = p_body->>'book';
    if v_project is null then raise exception 'Không tìm thấy công trình.'; end if;
    select id, opening_balance, opening_on into v_book, v_opening, v_opening_on from public.cash_books where project_id = v_project;
    if v_book is null then
      insert into public.cash_books (project_id, name)
      select id, name from public.projects where id = v_project
      returning id, opening_balance, opening_on into v_book, v_opening, v_opening_on;
    end if;
  end if;

  perform pg_advisory_xact_lock(814202, hashtext(v_book::text));
  if v_book_date < v_opening_on then raise exception 'Ngày ghi sổ không trước ngày tồn đầu.'; end if;
  select v_opening + coalesce(sum(case when kind in ('thu', 'hoan_ung') then amount else -amount end), 0)
  into v_balance from public.cash_entries where book_id = v_book;
  if v_kind in ('chi', 'tam_ung') and v_amount > v_balance then raise exception 'Không đủ tiền trong quỹ.'; end if;
  if v_kind = 'hoan_ung' then
    select coalesce(sum(case when kind = 'tam_ung' then amount when kind = 'hoan_ung' then -amount else 0 end), 0)
    into v_open from public.cash_entries where book_id = v_book and counterparty = v_party;
    if v_amount > v_open then raise exception 'Hoàn ứng vượt tạm ứng còn lại.'; end if;
  end if;

  v_prefix := case v_kind when 'thu' then 'PT-' when 'chi' then 'PC-' when 'tam_ung' then 'TU-' else 'HU-' end;
  select coalesce(max(substring(code from 4)::int), 0) + 1 into v_seq
  from public.cash_entries where book_id = v_book and code like v_prefix || '%';
  v_code := v_prefix || lpad(v_seq::text, 5, '0');
  insert into public.cash_entries (book_id, kind, code, book_date, voucher_date, description, amount, counterparty, created_by)
  values (v_book, v_kind, v_code, v_book_date, v_voucher_date, v_note, v_amount, v_party, auth.uid())
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'code', v_code, 'balance', v_balance + case when v_kind in ('thu', 'hoan_ung') then v_amount else -v_amount end);
end;
$$;

create or replace function public.post_cash_transfer(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from text := p_body->>'from_book';
  v_to text := p_body->>'to_book';
  v_amount numeric := (p_body->>'amount')::numeric;
  v_date date := (p_body->>'book_date')::date;
  v_note text := nullif(btrim(coalesce(p_body->>'description', '')), '');
  v_group uuid := gen_random_uuid();
  v_out jsonb;
  v_in jsonb;
begin
  if v_from is null or v_to is null or v_from = v_to then raise exception 'Chọn hai quỹ khác nhau.'; end if;
  if v_note is null then raise exception 'Nhập diễn giải.'; end if;
  if v_date is null then raise exception 'Ngày không hợp lệ.'; end if;
  v_out := public.post_cash_entry(jsonb_build_object(
    'book', v_from, 'kind', 'chi', 'amount', v_amount, 'description', v_note,
    'counterparty', v_to, 'book_date', v_date, 'voucher_date', v_date
  ));
  v_in := public.post_cash_entry(jsonb_build_object(
    'book', v_to, 'kind', 'thu', 'amount', v_amount, 'description', v_note,
    'counterparty', v_from, 'book_date', v_date, 'voucher_date', v_date
  ));
  update public.cash_entries set transfer_group = v_group
  where id in ((v_out->>'id')::uuid, (v_in->>'id')::uuid);
  return jsonb_build_object('transfer_group', v_group);
end;
$$;

create or replace function public.set_letter_progress(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := nullif(p_body->>'id', '')::uuid;
  v_status text := p_body->>'status';
  v_due date := nullif(p_body->>'due_on', '')::date;
  v_arrived date;
  v_direction text;
begin
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi sổ công văn.'; end if;
  if v_status not in ('chua_giao', 'dang_xu_ly', 'da_xong') then raise exception 'Trạng thái không hợp lệ.'; end if;
  select direction, arrived_on into v_direction, v_arrived from public.letters where id = v_id;
  if v_direction is null then raise exception 'Không có văn bản.'; end if;
  if v_direction <> 'den' then raise exception 'Chỉ văn bản đến cần theo dõi xử lý.'; end if;
  if v_due is not null and v_arrived is not null and v_due < v_arrived then raise exception 'Hạn xử lý không trước ngày đến.'; end if;
  update public.letters set status = v_status, due_on = v_due, assignee = nullif(btrim(coalesce(p_body->>'assignee', '')), '') where id = v_id;
  return jsonb_build_object('id', v_id, 'status', v_status);
end;
$$;

create or replace function public.void_stock_move(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi kho.'; end if;
  select status into v_status from public.stock_moves where id = p_id;
  if v_status is null then raise exception 'Không có phiếu kho.'; end if;
  if v_status <> 'draft' then raise exception 'Chỉ hủy phiếu nháp.'; end if;
  update public.stock_moves set status = 'void' where id = p_id;
  return p_id;
end;
$$;

create or replace function public.save_stock_return(p_body jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_location uuid := nullif(p_body->>'location_id', '')::uuid;
  v_project uuid := nullif(p_body->>'project_id', '')::uuid;
  v_date date := coalesce(nullif(p_body->>'move_date', '')::date, current_date);
  v_lines jsonb := p_body->'lines';
  v_line jsonb;
  v_index int;
  v_code text;
begin
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi kho.'; end if;
  if v_location is null then raise exception 'Chọn địa điểm.'; end if;
  if v_project is null then raise exception 'Phiếu trả phải chọn công trình.'; end if;
  if jsonb_typeof(v_lines) is distinct from 'array' or jsonb_array_length(v_lines) = 0 then raise exception 'Phiếu chưa có dòng hàng.'; end if;
  v_code := 'NT-' || lpad(nextval('public.stock_move_seq')::text, 5, '0');
  insert into public.stock_moves (code, kind, location_id, project_id, move_date, note, created_by, status)
  values (v_code, 'tra', v_location, v_project, v_date, nullif(btrim(coalesce(p_body->>'note', '')), ''), auth.uid(), 'draft')
  returning id into v_id;
  for v_index in 0 .. jsonb_array_length(v_lines) - 1 loop
    v_line := v_lines->v_index;
    if coalesce((v_line->>'qty')::numeric, 0) <= 0 then raise exception 'Số lượng phải lớn hơn 0.'; end if;
    insert into public.stock_move_lines (move_id, item_id, qty, unit_cost)
    values (v_id, (v_line->>'item_id')::uuid, (v_line->>'qty')::numeric, 0);
  end loop;
  return v_id;
end;
$$;

create or replace function public.confirm_stock_move(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_location uuid;
  v_status text;
  v_line record;
  v_on_hand numeric;
  v_value numeric;
  v_cost numeric;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập.'; end if;
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi kho.'; end if;
  select kind, location_id, status into v_kind, v_location, v_status from public.stock_moves where id = p_id;
  if v_status is null then raise exception 'Không có phiếu kho.'; end if;
  if v_status <> 'draft' then raise exception 'Phiếu không ở trạng thái nháp.'; end if;
  perform pg_advisory_xact_lock(814201);
  if v_kind in ('xuat', 'chuyen') then
    for v_line in select id, item_id, qty from public.stock_move_lines where move_id = p_id loop
      select coalesce(sum(signed_qty), 0), coalesce(sum(signed_value), 0) into v_on_hand, v_value
      from (
        select l.qty as signed_qty, l.qty * l.unit_cost as signed_value
        from public.stock_move_lines l join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind in ('nhap', 'tra') and m.location_id = v_location and m.status = 'posted'
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'xuat' and m.location_id = v_location and m.status = 'posted'
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'chuyen' and m.location_id = v_location and m.status = 'posted'
        union all
        select l.qty, l.qty * l.unit_cost
        from public.stock_move_lines l join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'chuyen' and m.to_location_id = v_location and m.status = 'posted'
      ) balances;
      if v_on_hand < v_line.qty then raise exception 'Không đủ tồn để xuất hoặc chuyển.'; end if;
      v_cost := case when v_on_hand > 0 then v_value / v_on_hand else 0 end;
      update public.stock_move_lines set unit_cost = v_cost where id = v_line.id;
    end loop;
  end if;
  update public.stock_moves set status = 'posted' where id = p_id;
  return p_id;
end;
$$;

revoke all on function public.post_cash_transfer(jsonb) from public;
revoke all on function public.set_letter_progress(jsonb) from public;
revoke all on function public.void_stock_move(uuid) from public;
revoke all on function public.save_stock_return(jsonb) from public;
grant execute on function public.post_cash_transfer(jsonb), public.set_letter_progress(jsonb), public.void_stock_move(uuid), public.save_stock_return(jsonb) to authenticated;

drop policy if exists letters_admin_update on public.letters;
create policy letters_admin_update on public.letters for update
  using (public.is_admin()) with check (public.is_admin());
