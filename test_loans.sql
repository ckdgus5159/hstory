-- Disposable role and stock fixtures. Run as one transaction, never commit.
begin;
do $$
declare
 x text:=substr(md5(random()::text),1,10); m text:='m'||x; r text:='r'||x; t text:='t'||x;
 mt text:=gen_random_uuid()::text;rt text:=gen_random_uuid()::text;tt text:=gen_random_uuid()::text;
 i int; v int; d date:=(now() at time zone 'Asia/Seoul')::date;
 p jsonb; q jsonb; j jsonb; k jsonb; denied boolean;
begin
 insert into hstory.members(login,pw,team,manager) values(m,'!','본부',true),(r,'!','본부',false),(t,'!','본부',false);
 insert into hstory.sessions select encode(extensions.digest(token,'sha256'),'hex'),usr,now()+interval '5 minutes' from (values(mt,m),(rt,r),(tt,t)) f(token,usr);
 select jsonb_array_length(inventory),inventory_rev into i,v from hstory.settings;
 perform public.hs_api('inventory',jsonb_build_object('rev',v,'index',-1,'kind','장비','name','검증 마이크','room',3,'place','테스트 창고','qty',3),mt);
 if public.hs_api('list')->'inventory'->i->>'name' is not null then raise exception 'private';end if;
 p:=jsonb_build_object('idx',i,'qty',1,'note','점검','rev',v+1);
 perform public.hs_api('loan_check',p,mt);
 p:=p||jsonb_build_object('qty',2,'due',d,'rev',v+2);
 j:=public.hs_api('loan_request',p,rt);
 k:=public.hs_api('loan_request',p,tt);
 denied:=false;
 begin perform public.hs_api('loan_approve',j,rt);exception when others then denied:=true;end;
 if not denied then raise exception 'permissions';end if;
 perform public.hs_api('loan_approve',j,mt);
 if not exists(select from hstory.loans where idx=i and state='out') then raise exception 'approval';end if;
 if exists(select from jsonb_array_elements(public.hs_api('loan_list','{}',tt)->'rows') f where f->>'owner_id'=r) then raise exception 'privacy';end if;
 denied:=false;
 begin perform public.hs_api('loan_approve',k,mt);exception when others then denied:=true;end;
 if not denied then raise exception 'overbook';end if;
 perform public.hs_api('loan_reject',k||'{"note":"부족"}',mt);
 q:=j||'{"previous":0,"qty":1}';
 perform public.hs_api('loan_return',q,mt);
 if hstory.held(i,d,d)<>1 then raise exception 'partial';end if;
 denied:=false;
 begin perform public.hs_api('loan_return',q,mt);exception when others then denied:=true;end;
 if not denied then raise exception 'replay';end if;
 perform public.hs_api('loan_return',q||'{"previous":1}',mt);
 if not exists(select from hstory.loans where idx=i and state='done' and back=2 and jsonb_array_length(history)=4) then raise exception 'return';end if;
 perform public.hs_api('loan_cancel',public.hs_api('loan_request',p,rt)||'{"note":"일정 변경"}',rt);
end $$;
select 'passed' as loan_tests;
rollback;
