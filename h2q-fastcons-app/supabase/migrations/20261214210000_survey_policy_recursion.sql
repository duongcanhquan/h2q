-- surveys_select đọc survey_assignees, còn survey_assignees_select lại đọc surveys.
-- Hai chính sách gọi lẫn nhau nên Postgres báo infinite recursion.
-- Hàm security definer đọc người được giao mà không chạy lại chính sách.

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
    or (public.can_quote() and status in ('dang_bao_gia', 'da_bao_gia', 'trien_khai'))
  );

drop policy if exists survey_assignees_select on public.survey_assignees;
create policy survey_assignees_select on public.survey_assignees
  for select to authenticated
  using (user_id = auth.uid() or public.is_survey_manager());

grant execute on function public.survey_assigned(uuid) to authenticated;
