-- Run ONLY inside a transaction that the caller always rolls back.
-- Isolate the public default selector; the real statuses are restored by rollback.
update public.championships set status='cancelled' where status in ('scheduled','running');
create temporary table planning_test_state(key text primary key, val uuid);
grant all on planning_test_state to authenticated,anon;
insert into public.opere(id,titolo,autore,immagine_url,status)
select ('b1000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  'Planning fixture '||n,'Planning author '||n,'https://example.invalid/planning.webp','accepted'
from generate_series(1,16) n;
select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',
  (select id from auth.users where lower(email)='deboshoot@gmail.com'))::text,true);
set local role authenticated;
insert into planning_test_state values ('current',public.create_championship('photo','Planning current',
  (select array_agg(id order by autore) from public.opere where titolo like 'Planning fixture %'),null));
insert into planning_test_state values ('next',public.create_championship('photo','Planning next',
  (select array_agg(id order by autore) from public.opere where titolo like 'Planning fixture %'),
  (select end_at from public.championships where id=(select val from planning_test_state where key='current'))));
insert into planning_test_state values ('later',public.create_championship('photo','Planning later',
  (select array_agg(id order by autore) from public.opere where titolo like 'Planning fixture %'),
  (select end_at+interval '24 hours' from public.championships where id=(select val from planning_test_state where key='next'))));

do $$ declare cid uuid; result jsonb; begin
  if public.get_championship('photo')->'championship'->>'id' <> (select val::text from planning_test_state where key='current') then raise exception 'Future championship replaced the current one'; end if;
  cid:=(select val from planning_test_state where key='next');
  result:=public.get_championship('photo',cid);
  if result->'championship'->>'status'<>'scheduled' or jsonb_array_length(result->'entries')<>16 or jsonb_array_length(result->'matches')<>15 then raise exception 'Future bracket missing'; end if;
  if exists(select 1 from public.championship_matches m join public.championships c on c.id=m.championship_id
    where c.id=cid and (m.start_at<>c.start_at+(m.number-1)*interval '48 hours' or m.end_at-m.start_at<>interval '48 hours')) then raise exception 'Future schedule invalid'; end if;
  begin
    perform public.create_championship('photo','Planning overlap',
      (select array_agg(id order by autore) from public.opere where titolo like 'Planning fixture %'),
      (select start_at+interval '1 hour' from public.championships where id=cid));
    raise exception 'Overlapping championship accepted';
  exception when exclusion_violation then null; end;
  perform public.cancel_championship((select val from planning_test_state where key='current'));
  if public.get_championship('photo')->'championship'->>'id' <> cid::text then raise exception 'Nearest future championship was not selected'; end if;
  if (public.get_admin_overview()->>'open_championships')::integer<>0 or (public.get_admin_overview()->>'scheduled_championships')::integer<>2 then raise exception 'Scheduled championships counted as running'; end if;
end; $$;
reset role;

-- Constraints protect updates too, without extensions or RPC-only locking.
do $$ declare cid uuid:=(select val from planning_test_state where key='next'); begin
  begin
    update public.championships set start_at=(select start_at from public.championships where id=cid),
      end_at=(select end_at from public.championships where id=cid)
      where id=(select val from planning_test_state where key='later');
    raise exception 'Direct overlapping update accepted';
  exception when exclusion_violation then null; end;
  insert into public.championships(kind,name,start_at,end_at)
    select 'music','Planning music',start_at,end_at from public.championships where id=cid;
end; $$;

select set_config('request.jwt.claims','{"role":"anon"}',true);
set local role anon;
do $$ begin
  if public.get_championship('photo')->'championship'->>'id' <> (select val::text from planning_test_state where key='next') then raise exception 'Public default selected a later championship'; end if;
  begin perform public.create_championship('photo','Unauthorized',array[]::uuid[],null);
    raise exception 'Anonymous scheduling accepted';
  exception when insufficient_privilege then null; end;
end; $$;
reset role;

-- Advance the queued bracket using the existing scheduler engine.
do $$ declare cid uuid:=(select val from planning_test_state where key='next'); ts timestamptz; begin
  select start_at into ts from public.championships where id=cid;
  perform unseen_private.advance_championship(cid,ts);
  if (select status from public.championships where id=cid)<>'running' then raise exception 'Automatic launch failed'; end if;
  perform unseen_private.advance_championship(cid,ts+interval '720 hours');
  perform unseen_private.advance_championship(cid,ts+interval '720 hours');
  if (select count(*) from public.championship_matches where championship_id=cid and resolved_at is not null)<>15 then raise exception 'Automatic rounds failed'; end if;
  if (select count(*) from public.championship_gallery where championship_id=cid)<>1 then raise exception 'Automatic gallery publication failed'; end if;
end; $$;
