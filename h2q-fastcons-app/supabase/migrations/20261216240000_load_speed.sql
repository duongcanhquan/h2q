-- Đếm tiến độ và phiếu chờ ngay trong cơ sở dữ liệu, không kéo từng hạng mục về app.
-- Chạy một lần trên project đang dùng. Chạy lại cũng được.

create index if not exists tasks_roll_idx
  on public.tasks (project_id, actual_end, planned_end)
  where is_group = false;

create index if not exists measurements_pending_project_idx
  on public.measurements (project_id)
  where approval_status = 'Pending Approval';

do $$
begin
  if to_regclass('public.gl_lines') is not null then
    execute 'create index if not exists gl_lines_journal_idx on public.gl_lines (journal_id)';
  end if;
end $$;

create or replace function public.overview_roll(p_today date)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'project_id', project_id,
        'total', total,
        'done', done,
        'late', late
      ))
      from (
        select
          project_id,
          count(*)::int as total,
          count(*) filter (where actual_end is not null)::int as done,
          count(*) filter (where actual_end is null and planned_end is not null and planned_end < p_today)::int as late
        from public.tasks
        where is_group = false
        group by project_id
      ) counted
    ), '[]'::jsonb),
    'pending', coalesce((
      select jsonb_agg(jsonb_build_object('project_id', project_id, 'count', n))
      from (
        select project_id, count(*)::int as n
        from public.measurements
        where approval_status = 'Pending Approval'
        group by project_id
      ) pending
    ), '[]'::jsonb),
    'late', coalesce((
      select jsonb_agg(jsonb_build_object(
        'project_id', project_id,
        'subject', subject,
        'planned_end', planned_end
      ))
      from (
        select project_id, subject, planned_end
        from public.tasks
        where is_group = false
          and actual_end is null
          and planned_end is not null
          and planned_end < p_today
        order by planned_end
        limit 40
      ) late_rows
    ), '[]'::jsonb)
  );
$$;

grant execute on function public.overview_roll(date) to authenticated;
