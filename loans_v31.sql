-- A registered return remains checked out until explicitly verified by a manager.
alter table hstory.loans add column awaiting int not null default 0 check(awaiting between 0 and qty-back),
 add column return_token uuid;
alter function hstory.loan_action(text,jsonb,hstory.members,hstory.settings) rename to loan_batch;
create function hstory.loan_action(op text,p jsonb,u hstory.members,c hstory.settings)
returns jsonb language plpgsql set search_path='' as $$
declare
 req bigint; owner_login text; token uuid; l hstory.loans; part jsonb; n int;
 items jsonb:=p->'items'; note text:=btrim(coalesce(p->>'note',''));
begin
 if u.login is null then raise exception '로그인이 필요합니다.';end if;
 if op not in ('loan_receive','loan_return','loan_confirm','loan_decline') then
  return hstory.loan_batch(op,p,u,c);
 end if;
 select request_id,owner_id into req,owner_login from hstory.loans where id=(p->>'id')::bigint and (u.manager or owner_id=u.login) for update;
 if req is null or length(note)>400 then raise exception '대여 건과 입력 내용을 확인하세요.';end if;
 select return_token into token from hstory.loans where request_id=req and awaiting>0 limit 1;
 if op in ('loan_receive','loan_return') then
  if token is not null then raise exception '이미 반납 확인 대기 중입니다.';end if;
  if op='loan_return' then items:=jsonb_build_array(p);end if;
  if items is null or jsonb_typeof(items)<>'array' or jsonb_array_length(items)<1 or
     (select count(distinct (e->>'id')::bigint) from jsonb_array_elements(items) e)<>jsonb_array_length(items)
     then raise exception '반납할 품목을 확인하세요.';end if;
  token:=gen_random_uuid();
  for part in select value from jsonb_array_elements(items) loop
   select * into l from hstory.loans where request_id=req and id=(part->>'id')::bigint and state='out' for update;
   n:=(part->>'qty')::int;
   if l.id is null or n is null or n<1 or n>l.qty-l.back or (part->>'previous')::int is distinct from l.back then raise exception '반납 수량이나 처리 상태가 변경되었습니다.';end if;
   update hstory.loans set awaiting=n,return_token=token,history=history||jsonb_build_array(jsonb_build_object('op','loan_receive','at',clock_timestamp(),'login',u.login,'qty',n,'note',note)) where id=l.id;
  end loop;
 else
  if not u.manager then raise exception '관리자만 반납을 확인할 수 있습니다.';end if;
  -- Even a manager returning their own loan must explicitly confirm the current submission.
  if token is null or token::text is distinct from p->>'token' then raise exception '반납 내역이 변경되었습니다. 새로고침하세요.';end if;
  if op='loan_decline' and note!~'[^[:space:]]' then raise exception '반려 사유를 입력하세요.';end if;
  for l in select * from hstory.loans where request_id=req and awaiting>0 and return_token=token for update loop
   n:=l.back+case when op='loan_confirm' then l.awaiting else 0 end;
   update hstory.loans set back=n,state=case when n=qty then 'done' else 'out' end,awaiting=0,return_token=null,
    history=history||jsonb_build_array(jsonb_build_object('op',op,'at',clock_timestamp(),'login',u.login,'qty',l.awaiting,'note',note)) where id=l.id;
  end loop;
 end if;
 return jsonb_build_object('id',req);
end $$;
revoke all on function hstory.loan_action(text,jsonb,hstory.members,hstory.settings) from public,anon,authenticated;
do $$begin execute pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure);end$$;
