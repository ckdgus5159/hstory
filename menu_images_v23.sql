-- Only public menu artwork is returned. The private table has no client grants.
create table hstory.menu_images (
 slot text primary key check(slot in ('book','direct','block','history','guide','scan','enter','exit','done')),
 image text not null check(length(image)<=140000)
);
alter table hstory.menu_images enable row level security;
revoke all on hstory.menu_images from public,anon,authenticated;
create function public.hs_menu_images(p_slot text default null,p_image text default null,p_ticket text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare bytes bytea;
begin
 if p_slot is not null then
  if not exists(select 1 from hstory.sessions s join hstory.members m using(login)
   where s.digest=encode(extensions.digest(p_ticket,'sha256'),'hex')
   and s.expires>now() and m.enabled and m.manager)
  then raise exception '관리자 로그인 후 변경할 수 있습니다.';end if;
  if p_image is null then
   delete from hstory.menu_images where slot=p_slot;
  else
   if p_image<>'' then
    if length(p_image)>140000 or p_image ~ '[^a-zA-Z0-9+/=]' then raise exception '이미지 형식을 확인하세요.';end if;
    bytes:=decode(p_image,'base64');
    if substring(bytes from 1 for 4)<>decode('52494646','hex') or substring(bytes from 9 for 7)<>decode('57454250565038','hex') then raise exception 'WebP 이미지만 저장할 수 있습니다.';end if;
   end if;
   insert into hstory.menu_images values(p_slot,p_image) on conflict(slot) do update set image=excluded.image;
  end if;
 end if;
 return coalesce((select jsonb_object_agg(slot,image) from hstory.menu_images),'{}'::jsonb);
end $$;
revoke all on function public.hs_menu_images(text,text,text) from public;
grant execute on function public.hs_menu_images(text,text,text) to anon,authenticated;
notify pgrst,'reload schema';
