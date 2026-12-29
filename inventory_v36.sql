-- Preserve array positions used by loans and inspections. Keep archived gear IDs for historical bookings.
create table hstory.inventory_events(
 id bigint generated always as identity primary key, at_time timestamptz not null default clock_timestamp(),
 actor text not null, action text not null, idx int not null, destination int,
 title text not null, qty int not null, damaged int not null, origin text not null, target text, reason text not null
);
alter table hstory.inventory_events enable row level security;
revoke all on hstory.inventory_events from public,anon,authenticated;
alter table hstory.loans add column original_location text;

create function hstory.inventory_action(op text,p jsonb,u hstory.members,c hstory.settings)
returns jsonb language plpgsql set search_path='' as $$
declare
 i int:=(p->>'index')::int; j int; x jsonb; y jsonb; gear_id int; total int; bad int; n int; broken int;
 dest text:=p->>'target'; src text; loc int; memo text:=btrim(coalesce(p->>'note',''));
 labels text[]:=array['연습실 · 보컬방','연습실 · 악기방','연습실 · 메인홀','지하창고','3층사물함'];
begin
 if u.manager is not true then raise exception '관리자 전용입니다.';end if;
 if op='stock_history' then
  return jsonb_build_object('events',(select coalesce(jsonb_agg(e order by e.id desc),'[]') from hstory.inventory_events e));
 end if;
 if (p->>'rev')::int is distinct from c.inventory_rev then raise exception '장비 정보가 바뀌었습니다. 새로고침하세요.';end if;
 x:=c.inventory->i;
 if i is null or i<0 or x is null or coalesce((x->>'archived')::boolean,false)<>(op='stock_restore') then raise exception '장비 상태를 확인하세요.';end if;
 total:=(x->>'qty')::int;bad:=coalesce((x->>'damaged')::int,0);gear_id:=(x->>'gear')::int;
 src:=case when (x->>'room')::int=3 then x->>'place' else labels[(x->>'room')::int+1] end;
 if length(memo)>400 or (op='stock_archive' and memo !~ '[^[:space:]]') then raise exception '삭제 사유를 입력하거나 메모 길이를 확인하세요.';end if;
 if exists(select from hstory.loans where idx=i and state in ('pending','out')) then raise exception '대여 승인 대기 또는 미반납 장비입니다. 대여 처리를 먼저 완료하세요.';end if;
 if gear_id is not null and exists(select from hstory.bookings where g @> array[gear_id] and (s=2 or (s in (0,1) and ends>clock_timestamp() at time zone 'Asia/Seoul'))) then raise exception '진행 중인 연습실 예약에 연결된 악기입니다.';end if;
 n:=total;broken:=bad;
 if op='stock_move' then
  loc:=array_position(labels,dest)-1;
  n:=(p->>'qty')::int;broken:=coalesce((p->>'broken')::int,0);
  if loc is null or dest=src or n is null or n not between 1 and total then raise exception '새 장소와 이동 수량을 확인하세요.';end if;
  if n=total then broken:=bad;end if;
  if broken not between 0 and least(n,bad) or n-broken>total-bad then raise exception '이동할 정상 및 고장 수량을 확인하세요.';end if;
  y:=x||jsonb_build_object('room',least(loc,3),'place',case when loc>=3 then dest else '' end,'qty',n,'damaged',broken);
  if n<total then
   j:=jsonb_array_length(c.inventory);
   y:=y-'gear';
   c.inventory:=jsonb_set(c.inventory,array[i::text],x||jsonb_build_object('qty',total-n,'damaged',bad-broken));
   insert into hstory.equipment_images(idx,jpeg) select j,jpeg from hstory.equipment_images where idx=i;
  else
   j:=i;
   update hstory.loans set original_location=src where idx=i and original_location is null;
  end if;
  if loc=1 and y->>'kind'='악기' and y->>'gear' is null then
   y:=y||jsonb_build_object('gear',cardinality(c.gear));c.gear:=array_append(c.gear,y->>'name');
  end if;
 elsif op='stock_archive' then
  update hstory.loans set original_location=src where idx=i and original_location is null;
  j:=i;y:=x||'{"archived":true}'::jsonb;dest:=null;
 elsif op='stock_restore' then
  j:=i;y:=x-'archived';dest:=src;
 else raise exception '잘못된 요청입니다.';end if;
 update hstory.settings set inventory=jsonb_set(c.inventory,array[j::text],y,true),gear=c.gear,inventory_rev=inventory_rev+1 where id=1;
 insert into hstory.inventory_events(actor,action,idx,destination,title,qty,damaged,origin,target,reason)
 values(u.login,op,i,j,x->>'name',n,broken,src,dest,memo);
 return jsonb_build_object('index',j);
end $$;
revoke all on function hstory.inventory_action(text,jsonb,hstory.members,hstory.settings) from public,anon,authenticated;

do $patch$
declare src text:=pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure);
 line_src text:=pg_get_functiondef('hstory.loan_line(text,jsonb,hstory.members,hstory.settings)'::regprocedure);
begin
 src:=replace(src,'select * into cfg from hstory.settings;',$s$select * into cfg from hstory.settings;
 if op in ('stock_move','stock_archive','stock_restore','stock_history') then return hstory.inventory_action(op,payload,u,cfg);end if;$s$);
 src:=replace(src,'case when u.manager then it when u.login is null',$s$case when u.manager then it when it->>'archived'='true' then '{"archived":true}'::jsonb when u.login is null$s$);
 src:=replace(src,'if op=''equipment_photo'' then',$s$if op='equipment_photo' then
  if (payload->>'index')::int<0 or cfg.inventory->((payload->>'index')::int)->>'archived'='true' then raise exception '장비를 확인하세요.';end if;$s$);
 src:=replace(src,$s$if linked is not null and (loc<>1 or kind<>'악기') then raise exception '예약에 연결된 악기는 이동할 수 없습니다.';end if;$s$,$s$
    if cfg.inventory->pos->>'archived'='true' then raise exception '삭제된 장비입니다.';end if;
    if loc is distinct from (cfg.inventory->pos->>'room')::int or (loc=3 and payload->>'place' is distinct from cfg.inventory->pos->>'place') then raise exception '장소 이동 메뉴를 이용하세요.';end if;
    if kind is distinct from cfg.inventory->pos->>'kind' then raise exception '장비 종류를 확인하세요.';end if;$s$);
 src:=replace(src,'gs:=hstory.ints(payload->''g'');',$s$gs:=hstory.ints(payload->'g');
  if exists(select from unnest(gs) z(id) where not exists(select from jsonb_array_elements(cfg.inventory) it where (it->>'gear')::int=z.id and it->>'room'='1' and it->>'archived' is distinct from 'true')) then raise exception '현재 악기방에서 사용할 수 없는 악기입니다.';end if;$s$);
 line_src:=replace(line_src,'if i is null or i<0 or item is null then',$s$if i is null or i<0 or item is null or item->>'archived'='true' then$s$);
 if src not like '%hstory.inventory_action%' or src not like '%장소 이동 메뉴%' or src not like '%현재 악기방%' or src not like '%"archived":true%' or line_src not like '%archived%' then raise exception 'API version mismatch';end if;
 execute src;execute line_src;
end $patch$;
