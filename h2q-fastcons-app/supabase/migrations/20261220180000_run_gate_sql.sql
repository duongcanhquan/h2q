-- Hồ sơ vào cổng: ô quyền admin hiện trường và an toàn, giấy người/máy/công trình,
-- danh sách vào cổng và xe theo ngày. Chỉ ghi nhận, không chặn chạy việc.
-- Chạy sau file dùng lại công trình thực địa, trên project uaxdbaeyhqcyllksrfiu.
-- Tạo project_staff nếu cơ sở đang chạy chưa có bảng này.

create table if not exists public.project_staff (
  project_id uuid not null references public.projects (id) on delete cascade,
  worker_id uuid not null references public.workers (id) on delete cascade,
  role text not null default 'nhan_cong',
  primary key (project_id, worker_id),
  constraint project_staff_role check (role in ('nhan_cong', 'ky_su'))
);

grant select, insert, update, delete on public.project_staff to authenticated;
alter table public.project_staff enable row level security;

drop policy if exists project_staff_read on public.project_staff;
create policy project_staff_read on public.project_staff
  for select to authenticated
  using (
    public.is_admin()
    or public.has_duty('quan_ly')
    or public.has_duty('thi_cong')
    or public.has_duty('kiem_soat')
    or public.is_project_member(project_id)
  );

drop policy if exists project_staff_write on public.project_staff;
create policy project_staff_write on public.project_staff
  for all to authenticated
  using (public.is_admin() or public.has_duty('quan_ly'))
  with check (public.is_admin() or public.has_duty('quan_ly'));

alter table public.profiles drop constraint if exists profiles_duties_known;
alter table public.profiles add constraint profiles_duties_known
  check (duties <@ array['thi_cong', 'kiem_soat', 'quan_ly', 'bao_gia', 'ke_toan', 'ke_toan_truong', 'nhan_su', 'an_toan']::text[]);

alter table public.worker_safety add column if not exists kind text;
alter table public.worker_safety add column if not exists paper_no text;
alter table public.worker_safety add column if not exists file_url text;

drop policy if exists worker_safety_read on public.worker_safety;
create policy worker_safety_read on public.worker_safety for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('an_toan') or public.has_duty('quan_ly'));
drop policy if exists worker_safety_write on public.worker_safety;
create policy worker_safety_write on public.worker_safety for all to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('an_toan'))
  with check (public.has_duty('nhan_su') or public.has_duty('an_toan'));

create table if not exists public.machine_papers (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  kind text not null,
  title text not null,
  paper_no text,
  issued_on date,
  expires_on date,
  file_url text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.project_papers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind text not null,
  title text not null,
  paper_no text,
  issued_on date,
  expires_on date,
  file_url text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.gate_people (
  project_id uuid not null references public.projects (id) on delete cascade,
  worker_id uuid not null references public.workers (id) on delete cascade,
  added_on date not null default current_date,
  primary key (project_id, worker_id)
);

create table if not exists public.gate_machines (
  project_id uuid not null references public.projects (id) on delete cascade,
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  added_on date not null default current_date,
  primary key (project_id, equipment_id)
);

create table if not exists public.day_vehicles (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  work_date date not null,
  unique (project_id, equipment_id, work_date)
);

grant select, insert, update, delete on public.machine_papers, public.project_papers, public.gate_people, public.gate_machines, public.day_vehicles to authenticated;

alter table public.machine_papers enable row level security;
alter table public.project_papers enable row level security;
alter table public.gate_people enable row level security;
alter table public.gate_machines enable row level security;
alter table public.day_vehicles enable row level security;

drop policy if exists machine_papers_read on public.machine_papers;
create policy machine_papers_read on public.machine_papers for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('an_toan') or public.has_duty('quan_ly'));
drop policy if exists machine_papers_write on public.machine_papers;
create policy machine_papers_write on public.machine_papers for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists project_papers_read on public.project_papers;
create policy project_papers_read on public.project_papers for select to authenticated
  using (
    public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or (public.has_duty('quan_ly') and public.is_project_member(project_id))
  );
drop policy if exists project_papers_write on public.project_papers;
create policy project_papers_write on public.project_papers for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists gate_people_read on public.gate_people;
create policy gate_people_read on public.gate_people for select to authenticated
  using (
    public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or (public.has_duty('quan_ly') and public.is_project_member(project_id))
  );
drop policy if exists gate_people_write on public.gate_people;
create policy gate_people_write on public.gate_people for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists gate_machines_read on public.gate_machines;
create policy gate_machines_read on public.gate_machines for select to authenticated
  using (
    public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or (public.has_duty('quan_ly') and public.is_project_member(project_id))
  );
drop policy if exists gate_machines_write on public.gate_machines;
create policy gate_machines_write on public.gate_machines for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists day_vehicles_read on public.day_vehicles;
create policy day_vehicles_read on public.day_vehicles for select to authenticated
  using (
    public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or (public.has_duty('quan_ly') and public.is_project_member(project_id))
  );
drop policy if exists day_vehicles_write on public.day_vehicles;
create policy day_vehicles_write on public.day_vehicles for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists equipment_papers_read on public.equipment;
create policy equipment_papers_read on public.equipment for select to authenticated
  using (public.has_duty('an_toan') or public.has_duty('nhan_su'));

drop policy if exists projects_select_safety on public.projects;
create policy projects_select_safety on public.projects for select to authenticated
  using (public.has_duty('an_toan'));

drop policy if exists tasks_select_safety on public.tasks;
create policy tasks_select_safety on public.tasks for select to authenticated
  using (public.has_duty('an_toan'));

drop policy if exists diaries_select_safety on public.diaries;
create policy diaries_select_safety on public.diaries for select to authenticated
  using (public.has_duty('an_toan'));

drop policy if exists attendance_read_safety on public.attendance;
create policy attendance_read_safety on public.attendance for select to authenticated
  using (public.has_duty('an_toan'));

drop policy if exists project_staff_read_safety on public.project_staff;
create policy project_staff_read_safety on public.project_staff for select to authenticated
  using (public.has_duty('an_toan'));

notify pgrst, 'reload schema';

-- Sửa hệ thống mới: loại giấy cũ, quyền nhân sự trên màn vào cổng,
-- người báo giá chỉ đọc file kỹ thuật, triển khai không kéo lùi công trình đang chạy.
-- Chạy sau file hồ sơ vào cổng, trên project uaxdbaeyhqcyllksrfiu.
-- Tự thêm cột và bảng còn thiếu nếu file trước chưa chạy xong.

alter table public.worker_safety add column if not exists kind text;
alter table public.worker_safety add column if not exists paper_no text;
alter table public.worker_safety add column if not exists file_url text;

create table if not exists public.project_staff (
  project_id uuid not null references public.projects (id) on delete cascade,
  worker_id uuid not null references public.workers (id) on delete cascade,
  role text not null default 'nhan_cong',
  primary key (project_id, worker_id),
  constraint project_staff_role check (role in ('nhan_cong', 'ky_su'))
);

grant select, insert, update, delete on public.project_staff to authenticated;
alter table public.project_staff enable row level security;

update public.worker_safety
set kind = case
  when title ilike '%cccd%' or title ilike '%căn cước%' then 'cccd'
  when title ilike '%khám%' then 'kham_suc_khoe'
  when title ilike '%bảo hiểm%' then 'bao_hiem_tai_nan'
  when title ilike '%atvs%' or title ilike '%an toàn%' or title ilike '%thẻ at%' then 'the_atvsld'
  when title ilike '%vào cổng%' then 'giay_vao_cong'
  else kind
end
where coalesce(kind, '') = '';

drop policy if exists projects_select_safety on public.projects;
create policy projects_select_safety on public.projects for select to authenticated
  using (public.has_duty('an_toan') or public.has_duty('nhan_su'));

drop policy if exists tasks_select_safety on public.tasks;
create policy tasks_select_safety on public.tasks for select to authenticated
  using (public.has_duty('an_toan') or public.has_duty('nhan_su'));

drop policy if exists diaries_select_safety on public.diaries;
create policy diaries_select_safety on public.diaries for select to authenticated
  using (public.has_duty('an_toan') or public.has_duty('nhan_su'));

drop policy if exists attendance_read_safety on public.attendance;
create policy attendance_read_safety on public.attendance for select to authenticated
  using (public.has_duty('an_toan') or public.has_duty('nhan_su'));

drop policy if exists project_staff_read_safety on public.project_staff;
create policy project_staff_read_safety on public.project_staff for select to authenticated
  using (public.has_duty('an_toan') or public.has_duty('nhan_su'));

drop policy if exists documents_read_quote on public.documents;
create policy documents_read_quote on public.documents
  for select to authenticated
  using (
    public.can_quote()
    and documents.kind = 'tep'
    and exists (
      select 1 from public.surveys s
      where s.project_id = documents.project_id
        and s.status in ('dang_bao_gia', 'da_bao_gia', 'trien_khai')
    )
  );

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
  linked uuid;
  pid uuid;
  qid uuid;
  person uuid;
  line record;
  task_code text;
  task_name text;
  n int := 0;
  project_status text;
  project_gate text;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới triển khai dự án.';
  end if;
  select status, title, client_name, address, project_id
    into current_status, survey_title, survey_client, survey_address, linked
  from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'da_bao_gia' then
    raise exception 'Chỉ triển khai khi đã chốt báo giá.';
  end if;
  if start_on is not null and end_on is not null and end_on < start_on then
    raise exception 'Ngày kết thúc không trước ngày bắt đầu.';
  end if;
  if jsonb_typeof(p_body->'engineers') <> 'array' or jsonb_array_length(p_body->'engineers') = 0 then
    raise exception 'Chọn ít nhất một người theo dõi công trình.';
  end if;
  select id into qid from public.customer_quotes where survey_id = sid;
  if qid is null or not exists (select 1 from public.customer_quote_lines where quote_id = qid) then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;

  if linked is not null then
    pid := linked;
    select code, status, gate into project_code, project_status, project_gate
    from public.projects where id = pid;
    if project_code is null then
      raise exception 'Không tìm thấy công trình đã gắn với gói này.';
    end if;
    update public.projects
    set name = survey_title,
        customer = survey_client,
        site_address = coalesce(survey_address, site_address, ''),
        expected_start_date = coalesce(start_on, expected_start_date),
        expected_end_date = coalesce(end_on, expected_end_date),
        status = case
          when project_status in ('Open', 'On Hold', 'Completed', 'Cancelled') then project_status
          else 'Preparing'
        end,
        gate = case
          when project_status in ('Open', 'On Hold', 'Completed', 'Cancelled') then project_gate
          when project_gate = 'da_valid' then project_gate
          else 'cho_valid'
        end
    where id = pid;
  else
    if length(project_code) = 0 then
      raise exception 'Nhập mã công trình khi triển khai.';
    end if;
    if exists (select 1 from public.projects where code = project_code) then
      raise exception 'Mã công trình đã tồn tại.';
    end if;
    insert into public.projects (code, name, status, customer, summary_note, expected_start_date, expected_end_date, site_address, gate)
    values (project_code, survey_title, 'Preparing', survey_client, '', start_on, end_on, coalesce(survey_address, ''), 'cho_valid')
    returning id into pid;
  end if;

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
    if not exists (
      select 1 from public.tasks
      where project_id = pid and subject = task_name
    ) then
      insert into public.tasks (project_id, code, subject)
      values (pid, task_code, task_name);
    end if;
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

grant execute on function public.deploy_survey(jsonb) to authenticated;

notify pgrst, 'reload schema';

