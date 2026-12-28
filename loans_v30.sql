-- Existing single-item loans retain their IDs. A request uses its first line as its key.
alter table hstory.loans add column request_id bigint references hstory.loans(id);
update hstory.loans set request_id=id;
create unique index loan_request_item on hstory.loans(request_id,idx);

-- Private v29 line validator still enforces role, stock, return revision and room conflicts.
alter function hstory.loan_action(text,jsonb,hstory.members,hstory.settings) rename to loan_line;
create function hstory.loan_action(op text,p jsonb,u hstory.members,c hstory.settings)
returns jsonb language plpgsql set search_path='' as $$
declare
 part jsonb; result jsonb; req bigint; row_id bigint; entry hstory.loans; items jsonb:=p->'items';
begin
 if u.login is null then raise exception '로그인이 필요합니다.';end if;
 if op in ('loan_list','loan_check','loan_return') then return hstory.loan_line(op,p,u,c);end if;
 if op='loan_request' then
  if items is null then items:=jsonb_build_array(p);end if;
  if jsonb_typeof(items)<>'array' or jsonb_array_length(items) not between 1 and jsonb_array_length(c.inventory)
    or (select count(distinct (e->>'idx')::int) from jsonb_array_elements(items) e)<>jsonb_array_length(items)
    then raise exception '장비를 중복 없이 선택하세요.';end if;
  for part in select value from jsonb_array_elements(items) loop
   begin
    result:=hstory.loan_line(op,jsonb_build_object('idx',part->'idx','qty',part->'qty','note',p->'note','due',p->'due','rev',p->'rev'),u,c);
    row_id:=(result->>'id')::bigint;
    req:=coalesce(req,row_id);
    update hstory.loans set request_id=req where id=row_id;
    if u.manager then perform hstory.loan_line('loan_approve',result,u,c);end if;
   exception when raise_exception then raise exception '% · %',coalesce(c.inventory->((part->>'idx')::int)->>'name','장비'),sqlerrm;
   end;
  end loop;
 elsif op in ('loan_approve','loan_reject','loan_cancel','loan_receive') then
  select request_id into req from hstory.loans where id=(p->>'id')::bigint and (u.manager or owner_id=u.login);
  if req is null then raise exception '대여 건을 확인하세요.';end if;
  if op='loan_receive' then
   if not u.manager or items is null or jsonb_typeof(items)<>'array' or jsonb_array_length(items)<1 or
      (select count(distinct (e->>'id')::bigint) from jsonb_array_elements(items) e)<>jsonb_array_length(items)
      then raise exception '반납할 품목을 확인하세요.';end if;
   for part in select value from jsonb_array_elements(items) loop
    if not exists(select from hstory.loans where request_id=req and id=(part->>'id')::bigint) then raise exception '다른 대여 건의 장비입니다.';end if;
    perform hstory.loan_line('loan_return',jsonb_build_object('id',part->'id','qty',part->'qty','previous',part->'previous','note',p->'note'),u,c);
   end loop;
  else
   if not u.manager and op<>'loan_cancel' then raise exception '관리자 전용입니다.';end if;
   for entry in select * from hstory.loans where request_id=req order by id loop
    begin
     perform hstory.loan_line(op,jsonb_build_object('id',entry.id,'note',p->'note'),u,c);
    exception when raise_exception then raise exception '% · %',entry.title,sqlerrm;
    end;
   end loop;
  end if;
 else raise exception '처리 방식을 확인하세요.';end if;
 return jsonb_build_object('id',req);
end $$;
revoke all on function hstory.loan_action(text,jsonb,hstory.members,hstory.settings) from public,anon,authenticated;

-- Rooms 0..2 remain the rehearsal subrooms. Room 3 uses exactly two named stores.
do $patch$
declare src text:=pg_get_functiondef('public.hs_api(text,jsonb,text)'::regprocedure);
begin
 if position('if loc=3 and (length' in src)=0 then raise exception '기존 장소 검증을 확인하세요.';end if;
 src:=replace(src,'if loc=3 and (length',$s$
   if loc=3 and coalesce(payload->>'place','') not in ('지하창고','3층사물함') then raise exception '보관 장소를 선택하세요.';end if;
   if loc=3 and (length$s$);
 execute src;
end $patch$;
