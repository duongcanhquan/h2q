-- Ô chức năng trên từng người: thi công, kiểm soát, quản lý, báo giá, kế toán, nhân sự.
-- Admin luôn có mọi ô. Quỹ văn phòng vẫn chỉ admin ghi.

alter table public.profiles
  add column if not exists duties text[] not null default '{}';

create or replace function public.has_duty(p_duty text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (app_role = 'admin' or p_duty = any (coalesce(duties, '{}')))
  );
$$;

update public.profiles
set duties = array['thi_cong', 'kiem_soat', 'quan_ly', 'bao_gia', 'ke_toan', 'nhan_su']::text[]
where app_role = 'admin' and cardinality(duties) = 0;

update public.profiles
set duties = array['thi_cong', 'kiem_soat', 'quan_ly']::text[] || case when can_quote then array['bao_gia']::text[] else '{}'::text[] end
where app_role = 'approver' and cardinality(duties) = 0;

update public.profiles
set duties = array['thi_cong']::text[] || case when can_quote then array['bao_gia']::text[] else '{}'::text[] end
where app_role = 'engineer' and cardinality(duties) = 0;

update public.profiles p
set duties = (
  select array(select distinct unnest(p.duties || array['kiem_soat']::text[]))
)
where exists (
  select 1 from public.project_members m
  where m.user_id = p.id and m.member_role in ('approver', 'admin')
) and not ('kiem_soat' = any (p.duties));

create or replace function public.is_survey_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_duty('quan_ly');
$$;

create or replace function public.can_quote()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_duty('bao_gia') or exists (
    select 1 from public.profiles
    where id = auth.uid() and (app_role = 'admin' or can_quote)
  );
$$;

do $$
declare
  rec record;
  def text;
begin
  for rec in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosrc like '%Chỉ admin mới ghi%'
  loop
    def := pg_get_functiondef(rec.oid);
    def := regexp_replace(def,
      'if not public\.is_admin\(\) then\s+raise exception ''Chỉ admin mới ghi sổ quỹ\.'';\s+end if;',
      'if not public.has_duty(''ke_toan'') then raise exception ''Bạn không có quyền kế toán.''; end if; if coalesce(p_body->>''book'', '''') = ''van_phong'' and not public.is_admin() then raise exception ''Quỹ văn phòng chỉ admin ghi.''; end if;',
      'g');
    def := regexp_replace(def,
      'if not public\.is_admin\(\) then\s+raise exception ''Chỉ admin mới ghi kho\.'';\s+end if;',
      'if not public.has_duty(''quan_ly'') then raise exception ''Bạn không có quyền quản lý.''; end if;',
      'g');
    def := regexp_replace(def,
      'if not public\.is_admin\(\) then\s+raise exception ''Chỉ admin mới ghi sổ công văn\.'';\s+end if;',
      'if not public.has_duty(''quan_ly'') then raise exception ''Bạn không có quyền quản lý.''; end if;',
      'g');
    execute def;
  end loop;
end $$;

do $$
declare
  def text;
begin
  select pg_get_functiondef('public.decide_measurement(uuid, text, text)'::regprocedure) into def;
  if def is not null and position('has_duty' in def) = 0 then
    def := replace(def,
      'select public.is_admin() or exists (',
      'select public.is_admin() or (public.has_duty(''kiem_soat'') and public.is_project_member(rec.project_id)) or exists (');
    execute def;
  end if;
exception
  when undefined_function then
    null;
end $$;

drop policy if exists projects_select_duty on public.projects;
drop policy if exists projects_insert_duty on public.projects;
drop policy if exists projects_update_duty on public.projects;
drop policy if exists tasks_select_duty on public.tasks;
drop policy if exists tasks_write_duty on public.tasks;
drop policy if exists tasks_update_duty on public.tasks;
drop policy if exists tasks_delete_duty on public.tasks;
drop policy if exists boq_select_duty on public.boq_items;
drop policy if exists boq_write_duty on public.boq_items;
drop policy if exists profiles_select_hr on public.profiles;
drop policy if exists profiles_update_hr on public.profiles;
drop policy if exists members_select_hr on public.project_members;
drop policy if exists members_write_hr on public.project_members;
drop policy if exists boq_headers_duty on public.boq_headers;
drop policy if exists packages_duty on public.work_packages;
drop policy if exists subs_duty on public.subcontractors;
drop policy if exists orders_duty on public.work_orders;
drop policy if exists order_lines_duty on public.work_order_lines;
drop policy if exists changes_duty on public.scope_changes;
drop policy if exists payment_cert_duty on public.payment_certificates;
drop policy if exists payment_line_duty on public.payment_lines;
drop policy if exists locations_duty on public.stock_locations;
drop policy if exists items_duty on public.stock_items;
drop policy if exists suppliers_duty on public.suppliers;
drop policy if exists prices_duty on public.material_prices;
drop policy if exists uses_duty on public.material_uses;
drop policy if exists quotes_duty on public.quotations;
drop policy if exists letters_duty on public.letters;
drop policy if exists crews_duty on public.crews;
drop policy if exists crew_jobs_duty on public.crew_jobs;
drop policy if exists equipment_duty on public.equipment;
drop policy if exists workers_duty on public.workers;

create policy projects_select_duty on public.projects
  for select to authenticated
  using (public.has_duty('quan_ly') or public.has_duty('ke_toan') or public.has_duty('kiem_soat'));
create policy projects_insert_duty on public.projects
  for insert to authenticated
  with check (public.has_duty('quan_ly'));
create policy projects_update_duty on public.projects
  for update to authenticated
  using (public.has_duty('quan_ly'))
  with check (public.has_duty('quan_ly'));

create policy tasks_select_duty on public.tasks for select to authenticated using (public.has_duty('quan_ly'));
create policy tasks_write_duty on public.tasks for insert to authenticated with check (public.has_duty('quan_ly'));
create policy tasks_update_duty on public.tasks for update to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy tasks_delete_duty on public.tasks for delete to authenticated using (public.has_duty('quan_ly'));
create policy boq_select_duty on public.boq_items for select to authenticated using (public.has_duty('quan_ly'));
create policy boq_write_duty on public.boq_items for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));

create policy profiles_select_hr on public.profiles for select to authenticated using (public.has_duty('nhan_su'));
create policy profiles_update_hr on public.profiles
  for update to authenticated
  using (public.has_duty('nhan_su') and id <> auth.uid() and app_role <> 'admin')
  with check (public.has_duty('nhan_su') and id <> auth.uid() and app_role <> 'admin');
create policy members_select_hr on public.project_members for select to authenticated using (public.has_duty('nhan_su') or public.has_duty('quan_ly'));
create policy members_write_hr on public.project_members for all to authenticated using (public.has_duty('nhan_su')) with check (public.has_duty('nhan_su'));

create policy boq_headers_duty on public.boq_headers for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy packages_duty on public.work_packages for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy subs_duty on public.subcontractors for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy orders_duty on public.work_orders for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy order_lines_duty on public.work_order_lines for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy changes_duty on public.scope_changes for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy payment_cert_duty on public.payment_certificates for all to authenticated using (public.has_duty('ke_toan')) with check (public.has_duty('ke_toan'));
create policy payment_line_duty on public.payment_lines for all to authenticated using (public.has_duty('ke_toan')) with check (public.has_duty('ke_toan'));
create policy locations_duty on public.stock_locations for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy items_duty on public.stock_items for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy suppliers_duty on public.suppliers for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy prices_duty on public.material_prices for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy uses_duty on public.material_uses for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy quotes_duty on public.quotations for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy letters_duty on public.letters for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy crews_duty on public.crews for all to authenticated using (public.has_duty('kiem_soat')) with check (public.has_duty('kiem_soat'));
create policy crew_jobs_duty on public.crew_jobs for all to authenticated using (public.has_duty('kiem_soat')) with check (public.has_duty('kiem_soat'));
create policy equipment_duty on public.equipment for all to authenticated using (public.has_duty('kiem_soat')) with check (public.has_duty('kiem_soat'));
create policy workers_duty on public.workers for all to authenticated using (public.has_duty('kiem_soat')) with check (public.has_duty('kiem_soat'));

grant execute on function public.has_duty(text) to authenticated;
