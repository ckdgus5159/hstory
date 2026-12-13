create index if not exists hs_events_booking_idx on hstory.events(booking,id);
do $patch$
declare source text;
begin
 select pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure) into source;
 if position($q$op='records'$q$ in source)>0 then raise exception 'Already installed';end if;
 if position($q$ if op='logs' and u.manager then$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$ if op='logs' and u.manager then$q$,$q$ if op='records' and u.manager then
  return coalesce((select jsonb_agg(to_jsonb(rec) order by rec.id desc) from (
   select z1.id,z1.team,z1.r,z1.g,z1.s,z1.begins,z1.ends,z1.m,z1.p,
    coalesce((select jsonb_agg(jsonb_build_object('id',ev.id,'action',ev.action,
      'actor',ev.actor,'login',ev.login,'logged',ev.logged,'detail',ev.detail,
      'keys',array(select jsonb_object_keys(ev.photos) order by 1)) order by ev.id)
     from hstory.events ev where ev.booking=z1.id),'[]'::jsonb) as events
   from hstory.bookings z1
   where z1.id<coalesce((payload->>'before')::bigint,9223372036854775807)
    and case payload->>'filter' when 'done' then z1.s=3 when 'live' then z1.s=2
     when 'unused' then z1.s in (0,1) when 'closed' then z1.s in (4,5) else true end
   order by z1.id desc limit 31
  ) rec),'[]'::jsonb);
 end if;
 if op='logs' and u.manager then$q$);
 if position($q$  rs:=hstory.ints(payload->'r');gs:=hstory.ints(payload->'g');$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$  rs:=hstory.ints(payload->'r');gs:=hstory.ints(payload->'g');$q$,$q$  rs:=hstory.ints(payload->'r');gs:=hstory.ints(payload->'g');
  if cardinality(rs)>0 and (cardinality(people)<>1 or length(people[1])>60 or people[1] !~ '[^[:space:]]' or people[1] ~ '[,，、;；]') then
   raise exception '실제 이용자 중 한 명의 이름만 입력하세요.';
  end if;$q$);
 if position($q$'handover',next_b.team$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$'handover',next_b.team$q$,$q$'labels',case when op='exit' then cfg.tasks end,'handover',next_b.team$q$);
 execute source;
end $patch$;
