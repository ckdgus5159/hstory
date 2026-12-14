do $migration$
declare f text; current_hash text;
begin
 select pg_get_functiondef(oid),md5(prosrc) into f,current_hash from pg_proc where oid='public.hs_api(text,jsonb,text)'::regprocedure;
 if current_hash is distinct from 'c75e03f0124187dcb0f4b811c4a63194' or strpos(f,$from$case when team in ('하음성','조선대','전남대','본부','북구','광산') then team else '기타' end$from$)=0 then raise exception 'API changed';end if;
 execute replace(f,$from$case when team in ('하음성','조선대','전남대','본부','북구','광산') then team else '기타' end$from$,'team');
end $migration$;
notify pgrst,'reload schema';
