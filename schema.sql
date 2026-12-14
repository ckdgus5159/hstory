create schema hstory;
revoke all on schema hstory from public,anon,authenticated;
create extension if not exists pgcrypto with schema extensions;
create table hstory.members (
 login text primary key check(login ~ '^[a-z0-9_-]{3,30}$'),
 pw text not null, team text not null check(length(team) between 1 and 40),
 manager boolean not null default false, enabled boolean not null default true,
 failures int default 0, last_try timestamptz
);
create table hstory.sessions (
 digest text primary key, login text references hstory.members, expires timestamptz not null
);
create table hstory.settings (
 id int primary key default 1 check(id=1), gear text[], allowed int[], tasks text[], guides jsonb default '[]'
);
insert into hstory.settings(gear,allowed,tasks) values
(array['전자드럼','신디 A','신디 B','베이스','통기타'],array[1,2,3,4],array['정리 사진(퇴실 직전 촬영)','에어컨 종료','조명 종료','쓰레기 정리','화장실 조명 끄기','화장실 문 잠금 확인']);
alter table hstory.settings add column inventory jsonb not null default '[]',add column inventory_rev integer not null default 1;
update hstory.settings set inventory='[{"name": "전자드럼", "room": 1, "qty": 1, "spec": "", "gear": 0, "kind": "악기"}, {"name": "신디 A", "room": 1, "qty": 1, "spec": "", "gear": 1, "kind": "악기"}, {"name": "신디 B", "room": 1, "qty": 1, "spec": "", "gear": 2, "kind": "악기"}, {"name": "베이스", "room": 1, "qty": 1, "spec": "", "gear": 3, "kind": "악기"}, {"name": "통기타", "room": 1, "qty": 1, "spec": "", "gear": 4, "kind": "악기"}, {"name": "스피커", "room": 1, "qty": 2, "spec": "500w 액티브", "kind": "장비"}, {"name": "유선마이크", "room": 1, "qty": 2, "spec": "", "kind": "장비"}, {"name": "스피커", "room": 0, "qty": 1, "spec": "", "kind": "장비"}, {"name": "모니터", "room": 0, "qty": 1, "spec": "", "kind": "장비"}, {"name": "무선마이크", "room": 0, "qty": 2, "spec": "", "kind": "장비"}]'::jsonb where gear=array['전자드럼','신디 A','신디 B','베이스','통기타'];
create table hstory.bookings (
 id bigint generated always as identity primary key, owner_id text references hstory.members,
 team text not null, r int[] not null, g int[] not null, begins timestamp not null, ends timestamp not null,
 s int not null default 0, m text not null, p text[] not null,
 created timestamptz default now()
);
create table hstory.events (
 id bigint generated always as identity primary key, booking bigint references hstory.bookings,
 login text, action text, actor text, detail jsonb, photos jsonb, logged timestamptz default now()
);
create index if not exists hs_events_booking_idx on hstory.events(booking,id);
create function hstory.ints(j jsonb) returns int[] language sql immutable as $$
 select array(select distinct value::int from jsonb_array_elements_text(j) order by 1)
$$;
create table hstory.door_codes (
 action text primary key check(action in ('enter','exit')),
 code text not null unique default encode(extensions.gen_random_bytes(24),'hex')
);
revoke all on hstory.door_codes from public,anon,authenticated;
insert into hstory.door_codes(action) values ('enter'),('exit');
alter table hstory.bookings add column blocked boolean not null default false;
create table hstory.equipment_images (idx integer primary key, jpeg text not null);
revoke all on hstory.equipment_images from public,anon,authenticated;
create function public.hs_api(op text, payload jsonb default '{}', ticket text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 localtime_kr timestamp := clock_timestamp() at time zone 'Asia/Seoul';
 today date := (localtime_kr-interval '2 hours')::date;
 reason text:=btrim(coalesce(payload->>'reason',''));
 special boolean:=op in ('block','direct');
 issue_id bigint:=(payload->>'issue')::bigint;
 guest boolean := op in ('door_report','door_list','door_enter','door_exit');
 direction text := case when op='door_report' then 'exit' when op='door_list' then payload->>'direction' else substr(op,6) end;
 guest_team text := btrim(payload->>'affiliation');
 valid_keys text[] := '{}';
 target hstory.members;
 requested_role text;
 u hstory.members; b hstory.bookings; next_b hstory.bookings; cfg hstory.settings;
 login_id text:=lower(trim(payload->>'login')); password_input text:=payload->>'password';
 token text; key_hash text:=encode(extensions.digest(ticket,'sha256'),'hex');
 rs int[]; gs int[]; a timestamp; z timestamp; people text[]; n int;
 photos jsonb:=coalesce(payload->'photos','{}'); checks jsonb:=payload->'checks';
 actor text:=trim(payload->>'actor'); room int; k int; item text; waived boolean; required_keys text[]:='{}';
begin
 if op='login' then
  select * into u from hstory.members where login=login_id and enabled for update;
  if not found or (u.failures>=6 and u.last_try>now()-interval '10 minutes') then
   return '{"error":"로그인 정보를 확인하거나 잠시 후 다시 시도하세요."}';
  end if;
  if password_input is null or extensions.crypt(password_input,u.pw) is distinct from u.pw then
   update hstory.members set failures=case when last_try>now()-interval '10 minutes' then failures+1 else 1 end,last_try=now() where login=u.login;
   return '{"error":"로그인 정보를 확인하거나 잠시 후 다시 시도하세요."}';
  end if;
  update hstory.members set failures=0 where login=u.login;
  delete from hstory.sessions where expires<=now();
  token:=encode(extensions.gen_random_bytes(32),'hex');
  insert into hstory.sessions values(encode(extensions.digest(token,'sha256'),'hex'),u.login,now()+interval '12 hours');
  return jsonb_build_object('ticket',token);
 end if;
 if op='logout' then delete from hstory.sessions where digest=key_hash; return '{}'; end if;
 if op not in ('list','door_list') then perform pg_advisory_xact_lock(5300913); end if;
 select m.* into u from hstory.sessions t join hstory.members m using(login)
 where t.digest=key_hash and t.expires>now() and m.enabled;
 select * into cfg from hstory.settings;
 if op='door_codes' and u.manager then
  return (select jsonb_object_agg(action,code) from hstory.door_codes);
 end if;
 if guest then
  if not exists(select from hstory.door_codes where action=direction and code=payload->>'code') then
   raise exception '현장에 부착된 QR을 다시 스캔해 주세요.';
  end if;
  if op='door_list' then
   return jsonb_build_object('now',localtime_kr,'today',today,'tasks',cfg.tasks,'gear','[]'::jsonb,
    'rows',coalesce((select jsonb_agg(jsonb_build_object(
      'id',x.id,'r',x.r,'g','[]'::jsonb,'begins',x.begins,'ends',x.ends,'s',x.s,
      'following',case when direction='exit' then (
        select jsonb_agg(jsonb_build_object('id',y.id,'r',y.r,'team',y.team) order by y.id)
        from hstory.bookings y where not y.blocked and y.s in (1,2) and y.ends>localtime_kr and y.begins=x.ends and y.r&&x.r
      ) end
     ) order by x.begins)
     from hstory.bookings x where not x.blocked and cardinality(x.r)>0 and (
      (direction='enter' and x.s=1 and localtime_kr>=x.begins-interval '10 minutes' and localtime_kr<x.ends)
      or (direction='exit' and x.s=2)
     )),'[]'::jsonb));
  end if;
  if guest_team is null or guest_team !~ '[^[:space:]]' or length(guest_team)>40
    or actor is null or actor !~ '[^[:space:]]' or length(actor)>60 then
   raise exception '이름과 소속을 입력해 주세요.';
  end if;
  if op<>'door_report' and payload->'confirmed' is distinct from 'true'::jsonb then raise exception '체크리스트를 확인해 주세요.';end if;
  if op<>'door_report' and direction='exit' and payload->'tasks' is distinct from to_jsonb(cfg.tasks) then
   raise exception '점검 항목이 변경되었습니다. 새로고침 후 다시 작성해 주세요.';
  end if;
  u.login:=null;
  u.manager:=false;
  op:=case when op='door_report' then 'report' else direction end;
 end if;
 if op='list' then
  return jsonb_build_object('now',localtime_kr,'today',today,'gear',cfg.gear,'inventory',cfg.inventory,'inventoryRev',cfg.inventory_rev,'allowed',cfg.allowed,'tasks',cfg.tasks,
   'guides',cfg.guides,'login',u.login,'team',u.team,'manager',coalesce(u.manager,false),
   'role',case when u.login='admin' and u.manager then 'developer' when u.manager then 'manager' when u.login is not null then 'representative' end,
   'members',case when u.manager then (
    select jsonb_agg(jsonb_build_object('login',login,'team',team,'enabled',enabled,
      'role',case when login='admin' then 'developer' when manager then 'manager' else 'representative' end)
      order by (login='admin') desc, manager desc,login)
    from hstory.members
   ) end,
   'rows',coalesce((select jsonb_agg(jsonb_build_object('id',id,'r',r,'g',g,'begins',begins,'ends',ends,'s',s,
   'blocked',blocked,'reason',case when (u.manager or owner_id=u.login) and s in (4,5) then
    (select e.detail->>'reason' from hstory.events e where e.booking=bookings.id and e.action in ('reject','cancel') order by e.id desc limit 1) end,
   'mine',coalesce(owner_id=u.login,false),'team',case when blocked then '예약 차단' when u.login is not null then team
     when cardinality(r)>0 and s in (0,1,2) then case when team in ('하음성','조선대','전남대','본부','북구','광산') then team else '기타' end end,
   'm',case when owner_id=u.login or u.manager then m end,'p',case when owner_id=u.login or u.manager then p end) order by begins)
   from hstory.bookings where (s<3 and (s=2 or ends>today)) or ((u.manager or owner_id=u.login) and ends>today-60)),'[]'));
 end if;
 if u.login is null and not guest then raise exception '로그인이 필요합니다.'; end if;
 if op='password' or (op='member' and u.manager) then
  if op='password' then login_id:=u.login;
   if extensions.crypt(payload->>'old',u.pw) is distinct from u.pw then raise exception '현재 비밀번호를 확인하세요.';end if;
  elsif login_id=u.login then raise exception '본인 계정은 내 정보에서 변경하세요.'; end if;
  if op='member' then
   if login_id is null or login_id !~ '^[a-z0-9_-]{3,30}$' then raise exception '아이디 형식을 확인하세요.'; end if;
   if login_id='admin' then raise exception '개발자 계정은 변경할 수 없습니다.'; end if;
   if coalesce(trim(payload->>'team'),'')='' then raise exception '소속을 입력하세요.'; end if;
   select * into target from hstory.members where login=login_id for update;
   requested_role:=coalesce(payload->>'role','representative');
   if requested_role not in ('manager','representative') then raise exception '허용되지 않은 권한입니다.'; end if;
   if u.login<>'admin' and (requested_role='manager' or coalesce(target.manager,false)) then
    raise exception '관리자 계정은 개발자만 변경할 수 있습니다.';
   end if;
   if target.login is not null and payload->>'mode'='create' then raise exception '이미 사용 중인 아이디입니다.'; end if;
   if target.login is null and payload->>'mode'='edit' then raise exception '계정을 다시 확인하세요.'; end if;
   if target.manager and payload->>'role' is null then raise exception '화면을 새로고침하세요.'; end if;
   if requested_role='representative' and (target.login is null or target.manager)
      and (select count(*) from hstory.members where not manager)>=10 then
    raise exception '예약 담당자 계정은 10개까지 가능합니다. 권한 회수만 필요하면 사용 허용을 해제하세요.';
   end if;
   if target.login is null then
    if coalesce(password_input,'')='' then raise exception '비밀번호를 입력하세요.';end if;
    insert into hstory.members(login,pw,team,manager,enabled)
    values(login_id,'!',trim(payload->>'team'),requested_role='manager',(payload->>'enabled')::boolean);
   else
    update hstory.members set team=trim(payload->>'team'),manager=requested_role='manager',
      enabled=(payload->>'enabled')::boolean where login=login_id;
   end if;
  end if;
  if op='password' or coalesce(password_input,'')<>'' then
   if coalesce(length(password_input),0)<10 or octet_length(password_input)>72 then raise exception '비밀번호는 10자 이상, 72바이트 이내로 입력하세요.';end if;
   update hstory.members set pw=extensions.crypt(password_input,extensions.gen_salt('bf',10)),failures=0 where login=login_id;
  end if;
  delete from hstory.sessions where login=login_id;
  return '{}';
 end if;
 if op='equipment_photo' then
  return jsonb_build_object('jpeg',(select jpeg from hstory.equipment_images where idx=(payload->>'index')::int));
 end if;
 if op='inventory' and u.manager then
  declare
   pos int:=(payload->>'index')::int;
   loc int:=(payload->>'room')::int;
   amount int:=(payload->>'qty')::int;
   title text:=btrim(payload->>'name');
   spec text:=btrim(coalesce(payload->>'spec',''));
   kind text:=payload->>'kind';
   linked int;
   item_data jsonb;
   damaged integer:=coalesce((payload->>'damaged')::integer,0);
   repair text:=coalesce(payload->>'repair','');
   inspected date:=nullif(payload->>'inspected','')::date;
   jpeg_ text:=payload->>'jpeg';
   image_idx int:=case when pos=-1 then jsonb_array_length(cfg.inventory) else pos end;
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
   if damaged not between 0 and amount or length(repair)>400 or inspected>localtime_kr::date then raise exception '고장 수량, 수리 메모, 점검일을 확인하세요.'; end if;
   if jpeg_='' then delete from hstory.equipment_images where idx=image_idx;
   elsif jpeg_ is not null then
    if jpeg_ !~ '^/9j/' or length(jpeg_) not between 200 and 600000 or right(encode(decode(jpeg_,'base64'),'hex'),4)<>'ffd9' then raise exception '장비 사진을 확인하세요.'; end if;
    insert into hstory.equipment_images values(image_idx,jpeg_) on conflict(idx) do update set jpeg=excluded.jpeg;
   end if;
   item_data:=jsonb_build_object('damaged',damaged,'repair',repair,'inspected',inspected,'photo',exists(select from hstory.equipment_images where idx=image_idx),'name',title,'spec',spec,'qty',amount,'room',loc,'kind',kind);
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
  if payload->'gear' is distinct from to_jsonb(cfg.gear) then raise exception '장비 목록을 새로고침하세요.';end if;
  if jsonb_array_length(payload->'tasks')<6 or jsonb_array_length(payload->'gear')<5 then raise exception '필수 항목이 누락되었습니다.';end if;
  update hstory.settings set gear=array(select jsonb_array_elements_text(payload->'gear')),allowed=hstory.ints(payload->'allowed'),
   tasks=array(select jsonb_array_elements_text(payload->'tasks')),guides=payload->'guides';
  return '{}';
 end if;
 if op='records' and u.manager then
  return coalesce((select jsonb_agg(to_jsonb(rec) order by rec.id desc) from (
   select z1.id,z1.team,z1.r,z1.g,z1.s,z1.begins,z1.ends,z1.m,z1.p,
    coalesce((select jsonb_agg(jsonb_build_object('id',ev.id,'action',ev.action,
      'actor',ev.actor,'login',ev.login,'logged',ev.logged,'detail',ev.detail,
      'keys',array(select jsonb_object_keys(ev.photos) order by 1)) order by ev.id)
     from hstory.events ev where ev.booking=z1.id),'[]'::jsonb) as events
   from hstory.bookings z1
   where not z1.blocked and z1.id<coalesce((payload->>'before')::bigint,9223372036854775807)
    and case payload->>'filter' when 'done' then z1.s=3 when 'live' then z1.s=2
     when 'unused' then z1.s in (0,1) and z1.ends<=localtime_kr when 'closed' then z1.s in (4,5) else true end
   order by z1.id desc limit 31
  ) rec),'[]'::jsonb);
 end if;
 if op='logs' and u.manager then
  return coalesce((select jsonb_agg(to_jsonb(e)-'photos'||jsonb_build_object('keys',array(select jsonb_object_keys(e.photos))) order by id desc)
   from (select * from hstory.events order by id desc limit 200)e),'[]');
 end if;
 if op='photo' and u.manager then
  return (select hstory.events.photos->(payload->>'key') from hstory.events where id=(payload->>'id')::bigint);
 end if;
 people:=array(select trim(value) from jsonb_array_elements_text(payload->'p') where trim(value)<>'');
 if cardinality(people)>100 or length(people::text)>2000 then raise exception '참여자 명단을 확인하세요.';end if;
 if op in ('reject','cancel','force','report','resolve','block','note') and (reason !~ '[^[:space:]]' or length(reason)>600) then raise exception '사유나 내용을 600자 이내로 작성하세요.'; end if;
 if op='book' or special then
  if special and not u.manager then raise exception '관리자 전용입니다.';end if;
  if op='direct' and (coalesce(guest_team,'') !~ '[^[:space:]]' or length(guest_team)>40) then raise exception '소속을 확인하세요.';end if;
  if op='block' then people:=array[]::text[]; payload:=jsonb_build_object('r',payload->'r','begins',payload->'begins','ends',payload->'ends','m',reason);end if;
  rs:=hstory.ints(payload->'r');gs:=hstory.ints(payload->'g');
  if coalesce(cardinality(rs),0)=0 then raise exception '예약할 연습실을 선택하세요.';end if;
  if op<>'block' and cardinality(rs)>0 and (cardinality(people)<>1 or length(people[1])>60 or people[1] !~ '[^[:space:]]' or people[1] ~ '[,，、;；]') then
   raise exception '실제 이용자 중 한 명의 이름만 입력하세요.';
  end if;
  a:=(payload->>'begins')::timestamp;z:=(payload->>'ends')::timestamp;
  if a is null or z is null or a<localtime_kr or a>=today+15+time '02:00' or z>today+60+time '02:00' or z<=a
    or extract(epoch from a)::numeric%1800<>0 or extract(epoch from z)::numeric%1800<>0
    or a::time>='02:00' and a::time<'09:00' or z::time>'02:00' and z::time<='09:00'
    or (cardinality(rs)>0 and ((op<>'block' and z-a>interval '4 hours') or z>(a-interval '2 hours')::date+1+time '02:00'))
    then raise exception '운영 시간(09:00~익일 02:00)과 예약 기간을 확인하세요. 연습실은 최대 4시간입니다.';end if;
  if array_position(rs,null) is not null or array_position(gs,null) is not null or not rs<@array[0,1] or not gs<@array(select generate_series(0,cardinality(cfg.gear)-1))
   or (cardinality(rs)=0 and (cardinality(gs)=0 or not gs<@cfg.allowed))
   or (cardinality(rs)>0 and cardinality(gs)>0 and not 1=any(rs))
   then raise exception '선택한 공간과 악기를 확인하세요.';end if;
  if coalesce(trim(payload->>'m'),'')='' or length(payload->>'m')>600 or
    (cardinality(rs)=0 and (coalesce(trim(payload->>'place'),'')='' or coalesce(trim(payload->>'taker'),'')='')) then raise exception '신청 내용을 확인하세요.';end if;
  if exists(select from jsonb_array_elements(cfg.inventory) j where (j->>'gear')::int=any(gs) and (j->>'damaged')::int>=(j->>'qty')::int) then raise exception '사용 불가 악기가 있습니다.'; end if;
  if not special and (select count(*) from hstory.bookings where owner_id=u.login and not blocked and (s=2 or (s<2 and ends>localtime_kr)))>=3 then raise exception '진행 중인 예약은 3건까지 가능합니다.';end if;
  if exists(select from hstory.bookings where s<3 and begins<z and ends>a and (r&&rs or g&&gs)) then raise exception '해당 시간은 이미 신청되었습니다.';end if;
  insert into hstory.bookings(owner_id,team,r,g,begins,ends,m,p,s,blocked) values(u.login,case op when 'direct' then guest_team when 'block' then '예약 차단' else u.team end,rs,gs,a,z,concat_ws(' · ',payload->>'m',payload->>'place',payload->>'taker'),people,special::int,op='block') returning * into b;
 else
  select * into b from hstory.bookings where id=(payload->>'id')::bigint for update;
  if not found or (guest and cardinality(b.r)=0) or (not guest and not u.manager and b.owner_id<>u.login) then raise exception '예약 권한을 확인하세요.';end if;
  if b.blocked and (op<>'cancel' or not u.manager) then raise exception '예약 차단 상태입니다.';end if;
  if op in ('enter','exit') and not guest and not u.manager then raise exception '현장 QR을 이용하세요.';end if;
  if op in ('approve','reject','cancel') and b.ends<=localtime_kr then raise exception '이미 종료된 예약입니다.';end if;
  if op='force' and u.manager and b.s=2 then b.s:=3;
  elsif op='review' and u.manager and b.s=3 and not exists(select from hstory.events where booking=b.id and action='review') then null;
  elsif op='note' and u.manager then null;
  elsif op='resolve' and u.manager and exists(select from hstory.events where booking=b.id and id=issue_id and (action='report' or (action='enter' and jsonb_array_length(detail->'checks')>0))) and not exists(select from hstory.events where booking=b.id and action='resolve' and (detail->>'issue')::bigint=issue_id) then null;
  elsif op='report' and b.s=2 then
   if jsonb_typeof(photos)<>'object' or (photos-'issue')<>'{}' or (photos ? 'issue' and (coalesce(photos->>'issue','') !~ '^/9j/' or length(photos->>'issue') not between 200 and 600000 or right(encode(decode(photos->>'issue','base64'),'hex'),4)<>'ffd9')) then raise exception '사진을 확인하세요.'; end if;
  elsif op in ('approve','reject') and u.manager and b.s=0 then b.s:=case when op='approve' then 1 else 4 end;
  elsif op='cancel' and b.s<2 then b.s:=5;
  elsif op in ('enter','exit','people') then
   if coalesce(actor,'')='' or length(actor)>60 then raise exception '처리자 이름을 확인하세요.';end if;
   if op='people' and b.s=2 and cardinality(b.r)>0 then b.p:=people;
   elsif (op='enter' and b.s=1 and localtime_kr>=b.begins-interval '10 minutes' and localtime_kr<b.ends) or (op='exit' and b.s=2) then
    if jsonb_typeof(checks) is distinct from 'array' or jsonb_typeof(photos) is distinct from 'object' then raise exception '점검 정보를 확인하세요.';end if;
    if op='exit' and payload->>'pass' is not null then
     select * into next_b from hstory.bookings where id=(payload->>'pass')::bigint and not blocked and s in (1,2) and ends>localtime_kr and begins=b.ends and r&&b.r;
     if not found then raise exception '다음 예약을 다시 확인하세요.';end if;
    end if;
    if cardinality(b.r)>0 and op='enter' and payload->'hallChecked' is distinct from 'true'::jsonb then
     raise exception '메인홀을 함께 점검해 주세요. 항목이 보이지 않으면 새로고침하세요.';
    end if;
    foreach room in array (case when cardinality(b.r)=0 then array[-1] else array_append(array_remove(b.r,2),2) end) loop
     for k in 0..(case when room=-1 then 0 when op='enter' then 3 else cardinality(cfg.tasks)-1 end) loop
      if op='exit' and ((room=2 and (k=1 or cfg.tasks[k+1] like '%에어컨%')) or (room in (0,1) and k in (4,5) and cfg.tasks[k+1] like '%화장실%')) then continue;end if;
      item:=room||'_'||k;
      waived:=room<>2 and coalesce(room=any(next_b.r),false) and k in (1,2);
      if waived then continue;end if;
      valid_keys:=array_append(valid_keys,item);
      if op='exit' and not coalesce(checks ? item,false) then raise exception '필수 점검 항목을 확인하세요.';end if;
      if (op='exit' and k=0) or (op='enter' and checks ? item) then
       required_keys:=array_append(required_keys,item);
       if coalesce(photos->>item,'') !~ '^/9j/' or length(photos->>item) not between 200 and 600000 or right(encode(decode(photos->>item,'base64'),'hex'),4)<>'ffd9' then raise exception '사진 확인 실패. 재시도 후 관리자에게 연락하세요.';end if;
      end if;
     end loop;
    end loop;
    if jsonb_array_length(checks)>cardinality(valid_keys) or exists(
     select from jsonb_array_elements(checks) c where jsonb_typeof(c)<>'string' or not ((c#>>'{}')=any(valid_keys))
    ) then raise exception '선택 항목을 확인하세요.';end if;
    if exists(select from jsonb_object_keys(photos) key where not key=any(required_keys)) then raise exception '첨부 항목 오류';end if;
    b.s:=b.s+1;
   else raise exception '예약 상태 또는 입·퇴실 가능 시간을 확인하세요.';end if;
  else raise exception '처리 권한이나 예약 상태를 확인하세요.';end if;
  update hstory.bookings set s=b.s,p=b.p where id=b.id;
 end if;
 insert into hstory.events(booking,login,action,actor,detail,photos)
 values(b.id,u.login,op,actor,jsonb_build_object('version',12,'reason',reason,'issue',issue_id,'checks',case when op in ('enter','exit') then checks end,'hallChecked',(op='enter' and cardinality(b.r)>0),'labels',case when op='exit' then cfg.tasks end,'handover',next_b.team,'people',b.p,'guest',guest,'affiliation',case when guest then guest_team end),case when op in ('enter','exit','report') then photos else '{}' end);
 return jsonb_build_object('id',b.id);
end $$;
revoke all on function public.hs_api(text,jsonb,text) from public;
grant execute on function public.hs_api(text,jsonb,text) to anon;
notify pgrst,'reload schema';
