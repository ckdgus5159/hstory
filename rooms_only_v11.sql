do $patch$
declare source text;
begin
 perform pg_advisory_xact_lock(5300913);
 select pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure) into source;
 if position($q$  if cardinality(rs)>0 and (cardinality(people)<>1$q$ in source)=0 then raise exception 'Unexpected version';end if;
 execute replace(source,$q$  if cardinality(rs)>0 and (cardinality(people)<>1$q$,$q$  if coalesce(cardinality(rs),0)=0 then raise exception '예약할 연습실을 선택하세요.';end if;
  if cardinality(rs)>0 and (cardinality(people)<>1$q$);
end $patch$;
