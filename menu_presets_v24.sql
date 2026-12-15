-- Fail safely if an upload has been added since preflight. Never discard existing images.
alter table hstory.menu_images add constraint menu_images_preset_only
 check (image in ('','wait','approve','cancel','reschedule','inspect','repair','alert','barrier','announce','bell','help','note','key','shield','stats','admin','camera','handoff','tidy','cheer','calendar','guide','scan','arrival','departure','thanks','cleaning','guitar','drums','vocal'));
create or replace function public.hs_menu_images(p_slot text default null,p_image text default null,p_ticket text default null)
returns jsonb language plpgsql security definer set search_path='' as $$

begin
 if p_slot is not null then
  if not exists(select 1 from hstory.sessions s join hstory.members m using(login)
   where s.digest=encode(extensions.digest(p_ticket,'sha256'),'hex')
   and s.expires>now() and m.enabled and m.manager)
  then raise exception '관리자 로그인 후 변경할 수 있습니다.';end if;
  if p_image is null then
   delete from hstory.menu_images where slot=p_slot;
  else
   insert into hstory.menu_images values(p_slot,p_image) on conflict(slot) do update set image=excluded.image;
  end if;
 end if;
 return coalesce((select jsonb_object_agg(slot,image) from hstory.menu_images),'{}'::jsonb);
end $$;
revoke all on function public.hs_menu_images(text,text,text) from public;
grant execute on function public.hs_menu_images(text,text,text) to anon,authenticated;
notify pgrst,'reload schema';
