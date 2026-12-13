do $patch$
declare source text;
begin
 perform pg_advisory_xact_lock(5300913);
 select pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure) into source;
 if position($q$op='exit' and k<2$q$ in source)=0 or position($q$payload->'tasks')<4$q$ in source)=0 then raise exception 'Unexpected function version';end if;
 update hstory.settings set tasks=array['정리 사진(퇴실 직전 촬영)','에어컨 종료','조명 종료','쓰레기 정리','화장실 조명 끄기','화장실 문 잠금 확인'] where id=1 and tasks=array['공간 전체 정리','에어컨 종료','조명 종료','쓰레기 정리'];
 if not found then raise exception 'Review existing checklist before migration';end if;
 execute replace(replace(source,$q$op='exit' and k<2$q$,$q$op='exit' and k=0$q$),$q$payload->'tasks')<4$q$,$q$payload->'tasks')<6$q$);
end $patch$;
