-- Người đăng nhập sửa họ tên và ảnh đại diện của chính mình.
-- Không sửa được quyền, email hay công trình từ hàm này.
-- Chạy trên project uaxdbaeyhqcyllksrfiu.

alter table public.profiles add column if not exists avatar_url text;

create or replace function public.save_my_profile(p_name text, p_avatar text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text := trim(coalesce(p_name, ''));
  avatar text := nullif(trim(coalesce(p_avatar, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Chưa đăng nhập.';
  end if;
  if char_length(display_name) < 2 or char_length(display_name) > 80 then
    raise exception 'Họ tên từ 2 đến 80 ký tự.';
  end if;
  if avatar is not null and (char_length(avatar) > 500 or avatar !~ '^https?://') then
    raise exception 'Ảnh đại diện không hợp lệ.';
  end if;
  update public.profiles
  set full_name = display_name,
      avatar_url = avatar
  where id = auth.uid();
end;
$$;

grant execute on function public.save_my_profile(text, text) to authenticated;
