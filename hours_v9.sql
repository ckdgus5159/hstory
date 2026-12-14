do $patch$
declare source text;
begin
 select pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure) into source;
 if position($q$a::time<'06:00'$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$a::time<'06:00'$q$,$q$a::time<'09:00'$q$);
 if position($q$z::time<='06:00'$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$z::time<='06:00'$q$,$q$z::time<='09:00'$q$);
 if position($q$운영 시간과 예약 기간을 확인하세요.$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$운영 시간과 예약 기간을 확인하세요.$q$,$q$운영 시간(09:00~익일 02:00)과 예약 기간을 확인하세요.$q$);
 if position($q$'team',case when u.login is not null then team end$q$ in source)=0 then raise exception 'Unexpected version';end if;
 source:=replace(source,$q$'team',case when u.login is not null then team end$q$,$q$'team',case when u.login is not null then team
     when cardinality(r)>0 and s in (0,1,2) then case when team in ('하음성','조선대','전남대','본부','북구','광산') then team else '기타' end end$q$);
 execute source;
end $patch$;
