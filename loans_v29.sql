-- Run once after the existing hs_api migrations. Inventory indices are append-only.
create table hstory.loans(
 id bigint generated always as identity primary key, idx int not null check(idx>=0),
 owner_id text not null references hstory.members, team text not null, title text not null,
 qty int not null check(qty between 1 and 9999), back int not null default 0 check(back between 0 and qty),
 starts date not null, due date not null check(due>=starts), purpose text not null,
 state text not null default 'pending' check(state in ('pending','out','done','cancelled','rejected')),
 history jsonb not null default '[]'
);
create index loans_stock on hstory.loans(idx,state,starts,due);
create table hstory.stock_checks(
 id bigint generated always as identity primary key,idx int not null, inspector text not null,
 checked timestamptz not null default now(), damaged int not null, memo text not null
);
revoke all on hstory.loans,hstory.stock_checks from public,anon,authenticated;

-- Count the peak simultaneous commitment. Keep overdue physical stock unavailable.
create function hstory.held(i int,a date,z date,skip_id bigint default 0)
returns int language sql stable set search_path='' as $$
 with spans as (
 select greatest(a,starts) d,case when state='out' and due<(now() at time zone 'Asia/Seoul')::date then 'infinity'::date else due end e, qty-back n
 from hstory.loans where idx=i and state in ('out') and id<>skip_id and starts<=z
 )
 select coalesce(max(total),0)::int from (select (select sum(n) from spans where d<=p.d and e>=p.d) total from (select distinct d from spans) p) v
$$;

create function hstory.loan_action(op text,p jsonb,u hstory.members,c hstory.settings)
returns jsonb language plpgsql set search_path='' as $$
declare
 l hstory.loans; i int:=(p->>'idx')::int; n int:=(p->>'qty')::int;
 a date:=(now() at time zone 'Asia/Seoul')::date; z date:=(p->>'due')::date; d date:=(now() at time zone 'Asia/Seoul')::date;
 note text:=btrim(coalesce(p->>'note','')); item jsonb; bad int; total int; log_entry jsonb;
begin
 if u.login is null then raise exception '로그인 후 이용해 주세요.';end if;
 if op='loan_list' then
  return jsonb_build_object('day',d,'rev',c.inventory_rev,
   'rows',coalesce((select jsonb_agg(to_jsonb(t) order by t.id desc) from hstory.loans t where u.manager or t.owner_id=u.login),'[]'),
   'held',coalesce((select jsonb_agg(jsonb_build_object('idx',idx,'qty',qty-back,'state',state,'starts',starts,'due',due)) from hstory.loans where state in ('out')),'[]'),
   'checks',case when u.manager then coalesce((select jsonb_agg(t order by t.id desc) from hstory.stock_checks t),'[]') else '[]'::jsonb end);
 end if;
 if length(note)>400 then raise exception '내용은 400자까지 입력하세요.';end if;
 if op not in ('loan_request','loan_cancel') and not u.manager then raise exception '관리자 전용입니다.';end if;
 if op not in ('loan_request','loan_check') then
  select * into l from hstory.loans where id=(p->>'id')::bigint for update;
  if not found or not (u.manager or u.login=l.owner_id) then raise exception '대여 권한을 확인하세요.';end if;
  i:=l.idx; a:=l.starts;z:=l.due;
 end if;
 item:=c.inventory->i;
 if i is null or i<0 or item is null then raise exception '장비를 확인하세요.';end if;
 total:=(item->>'qty')::int; bad:=coalesce((item->>'damaged')::int,0);
 if op in ('loan_request','loan_check') and (p->>'rev')::int is distinct from c.inventory_rev then raise exception '장비 정보가 바뀌었습니다. 새로고침해 주세요.';end if;
 if op='loan_check' then
  if n is null or n<0 or n>total-coalesce((select sum(qty-back) from hstory.loans where idx=i and state='out'),0) then raise exception '보관 중인 수량을 확인하세요.';end if;
  insert into hstory.stock_checks(idx,inspector,damaged,memo) values(i,u.login,n,note);
  update hstory.settings set inventory_rev=inventory_rev+1,inventory=jsonb_set(inventory,array[i::text],item||jsonb_build_object('damaged',n,'inspected',d,'repair',note)) where id=1;
  return '{}';
 end if;
 if op in ('loan_request','loan_approve') then
  if op='loan_request' then
   if a is null or a<d or z is null or z<a or not isfinite(z) or not isfinite(a) or note!~'[^[:space:]]' then raise exception '대여일, 반납 예정일 및 사용 목적을 확인하세요.';end if;
  else
   n:=l.qty;
   if z<d then raise exception '대여 기간을 확인하세요.';end if;
  end if;
  if n is null or n<1 or n+hstory.held(i,greatest(a,d),z,coalesce(l.id,0))>total-bad then raise exception '해당 기간에 대여 가능한 수량이 부족합니다.';end if;
  if item->>'gear' is not null and n+hstory.held(i,greatest(a,d),z,coalesce(l.id,0))>=total-bad and exists(select from hstory.bookings b where (item->>'gear')::int=any(b.g) and b.s<3 and b.begins<z+1 and b.ends>greatest(a,d)) then raise exception '해당 기간에 연습실에서 사용할 악기입니다.';end if;
 end if;
 if op='loan_request' then
  insert into hstory.loans(idx,owner_id,team,title,qty,starts,due,purpose) values(i,u.login,u.team,item->>'name',n,a,z,note) returning * into l;
 elsif op='loan_approve' and l.state='pending' then l.state:='out';l.starts:=d;

 elsif op='loan_cancel' and l.state ='pending' and note~'[^[:space:]]' then l.state:='cancelled';
 elsif op='loan_reject' and l.state='pending' and note~'[^[:space:]]' then l.state:='rejected';
 elsif op='loan_return' and l.state='out' then
  if n is null or n<1 or n>l.qty-l.back or (p->>'previous')::int is distinct from l.back then raise exception '이미 처리됐거나 반납 수량이 맞지 않습니다.';end if;
  l.back:=l.back+n;
  if l.back=l.qty then l.state:='done';end if;
 else raise exception '현재 상태와 처리 사유를 확인하세요.';end if;
 log_entry:=jsonb_build_object('op',op,'at',clock_timestamp(),'login',u.login,'qty',n,'note',note);
 update hstory.loans set starts=l.starts,state=l.state,back=l.back,history=history||jsonb_build_array(log_entry) where id=l.id;
 return jsonb_build_object('id',l.id);
end $$;
revoke all on function hstory.loan_action(text,jsonb,hstory.members,hstory.settings),hstory.held(int,date,date,bigint) from public,anon,authenticated;

-- Reuse hs_api session checks, role lookup and transaction lock across room and equipment operations.
do $patch$
declare src text:=pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure);
begin
 if position('hstory.loan_action' in src)>0 then raise exception '이미 적용된 버전입니다.';end if;
 src:=replace(src,'if op=''door_codes'' and u.manager then',$s$
 if left(op,5)='loan_' then return hstory.loan_action(op,payload,u,cfg);end if;
 if op='door_codes' and u.manager then$s$);
 src:=replace(src,'loc not in (0,1)','loc not in (0,1,2,3)');
 src:=replace(src,'item_data:=jsonb_build_object(',$s$
   if loc=3 and (length(btrim(coalesce(payload->>'place',''))) not between 1 and 60) then raise exception '보관 장소를 입력하세요.';end if;
   if pos>=0 and exists(select from hstory.loans where idx=pos and state in ('pending','out')) and
     (title is distinct from (cfg.inventory->pos->>'name') or loc is distinct from (cfg.inventory->pos->>'room')::int or amount is distinct from (cfg.inventory->pos->>'qty')::int or coalesce(payload->>'place','')<>coalesce(cfg.inventory->pos->>'place','')) then raise exception '진행 중인 대여가 있어 이름, 수량, 장소를 변경할 수 없습니다.';end if;
   if pos>=0 and damaged>amount-coalesce((select sum(qty-back) from hstory.loans where idx=pos and state='out'),0) then raise exception '대여 중인 수량을 확인하세요.';end if;
   item_data:=jsonb_build_object('place',case when loc=3 then btrim(payload->>'place') else '' end,$s$);
 src:=replace(src,'''inventory'',cfg.inventory,',$s$'inventory',(select coalesce(jsonb_agg(case when u.manager then it when u.login is null and (it->>'room')::int>=2 then '{}'::jsonb else it-'repair'-'inspected' end order by ord),'[]') from jsonb_array_elements(cfg.inventory) with ordinality v(it,ord)),$s$);
 src:=replace(src,'if exists(select from jsonb_array_elements(cfg.inventory) j where',$s$
  if exists(select from jsonb_array_elements(cfg.inventory) with ordinality v(it,ord) where (it->>'gear')::int=any(gs) and hstory.held(ord::int-1,a::date,(z-interval '1 second')::date)+coalesce((it->>'damaged')::int,0)>=(it->>'qty')::int) then raise exception '선택한 악기는 대여 중이거나 점검 중입니다.';end if;
  if exists(select from jsonb_array_elements(cfg.inventory) j where$s$);
 if position('hstory.loan_action' in src)=0 or position('hstory.held' in src)=0 or position('진행 중인 대여' in src)=0 or position('it-''repair''' in src)=0 then raise exception 'hs_api 버전을 확인하세요.';end if;
 execute src;
end $patch$;
