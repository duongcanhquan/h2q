-- Speed up the screens that filter attendance and tasks by project or person.

create index if not exists attendance_project_date_idx
  on public.attendance (project_id, work_date desc);

create index if not exists attendance_worker_date_idx
  on public.attendance (worker_id, work_date desc);

create index if not exists tasks_project_id_idx
  on public.tasks (project_id);
