do $patch$
declare source text;
begin
 perform pg_advisory_xact_lock(5300913);
alter table hstory.settings add column inventory jsonb not null default '[]',add column inventory_rev integer not null default 1;
update hstory.settings set inventory='[{"name": "전자드럼", "room": 1, "qty": 1, "spec": "", "gear": 0, "kind": "악기"}, {"name": "신디 A", "room": 1, "qty": 1, "spec": "", "gear": 1, "kind": "악기"}, {"name": "신디 B", "room": 1, "qty": 1, "spec": "", "gear": 2, "kind": "악기"}, {"name": "베이스", "room": 1, "qty": 1, "spec": "", "gear": 3, "kind": "악기"}, {"name": "통기타", "room": 1, "qty": 1, "spec": "", "gear": 4, "kind": "악기"}, {"name": "스피커", "room": 1, "qty": 2, "spec": "500w 액티브", "kind": "장비"}, {"name": "유선마이크", "room": 1, "qty": 2, "spec": "", "kind": "장비"}, {"name": "스피커", "room": 0, "qty": 1, "spec": "", "kind": "장비"}, {"name": "모니터", "room": 0, "qty": 1, "spec": "", "kind": "장비"}, {"name": "무선마이크", "room": 0, "qty": 2, "spec": "", "kind": "장비"}]'::jsonb where gear=array['전자드럼','신디 A','신디 B','베이스','통기타'];
 if not found then raise exception 'Check current gear before seeding';end if;
 select pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure) into source;
 if position($q$'gear',cfg.gear,'allowed'$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$'gear',cfg.gear,'allowed'$q$,$q$'gear',cfg.gear,'inventory',cfg.inventory,'inventoryRev',cfg.inventory_rev,'allowed'$q$);
 if position($q$ if op='config' and u.manager then$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$ if op='config' and u.manager then$q$,$q$ if op='inventory' and u.manager then
  declare
   pos int:=(payload->>'index')::int;
   loc int:=(payload->>'room')::int;
   amount int:=(payload->>'qty')::int;
   title text:=btrim(payload->>'name');
   spec text:=btrim(coalesce(payload->>'spec',''));
   kind text:=payload->>'kind';
   linked int;
   item_data jsonb;
  begin
   if (payload->>'rev')::int is distinct from cfg.inventory_rev then raise exception '장비 정보가 변경되었습니다. 새로고침 후 다시 시도하세요.';end if;
   if pos is null or pos < -1 or pos >= jsonb_array_length(cfg.inventory) or loc is null or loc not in (0,1)
    or amount is null or amount not between 1 and 9999 or kind is null or kind not in ('악기','장비')
    or coalesce(title,'') !~ '[^[:space:]]' or length(title)>60 or length(spec)>160 then raise exception '공간, 이름, 수량과 제원을 확인하세요.';end if;
   if pos>=0 then
    linked:=(cfg.inventory->pos->>'gear')::int;
    if linked is not null and (loc<>1 or kind<>'악기') then raise exception '예약에 연결된 악기는 이동할 수 없습니다.';end if;
   elsif kind='악기' and loc=1 then
    linked:=cardinality(cfg.gear);
   end if;
   item_data:=jsonb_build_object('name',title,'spec',spec,'qty',amount,'room',loc,'kind',kind);
   if linked is not null then
    cfg.gear[linked+1]:=title;
    item_data:=item_data||jsonb_build_object('gear',linked);
   end if;
   update hstory.settings set gear=cfg.gear,inventory_rev=cfg.inventory_rev+1,
    inventory=case when pos=-1 then cfg.inventory||jsonb_build_array(item_data) else jsonb_set(cfg.inventory,array[pos::text],item_data) end where id=1;
   return '{}';
  end;
 end if;
 if op='config' and u.manager then
  if payload->'gear' is distinct from to_jsonb(cfg.gear) then raise exception '장비 목록을 새로고침하세요.';end if;$q$);
 execute source;
end $patch$;
