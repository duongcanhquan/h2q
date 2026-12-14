-- Khu vực khảo sát, quyết định chấp thuận hoặc hủy, hạng mục triển khai mang tên khu vực.

alter table public.projects
  add column if not exists site_address text not null default '';

alter table public.surveys
  add column if not exists decision text not null default 'cho' check (decision in ('cho', 'chap_nhan', 'huy')),
  add column if not exists decision_note text not null default '';

create table if not exists public.survey_areas (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  sort_no int not null default 0,
  name text not null,
  created_at timestamptz not null default now(),
  constraint survey_area_name check (length(trim(name)) > 0)
);

create unique index if not exists survey_areas_name_unique
  on public.survey_areas (survey_id, lower(trim(name)));

alter table public.survey_findings
  add column if not exists area_id uuid references public.survey_areas (id) on delete cascade;

create or replace function public.submit_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
  approach text;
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
  if length(trim(coalesce(approach, ''))) = 0 then
    raise exception 'Chưa ghi cách thức triển khai.';
  end if;
  if not exists (select 1 from public.survey_areas where survey_id = p_id) then
    raise exception 'Chưa chia khu vực khảo sát.';
  end if;
  if not exists (select 1 from public.survey_findings where survey_id = p_id) then
    raise exception 'Chưa có vấn đề kiểm tra thực địa.';
  end if;
  if exists (select 1 from public.survey_findings where survey_id = p_id and area_id is null) then
    raise exception 'Mỗi vấn đề phải thuộc một khu vực.';
  end if;
  if exists (
    select 1 from public.survey_areas a
    where a.survey_id = p_id
      and not exists (select 1 from public.survey_findings f where f.area_id = a.id)
  ) then
    raise exception 'Mỗi khu vực phải có ít nhất một vấn đề.';
  end if;
  if exists (
    select 1 from public.survey_findings f
    where f.survey_id = p_id
      and not exists (select 1 from public.survey_photos p where p.finding_id = f.id)
  ) then
    raise exception 'Mỗi vấn đề phải có ít nhất một ảnh.';
  end if;
  update public.surveys set status = 'da_gui' where id = p_id;
  return jsonb_build_object('status', 'da_gui');
end;
$$;

create or replace function public.reject_customer_quote(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  current_status text;
  note text := trim(coalesce(p_body->>'note', ''));
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới hủy được báo giá.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status not in ('dang_bao_gia', 'da_bao_gia') then
    raise exception 'Chỉ dừng được khi đang báo giá hoặc đã chốt.';
  end if;
  if length(note) = 0 then
    raise exception 'Dừng hoặc hủy báo giá phải ghi lý do.';
  end if;
  update public.surveys
  set status = 'khong_lam', decision = 'huy', decision_note = note
  where id = sid;
  return jsonb_build_object('status', 'khong_lam');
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
  start_on date := nullif(trim(coalesce(p_body->>'expected_start', '')), '')::date;
  end_on date := nullif(trim(coalesce(p_body->>'expected_end', '')), '')::date;
  current_status text;
  survey_title text;
  survey_client text;
  survey_address text;
  pid uuid;
  qid uuid;
  person uuid;
  line record;
  task_code text;
  task_name text;
  n int := 0;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới triển khai dự án.';
  end if;
  select status, title, client_name, address into current_status, survey_title, survey_client, survey_address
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
  if start_on is not null and end_on is not null and end_on < start_on then
    raise exception 'Ngày kết thúc không trước ngày bắt đầu.';
  end if;
  if exists (select 1 from public.projects where code = project_code) then
    raise exception 'Mã công trình đã tồn tại.';
  end if;
  if jsonb_typeof(p_body->'engineers') <> 'array' or jsonb_array_length(p_body->'engineers') = 0 then
    raise exception 'Chọn ít nhất một người theo dõi công trình.';
  end if;
  select id into qid from public.customer_quotes where survey_id = sid;
  if qid is null or not exists (select 1 from public.customer_quote_lines where quote_id = qid) then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;

  insert into public.projects (code, name, status, customer, summary_note, expected_start_date, expected_end_date, site_address)
  values (project_code, survey_title, 'Open', survey_client, '', start_on, end_on, coalesce(survey_address, ''))
  returning id into pid;

  for line in
    select l.code, l.description, coalesce(a.name, '') as area_name
    from public.customer_quote_lines l
    left join public.survey_findings f on f.id = l.finding_id
    left join public.survey_areas a on a.id = f.area_id
    where l.quote_id = qid
    order by l.sort_no
  loop
    n := n + 1;
    task_code := nullif(trim(line.code), '');
    if task_code is null then
      task_code := 'HM-' || lpad(n::text, 2, '0');
    end if;
    while exists (select 1 from public.tasks where project_id = pid and code = task_code) loop
      task_code := task_code || '-' || n::text;
    end loop;
    task_name := case when length(trim(line.area_name)) > 0 then trim(line.area_name) || ' — ' || line.description else line.description end;
    insert into public.tasks (project_id, code, subject)
    values (pid, task_code, task_name);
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

  update public.surveys
  set status = 'trien_khai', project_id = pid, decision = 'chap_nhan', decision_note = ''
  where id = sid;
  return jsonb_build_object('code', project_code);
end;
$$;

alter table public.survey_areas enable row level security;

drop policy if exists survey_areas_select on public.survey_areas;
create policy survey_areas_select on public.survey_areas
  for select to authenticated
  using (exists (select 1 from public.surveys s where s.id = survey_areas.survey_id));

drop policy if exists survey_areas_write on public.survey_areas;
create policy survey_areas_write on public.survey_areas
  for all to authenticated
  using (
    exists (
      select 1 from public.surveys s
      where s.id = survey_areas.survey_id
        and s.status = 'mo'
        and (
          public.is_survey_manager()
          or exists (
            select 1 from public.survey_assignees a
            where a.survey_id = s.id and a.user_id = auth.uid()
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.surveys s
      where s.id = survey_areas.survey_id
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

grant select, insert, update, delete on public.survey_areas to authenticated;
grant execute on function public.submit_survey(uuid) to authenticated;
grant execute on function public.reject_customer_quote(jsonb) to authenticated;
grant execute on function public.deploy_survey(jsonb) to authenticated;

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
  if current_status not in ('mo', 'da_gui') then
    raise exception 'Đã chuyển báo giá thì phải ghi lý do để dừng.';
  end if;
  update public.surveys
  set status = 'khong_lam', decision_note = 'Không làm trước khi báo giá.'
  where id = p_id;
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
  unit_name text;
  finding_ref uuid;
begin
  if not public.can_quote() then
    raise exception 'Chỉ người được phân quyền báo giá mới thấy và sửa giá.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status in ('da_bao_gia', 'trien_khai') then
    raise exception 'Báo giá đã chốt thì không sửa khung giá.';
  end if;
  if current_status <> 'dang_bao_gia' then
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
    unit_name := trim(coalesce(line->>'unit', ''));
    qty := coalesce((line->>'qty')::numeric, 0);
    rate := coalesce((line->>'rate')::numeric, 0);
    finding_ref := null;
    if length(trim(coalesce(line->>'finding_id', ''))) > 0 then
      finding_ref := (line->>'finding_id')::uuid;
      if not exists (select 1 from public.survey_findings where id = finding_ref and survey_id = sid) then
        raise exception 'Hạng mục giá không thuộc vấn đề của gói này.';
      end if;
    end if;
    if length(description) = 0 then
      raise exception 'Hạng mục báo giá phải có tên.';
    end if;
    if qty <= 0 then
      raise exception 'Khối lượng báo giá phải lớn hơn 0.';
    end if;
    if rate < 0 then
      raise exception 'Đơn giá không âm.';
    end if;
    if finish and length(unit_name) = 0 then
      raise exception 'Chốt báo giá thì mỗi hạng mục phải có đơn vị.';
    end if;
    if finish and rate <= 0 then
      raise exception 'Chốt báo giá thì mỗi hạng mục phải có đơn giá.';
    end if;
    amount := round(qty * rate);
    sort_no := sort_no + 1;
    insert into public.customer_quote_lines (quote_id, sort_no, code, description, unit, qty, rate, amount, finding_id)
    values (qid, sort_no, trim(coalesce(line->>'code', '')), description, unit_name, qty, rate, amount, finding_ref);
  end loop;
  if finish then
    update public.surveys set status = 'da_bao_gia' where id = sid;
  end if;
  return jsonb_build_object('status', case when finish then 'da_bao_gia' else current_status end);
end;
$$;

drop policy if exists survey_photos_delete on public.survey_photos;
create policy survey_photos_delete on public.survey_photos
  for delete to authenticated
  using (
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

grant delete on public.survey_photos to authenticated;
grant execute on function public.decline_survey(uuid) to authenticated;
grant execute on function public.save_customer_quote(jsonb) to authenticated;
