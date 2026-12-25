-- Dán toàn bộ file này vào Supabase SQL Editor rồi chạy.
-- Chép khối lượng, đơn vị, đơn giá từ báo giá sang dự toán sau khi triển khai.
-- Quản lý không cần quyền báo giá vẫn chép được, vì hàm chạy với quyền chủ sở hữu.

alter table public.boq_items add column if not exists finding_id uuid references public.survey_findings (id) on delete set null;

create or replace function public.copy_quote_to_boq(p_survey uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
  st text;
  qid uuid;
  n integer := 0;
  rec record;
  line_code text;
  task_id uuid;
  used text[] := '{}';
  inserted integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới chép khối lượng sang dự toán.';
  end if;

  select project_id, status into pid, st
  from public.surveys
  where id = p_survey;

  if pid is null or st is distinct from 'trien_khai' then
    return 0;
  end if;
  if exists (select 1 from public.boq_items where project_id = pid) then
    return 0;
  end if;

  select id into qid from public.customer_quotes where survey_id = p_survey;
  if qid is null or not exists (select 1 from public.customer_quote_lines where quote_id = qid) then
    return 0;
  end if;

  for rec in
    select l.code, l.description, l.unit, l.qty, l.rate, l.finding_id
    from public.customer_quote_lines l
    where l.quote_id = qid
    order by l.sort_no
  loop
    n := n + 1;
    line_code := nullif(trim(rec.code), '');
    if line_code is null then
      line_code := 'HM-' || lpad(n::text, 2, '0');
    end if;
    while line_code = any (used) loop
      line_code := line_code || '-' || n::text;
    end loop;
    used := array_append(used, line_code);

    task_id := null;
    select t.id into task_id
    from public.tasks t
    where t.project_id = pid and t.code = line_code
    limit 1;
    if task_id is null then
      select t.id into task_id
      from public.tasks t
      where t.project_id = pid and position(rec.description in t.subject) > 0
      order by t.code
      limit 1;
    end if;

    insert into public.boq_items (project_id, task_id, code, description, unit, planned_qty, rate, finding_id)
    values (
      pid,
      task_id,
      line_code,
      rec.description,
      nullif(trim(rec.unit), ''),
      coalesce(rec.qty, 0),
      coalesce(rec.rate, 0),
      rec.finding_id
    );
    inserted := inserted + 1;
  end loop;

  return inserted;
end;
$$;

grant execute on function public.copy_quote_to_boq(uuid) to authenticated;
