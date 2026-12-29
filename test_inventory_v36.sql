-- All fixtures are rolled back by the local exception block.
do $test$
declare
 suffix text:=substr(md5(random()::text),1,10);m text:='m'||suffix;r text:='r'||suffix;
 mt text:=gen_random_uuid()::text;rt text:=gen_random_uuid()::text;
 i int;v int;g_id int;p jsonb;z jsonb;j jsonb;
begin
 begin
 insert into hstory.members(login,pw,team,manager) values(m,'!','본부',true),(r,'!','본부',false);
 insert into hstory.sessions select encode(extensions.digest(token,'sha256'),'hex'),usr,now()+interval '5 minutes' from (values(mt,m),(rt,r)) f(token,usr);
 select jsonb_array_length(inventory),inventory_rev,cardinality(gear) into i,v,g_id from hstory.settings;
 perform public.hs_api('inventory',jsonb_build_object('rev',v,'index',-1,'kind','악기','name','이동 검증','room',1,'qty',5,'damaged',1),mt);
 p:=jsonb_build_object('index',i,'rev',v+1,'qty',2,'target','지하창고','note','검증');
 begin perform public.hs_api('stock_move',p,rt);raise exception 'permissions';exception when others then if sqlerrm not like '%관리자%' then raise;end if;end;
 insert into hstory.bookings(owner_id,team,r,g,begins,ends,m,p) values(r,'본부',array[1],array[g_id],now(),now()+interval '2 days','test',array['test']);
 begin perform public.hs_api('stock_archive',p,mt);raise exception 'booking';exception when others then if sqlerrm not like '%연습실 예약%' then raise;end if;end;
 update hstory.bookings set s=4 where owner_id='r'||suffix;
 perform public.hs_api('stock_move',p,mt);
 z:=public.hs_api('list','{}',mt)->'inventory';
 if z->i->>'qty' is distinct from '3' or z->(i+1)->>'qty' is distinct from '2' or z->(i+1)->>'gear' is not null or z->i->>'damaged' is distinct from '1' then raise exception 'split';end if;
 p:=p||jsonb_build_object('rev',v+2,'qty',3,'target','3층사물함');
 perform public.hs_api('stock_move',p,mt);
 p:=p||jsonb_build_object('rev',v+3);
 perform public.hs_api('stock_archive',p,mt);
 if public.hs_api('list','{}',rt)->'inventory'->i->>'archived' is distinct from 'true' then raise exception 'archive';end if;
 z:=jsonb_build_object('idx',i,'qty',1,'note','검증','rev',v+4,'due',(now() at time zone 'Asia/Seoul')::date+1);
 begin perform public.hs_api('loan_request',z,rt);raise exception 'archived';exception when others then if sqlerrm not like '%장비를 확인%' then raise;end if;end;
 perform public.hs_api('stock_restore',p||jsonb_build_object('rev',v+4),mt);
 j:=public.hs_api('loan_request',z||jsonb_build_object('rev',v+5),rt);
 begin perform public.hs_api('stock_archive',p||jsonb_build_object('rev',v+5),mt);raise exception 'pending';exception when others then if sqlerrm not like '%미반납%' then raise;end if;end;
 if (select count(*) from hstory.inventory_events where actor=m)<>4 then raise exception 'events';end if;
 raise exception using errcode='ZX036',message='rollback fixtures';
 exception when sqlstate 'ZX036' then null;end;
end $test$;
