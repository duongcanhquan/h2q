-- Gói khảo sát, khung báo giá cho khách, rồi triển khai thành công trình.
-- Đơn giá chỉ người được cấp quyền báo giá (hoặc admin) mới đọc được.
-- Kỹ sư theo dõi công trình chỉ thấy hạng mục, không thấy đơn giá khảo sát.

alter table public.profiles
  add column if not exists can_quote boolean not null default false;

alter table public.projects
  add column if not exists summary_note text not null default '';

create sequence if not exists public.survey_code_seq;

create table if not exists public.surveys (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('KS-' || lpad(nextval('public.survey_code_seq')::text, 5, '0')),
  title text not null,
  client_name text not null,
  address text not null default '',
  status text not null default 'mo' check (status in ('mo', 'da_gui', 'dang_bao_gia', 'da_bao_gia', 'trien_khai', 'khong_lam')),
  approach_note text not null default '',
  project_id uuid references public.projects (id),
  opened_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.survey_assignees (
  survey_id uuid not null references public.surveys (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (survey_id, user_id)
);

create table if not exists public.survey_photos (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  file_url text not null,
  note text not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint survey_photo_note check (length(trim(note)) > 0)
);

create table if not exists public.customer_quotes (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null unique references public.surveys (id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.customer_quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.customer_quotes (id) on delete cascade,
  sort_no int not null default 0,
  code text not null default '',
  description text not null,
  unit text not null default '',
  qty numeric not null default 0,
  rate numeric not null default 0,
  amount numeric not null default 0
);

create or replace function public.is_survey_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and app_role in ('admin', 'approver')
  );
$$;

create or replace function public.can_quote()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and (app_role = 'admin' or can_quote)
  );
$$;

create or replace function public.list_survey_staff()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_survey_manager() then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', id,
      'full_name', coalesce(full_name, email, ''),
      'email', coalesce(email, ''),
      'app_role', app_role
    ) order by full_name)
    from public.profiles
  ), '[]'::jsonb);
end;
$$;

create or replace function public.open_survey(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
  new_code text;
  person uuid;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới mở được gói khảo sát.';
  end if;
  if length(trim(coalesce(p_body->>'title', ''))) = 0 or length(trim(coalesce(p_body->>'client_name', ''))) = 0 then
    raise exception 'Nhập tên gói và tên khách hàng.';
  end if;
  insert into public.surveys (title, client_name, address, opened_by)
  values (
    trim(p_body->>'title'),
    trim(p_body->>'client_name'),
    trim(coalesce(p_body->>'address', '')),
    auth.uid()
  )
  returning id, code into new_id, new_code;

  if jsonb_typeof(p_body->'assignees') = 'array' then
    for person in
      select value::uuid from jsonb_array_elements_text(p_body->'assignees') as value
    loop
      insert into public.survey_assignees (survey_id, user_id) values (new_id, person)
      on conflict do nothing;
    end loop;
  end if;
  return jsonb_build_object('id', new_id, 'code', new_code);
end;
$$;

create or replace function public.assign_survey(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  person uuid;
  current_status text;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới giao được việc khảo sát.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'mo' then
    raise exception 'Chỉ giao người khi gói còn đang khảo sát.';
  end if;
  delete from public.survey_assignees where survey_id = sid;
  if jsonb_typeof(p_body->'assignees') = 'array' then
    for person in
      select value::uuid from jsonb_array_elements_text(p_body->'assignees') as value
    loop
      insert into public.survey_assignees (survey_id, user_id) values (sid, person)
      on conflict do nothing;
    end loop;
  end if;
  return jsonb_build_object('id', sid);
end;
$$;

create or replace function public.save_survey_note(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  current_status text;
begin
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'mo' then
    raise exception 'Gói đã gửi thì không sửa cách triển khai.';
  end if;
  if not public.is_survey_manager() and not exists (
    select 1 from public.survey_assignees where survey_id = sid and user_id = auth.uid()
  ) then
    raise exception 'Không được ghi gói khảo sát này.';
  end if;
  update public.surveys
  set approach_note = trim(coalesce(p_body->>'approach_note', ''))
  where id = sid;
  return jsonb_build_object('id', sid);
end;
$$;

create or replace function public.submit_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
  approach text;
  photos int;
begin
  select status, approach_note into current_status, approach from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if not public.is_survey_manager() and not exists (
    select 1 from public.survey_assignees where survey_id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Không được gửi gói khảo sát này.';
  end if;
  if current_status <> 'mo' then
    raise exception 'Chỉ gửi được gói đang khảo sát.';
  end if;
  select count(*) into photos from public.survey_photos where survey_id = p_id;
  if length(trim(coalesce(approach, ''))) = 0 then
    raise exception 'Chưa ghi cách thức triển khai.';
  end if;
  if photos < 1 then
    raise exception 'Chưa có ảnh khảo sát.';
  end if;
  update public.surveys set status = 'da_gui' where id = p_id;
  return jsonb_build_object('status', 'da_gui');
end;
$$;

create or replace function public.forward_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới chuyển được cho người báo giá.';
  end if;
  select status into current_status from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'da_gui' then
    raise exception 'Chỉ chuyển tiếp gói kỹ sư đã gửi.';
  end if;
  update public.surveys set status = 'dang_bao_gia' where id = p_id;
  insert into public.customer_quotes (survey_id) values (p_id)
  on conflict (survey_id) do nothing;
  return jsonb_build_object('status', 'dang_bao_gia');
end;
$$;

create or replace function public.decline_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới kết luận không làm.';
  end if;
  select status into current_status from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status = 'trien_khai' then
    raise exception 'Dự án đã triển khai.';
  end if;
  if current_status = 'khong_lam' then
    raise exception 'Gói này đã kết luận không làm.';
  end if;
  update public.surveys set status = 'khong_lam' where id = p_id;
  return jsonb_build_object('status', 'khong_lam');
end;
$$;

create or replace function public.save_customer_quote(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  qid uuid;
  current_status text;
  finish boolean := coalesce((p_body->>'finish')::boolean, false);
  line jsonb;
  sort_no int := 0;
  qty numeric;
  rate numeric;
  amount numeric;
  description text;
begin
  if not public.can_quote() then
    raise exception 'Chỉ người được phân quyền báo giá mới thấy và sửa giá.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status not in ('dang_bao_gia', 'da_bao_gia') then
    raise exception 'Gói này chưa được chuyển sang báo giá.';
  end if;
  insert into public.customer_quotes (survey_id) values (sid)
  on conflict (survey_id) do update set note = public.customer_quotes.note
  returning id into qid;
  if p_body ? 'note' then
    update public.customer_quotes set note = trim(coalesce(p_body->>'note', '')) where id = qid;
  end if;
  if jsonb_typeof(p_body->'lines') <> 'array' or jsonb_array_length(p_body->'lines') = 0 then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;
  delete from public.customer_quote_lines where quote_id = qid;
  for line in select value from jsonb_array_elements(p_body->'lines') as value
  loop
    description := trim(coalesce(line->>'description', ''));
    qty := coalesce((line->>'qty')::numeric, 0);
    rate := coalesce((line->>'rate')::numeric, 0);
    if length(description) = 0 then
      raise exception 'Hạng mục báo giá phải có tên.';
    end if;
    if qty <= 0 then
      raise exception 'Khối lượng báo giá phải lớn hơn 0.';
    end if;
    if rate < 0 then
      raise exception 'Đơn giá không âm.';
    end if;
    amount := round(qty * rate);
    sort_no := sort_no + 1;
    insert into public.customer_quote_lines (quote_id, sort_no, code, description, unit, qty, rate, amount)
    values (qid, sort_no, trim(coalesce(line->>'code', '')), description, trim(coalesce(line->>'unit', '')), qty, rate, amount);
  end loop;
  if finish then
    update public.surveys set status = 'da_bao_gia' where id = sid;
  end if;
  return jsonb_build_object('status', case when finish then 'da_bao_gia' else current_status end);
end;
$$;

create or replace function public.deploy_survey(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  project_code text := trim(coalesce(p_body->>'project_code', ''));
  current_status text;
  survey_title text;
  survey_client text;
  pid uuid;
  qid uuid;
  person uuid;
  line record;
  task_code text;
  n int := 0;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới triển khai dự án.';
  end if;
  select status, title, client_name into current_status, survey_title, survey_client
  from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'da_bao_gia' then
    raise exception 'Chỉ triển khai khi đã chốt báo giá.';
  end if;
  if length(project_code) = 0 then
    raise exception 'Nhập mã công trình khi triển khai.';
  end if;
  if exists (select 1 from public.projects where code = project_code) then
    raise exception 'Mã công trình đã tồn tại.';
  end if;
  select id into qid from public.customer_quotes where survey_id = sid;
  if qid is null or not exists (select 1 from public.customer_quote_lines where quote_id = qid) then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;

  insert into public.projects (code, name, status, customer, summary_note)
  values (project_code, survey_title, 'Open', survey_client, '')
  returning id into pid;

  for line in
    select code, description from public.customer_quote_lines where quote_id = qid order by sort_no
  loop
    n := n + 1;
    task_code := nullif(trim(line.code), '');
    if task_code is null then
      task_code := 'HM-' || lpad(n::text, 2, '0');
    end if;
    while exists (select 1 from public.tasks where project_id = pid and code = task_code) loop
      task_code := task_code || '-' || n::text;
    end loop;
    insert into public.tasks (project_id, code, subject)
    values (pid, task_code, line.description);
  end loop;

  insert into public.project_members (project_id, user_id, member_role)
  values (pid, auth.uid(), (select case when app_role = 'admin' then 'admin' else 'approver' end from public.profiles where id = auth.uid()))
  on conflict do nothing;

  if jsonb_typeof(p_body->'engineers') = 'array' then
    for person in
      select value::uuid from jsonb_array_elements_text(p_body->'engineers') as value
    loop
      insert into public.project_members (project_id, user_id, member_role)
      values (pid, person, 'engineer')
      on conflict (project_id, user_id) do nothing;
    end loop;
  end if;

  update public.surveys set status = 'trien_khai', project_id = pid where id = sid;
  return jsonb_build_object('code', project_code);
end;
$$;

create or replace function public.set_project_summary(p_code text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
begin
  select id into pid from public.projects where code = p_code;
  if pid is null then
    raise exception 'Không tìm thấy công trình.';
  end if;
  if not public.is_project_member(pid) then
    raise exception 'Không thuộc công trình này.';
  end if;
  update public.projects set summary_note = coalesce(p_note, '') where id = pid;
end;
$$;

alter table public.surveys enable row level security;
alter table public.survey_assignees enable row level security;
alter table public.survey_photos enable row level security;
alter table public.customer_quotes enable row level security;
alter table public.customer_quote_lines enable row level security;

create or replace function public.survey_assigned(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.survey_assignees
    where survey_id = p_id and user_id = auth.uid()
  );
$$;

drop policy if exists surveys_select on public.surveys;
create policy surveys_select on public.surveys
  for select to authenticated
  using (
    public.is_survey_manager()
    or public.survey_assigned(id)
    or (public.can_quote() and surveys.status in ('dang_bao_gia', 'da_bao_gia', 'trien_khai'))
  );

drop policy if exists survey_assignees_select on public.survey_assignees;
create policy survey_assignees_select on public.survey_assignees
  for select to authenticated
  using (user_id = auth.uid() or public.is_survey_manager());

drop policy if exists survey_photos_select on public.survey_photos;
create policy survey_photos_select on public.survey_photos
  for select to authenticated
  using (exists (select 1 from public.surveys s where s.id = survey_photos.survey_id));

drop policy if exists survey_photos_insert on public.survey_photos;
create policy survey_photos_insert on public.survey_photos
  for insert to authenticated
  with check (
    exists (
      select 1 from public.surveys s
      where s.id = survey_photos.survey_id
        and s.status = 'mo'
        and (
          public.is_survey_manager()
          or exists (
            select 1 from public.survey_assignees a
            where a.survey_id = s.id and a.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists customer_quotes_select on public.customer_quotes;
create policy customer_quotes_select on public.customer_quotes
  for select to authenticated
  using (public.can_quote());

drop policy if exists customer_quote_lines_select on public.customer_quote_lines;
create policy customer_quote_lines_select on public.customer_quote_lines
  for select to authenticated
  using (public.can_quote());

grant select on public.surveys, public.survey_assignees, public.survey_photos, public.customer_quotes, public.customer_quote_lines to authenticated;
grant insert on public.survey_photos to authenticated;
grant execute on function public.is_survey_manager() to authenticated;
grant execute on function public.survey_assigned(uuid) to authenticated;
grant execute on function public.can_quote() to authenticated;
grant execute on function public.list_survey_staff() to authenticated;
grant execute on function public.open_survey(jsonb) to authenticated;
grant execute on function public.assign_survey(jsonb) to authenticated;
grant execute on function public.save_survey_note(jsonb) to authenticated;
grant execute on function public.submit_survey(uuid) to authenticated;
grant execute on function public.forward_survey(uuid) to authenticated;
grant execute on function public.decline_survey(uuid) to authenticated;
grant execute on function public.save_customer_quote(jsonb) to authenticated;
grant execute on function public.deploy_survey(jsonb) to authenticated;
grant execute on function public.set_project_summary(text, text) to authenticated;
