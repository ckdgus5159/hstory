do $patch$
declare source text;
begin
 perform pg_advisory_xact_lock(5300913);
 select pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure) into source;
 if exists(select from hstory.bookings where s<3 and 2=any(r) and not r&&array[0,1]) then raise exception 'Review hall-only reservations';end if;
 update hstory.bookings set r=array_remove(r,2) where s<3 and 2=any(r) and r&&array[0,1];
 if position($q$not rs<@array[0,1,2]$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$not rs<@array[0,1,2]$q$,$q$not rs<@array[0,1]$q$);
 if position($q$    foreach room in array (case when cardinality(b.r)=0 then array[-1] else b.r end) loop$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$    foreach room in array (case when cardinality(b.r)=0 then array[-1] else b.r end) loop$q$,$q$    if cardinality(b.r)>0 and op='enter' and payload->'hallChecked' is distinct from 'true'::jsonb then
     raise exception '메인홀을 함께 점검해 주세요. 항목이 보이지 않으면 새로고침하세요.';
    end if;
    foreach room in array (case when cardinality(b.r)=0 then array[-1] else array_append(array_remove(b.r,2),2) end) loop$q$);
 if position($q$      item:=room||'_'||k;$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$      item:=room||'_'||k;$q$,$q$      if op='exit' and ((room=2 and (k=1 or cfg.tasks[k+1] like '%에어컨%')) or (room in (0,1) and k in (4,5) and cfg.tasks[k+1] like '%화장실%')) then continue;end if;
      item:=room||'_'||k;$q$);
 if position($q$waived:=coalesce(room=any(next_b.r),false)$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$waived:=coalesce(room=any(next_b.r),false)$q$,$q$waived:=room<>2 and coalesce(room=any(next_b.r),false)$q$);
 if position($q$'checks',checks,'labels'$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$'checks',checks,'labels'$q$,$q$'checks',checks,'hallChecked',(op='enter' and cardinality(b.r)>0),'labels'$q$);
 execute source;
end $patch$;
