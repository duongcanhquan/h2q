-- Dán toàn bộ file này vào Supabase → SQL Editor → Run.
-- Chạy sau file nhân sự lương. Thêm hai cột ảnh minh chứng cho yêu cầu chấm công.

alter table public.staff_claims add column if not exists photo_1 text;
alter table public.staff_claims add column if not exists photo_2 text;

update public.staff_claims as later
set status = 'khong',
    review_note = coalesce(nullif(later.review_note, ''), 'Trùng yêu cầu chờ duyệt.'),
    reviewed_at = now()
where later.kind = 'lam_them'
  and later.status = 'cho'
  and exists (
    select 1
    from public.staff_claims as earlier
    where earlier.kind = 'lam_them'
      and earlier.status = 'cho'
      and earlier.worker_id = later.worker_id
      and earlier.work_date = later.work_date
      and (earlier.created_at, earlier.id) < (later.created_at, later.id)
  );

update public.staff_claims as later
set status = 'khong',
    review_note = coalesce(nullif(later.review_note, ''), 'Trùng làm thêm đã nhận.'),
    reviewed_at = now()
where later.kind = 'lam_them'
  and later.status = 'nhan'
  and exists (
    select 1
    from public.staff_claims as earlier
    where earlier.kind = 'lam_them'
      and earlier.status = 'nhan'
      and earlier.worker_id = later.worker_id
      and earlier.work_date = later.work_date
      and (earlier.created_at, earlier.id) < (later.created_at, later.id)
  );

drop index if exists public.staff_claims_one_pending_ot;
create unique index if not exists staff_claims_one_active_ot
  on public.staff_claims (worker_id, work_date)
  where kind = 'lam_them' and status in ('cho', 'nhan');

drop policy if exists site_photos_read on storage.objects;
create policy site_photos_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'site-photos'
    and (
      split_part(name, '/', 2) <> 'cham-cong'
      or split_part(name, '/', 1) = auth.uid()::text
      or public.is_admin()
      or public.has_duty('nhan_su')
      or public.has_duty('duyet_cong')
    )
  );

create or replace function public.staff_claim_photo_url_ok(photo text, owner text)
returns boolean
language plpgsql
immutable
as $$
declare
  raw text := btrim(coalesce(photo, ''));
begin
  if raw = '' then
    return true;
  end if;
  if owner is null or owner = '' or position('..' in raw) > 0 then
    return false;
  end if;
  if raw !~* '\.(jpe?g|png|webp|heic|heif)(\?.*)?$' then
    return false;
  end if;
  return raw like '/api/files?key=' || owner || '%2Fcham-cong%2F%'
    or raw like '/api/files?key=' || owner || '/cham-cong/%';
end;
$$;

create or replace function public.staff_claim_photos_ok()
returns trigger
language plpgsql
as $$
declare
  owner text;
begin
  select profile_id::text into owner from public.workers where id = new.worker_id;
  if not public.staff_claim_photo_url_ok(new.photo_1, owner)
    or not public.staff_claim_photo_url_ok(new.photo_2, owner) then
    raise exception 'Ảnh minh chứng không hợp lệ.';
  end if;
  return new;
end;
$$;

drop trigger if exists staff_claim_photos_ok on public.staff_claims;
create trigger staff_claim_photos_ok
before insert or update of photo_1, photo_2, worker_id on public.staff_claims
for each row execute function public.staff_claim_photos_ok();
