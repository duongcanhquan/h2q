-- Vấn đề kiểm tra thực địa thuộc một gói. Ảnh gắn vào vấn đề. Dòng báo giá trỏ về vấn đề đó.

create table if not exists public.survey_findings (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  sort_no int not null default 0,
  title text not null,
  detail text not null default '',
  method_note text not null default '',
  created_at timestamptz not null default now(),
  constraint survey_finding_title check (length(trim(title)) > 0)
);

alter table public.survey_photos
  add column if not exists finding_id uuid references public.survey_findings (id) on delete cascade;

alter table public.customer_quote_lines
  add column if not exists finding_id uuid references public.survey_findings (id) on delete set null;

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
  if not exists (select 1 from public.survey_findings where survey_id = p_id) then
    raise exception 'Chưa có vấn đề kiểm tra thực địa.';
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
  finding_ref uuid;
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
    if finish and rate <= 0 then
      raise exception 'Chốt báo giá thì mỗi hạng mục phải có đơn giá.';
    end if;
    amount := round(qty * rate);
    sort_no := sort_no + 1;
    insert into public.customer_quote_lines (quote_id, sort_no, code, description, unit, qty, rate, amount, finding_id)
    values (qid, sort_no, trim(coalesce(line->>'code', '')), description, trim(coalesce(line->>'unit', '')), qty, rate, amount, finding_ref);
  end loop;
  if finish then
    update public.surveys set status = 'da_bao_gia' where id = sid;
  end if;
  return jsonb_build_object('status', case when finish then 'da_bao_gia' else current_status end);
end;
$$;

create or replace function public.survey_photo_same_package()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.finding_id is null then
    raise exception 'Chọn vấn đề trước khi thêm ảnh.';
  end if;
  if not exists (
    select 1 from public.survey_findings f
    where f.id = new.finding_id and f.survey_id = new.survey_id
  ) then
    raise exception 'Ảnh không thuộc vấn đề của gói này.';
  end if;
  return new;
end;
$$;

drop trigger if exists survey_photos_same_package on public.survey_photos;
create trigger survey_photos_same_package
  before insert or update on public.survey_photos
  for each row execute function public.survey_photo_same_package();

create or replace function public.survey_roster(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.surveys where id = p_id) then
    raise exception 'Không có gói khảo sát.';
  end if;
  if not (
    public.is_survey_manager()
    or exists (select 1 from public.survey_assignees where survey_id = p_id and user_id = auth.uid())
    or (
      public.can_quote()
      and exists (
        select 1 from public.surveys
        where id = p_id and status in ('dang_bao_gia', 'da_bao_gia', 'trien_khai')
      )
    )
  ) then
    raise exception 'Không có gói khảo sát.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'full_name', coalesce(p.full_name, p.email, '')
    ) order by p.full_name)
    from public.survey_assignees a
    join public.profiles p on p.id = a.user_id
    where a.survey_id = p_id
  ), '[]'::jsonb);
end;
$$;

alter table public.survey_findings enable row level security;

drop policy if exists survey_findings_select on public.survey_findings;
create policy survey_findings_select on public.survey_findings
  for select to authenticated
  using (exists (select 1 from public.surveys s where s.id = survey_findings.survey_id));

drop policy if exists survey_findings_write on public.survey_findings;
create policy survey_findings_write on public.survey_findings
  for all to authenticated
  using (
    exists (
      select 1 from public.surveys s
      where s.id = survey_findings.survey_id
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
      where s.id = survey_findings.survey_id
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

grant select, insert, update, delete on public.survey_findings to authenticated;
grant execute on function public.survey_photo_same_package() to authenticated;
grant execute on function public.survey_roster(uuid) to authenticated;
grant execute on function public.submit_survey(uuid) to authenticated;
grant execute on function public.save_customer_quote(jsonb) to authenticated;
