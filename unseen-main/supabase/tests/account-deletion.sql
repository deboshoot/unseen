-- Executed only inside a transaction that is always rolled back.
insert into auth.users(id,email,raw_user_meta_data) values
 ('c1000000-0000-4000-8000-000000000001','account-deletion-fixture@example.invalid','{}'),
 ('c1000000-0000-4000-8000-000000000002','account-survivor-fixture@example.invalid','{}');
insert into public.media_assets(id,owner_id,bucket,object_key,kind,mime_type,bytes,etag,is_public)
select ('c2000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  case when n=7 then 'c1000000-0000-4000-8000-000000000002'::uuid else 'c1000000-0000-4000-8000-000000000001'::uuid end,
  'account-fixture-no-files','assets/c3000000-0000-4000-8000-'||lpad(n::text,12,'0')||'/image.webp',
  case when n in (4,6) then 'audio' when n in (3,5) then 'cover' else 'image' end,
  case when n in (4,6) then 'audio/wav' else 'image/webp' end,100,'fixture',n in (1,3,4,7)
from generate_series(1,7) n;
insert into public.opere(id,owner_id,media_asset_id,titolo,autore,immagine_url,status) values
 ('c4000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','Account accepted photo','Fixture author','https://example.invalid/image.webp','accepted'),
 ('c4000000-0000-4000-8000-000000000002','c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000002','Account pending photo','Fixture author','https://example.invalid/image.webp','pending'),
 ('c4000000-0000-4000-8000-000000000007','c1000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000007','Other account photo','Another author','https://example.invalid/image.webp','accepted');
insert into public.music_tracks(id,user_id,title,artist,cover_url,audio_url,cover_asset_id,audio_asset_id,status) values
 ('c5000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','Account accepted track','Fixture artist','https://example.invalid/cover.webp','https://example.invalid/audio.wav','c2000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000004','accepted'),
 ('c5000000-0000-4000-8000-000000000002','c1000000-0000-4000-8000-000000000001','Account rejected track','Fixture artist','https://example.invalid/cover.webp','https://example.invalid/audio.wav','c2000000-0000-4000-8000-000000000005','c2000000-0000-4000-8000-000000000006','rejected');
insert into public.r2_uploads(id,user_id,kind,metadata,files,total_bytes) values
 ('c6000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','photo','{"titolo":"PRIVATE_SUBMISSION"}',
 '[{"id":"c2000000-0000-4000-8000-000000000008","key":"assets/c6000000-0000-4000-8000-000000000001/image.webp","uploadKey":"incoming/c6000000-0000-4000-8000-000000000001/image.webp"}]',100);
insert into public.championships(id,kind,name,start_at,end_at,status) values
 ('c7000000-0000-4000-8000-000000000001','photo','Account deletion history','2000-01-01T00:00:00Z','2000-01-31T00:00:00Z','completed');
insert into public.championship_entries(id,championship_id,seed,artwork_id,title,artist,image_url) values
 ('c8000000-0000-4000-8000-000000000001','c7000000-0000-4000-8000-000000000001',1,'c4000000-0000-4000-8000-000000000001','Account accepted photo','Fixture author','https://example.invalid/image.webp'),
 ('c8000000-0000-4000-8000-000000000002','c7000000-0000-4000-8000-000000000001',2,'c4000000-0000-4000-8000-000000000007','Other account photo','Another author','https://example.invalid/image.webp');
insert into public.championship_matches(id,championship_id,number,round,position,entry_1_id,entry_2_id,votes_1,start_at,end_at) values
 ('c9000000-0000-4000-8000-000000000001','c7000000-0000-4000-8000-000000000001',1,1,1,'c8000000-0000-4000-8000-000000000001','c8000000-0000-4000-8000-000000000002',1,'2000-01-01T00:00:00Z','2000-01-03T00:00:00Z');
insert into public.championship_votes(id,match_id,user_id,vote_slot) values
 ('ca000000-0000-4000-8000-000000000001','c9000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001',1);

select set_config('request.jwt.claims','{"role":"authenticated","sub":"c1000000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
do $$ begin
  begin delete from auth.users where id='c1000000-0000-4000-8000-000000000002';
    raise exception 'Client can delete another account';
  exception when insufficient_privilege then null; end;
  begin perform unseen_private.cleanup_deleted_account();
    raise exception 'Client can call private cleanup';
  exception when insufficient_privilege then null; end;
end; $$;


reset role;
delete from auth.users where id='c1000000-0000-4000-8000-000000000001';
do $$ begin
  if exists(select 1 from auth.users where id='c1000000-0000-4000-8000-000000000001') or exists(select 1 from public.profiles where id='c1000000-0000-4000-8000-000000000001') then raise exception 'Account or profile retained'; end if;
  if not exists(select 1 from auth.users where id='c1000000-0000-4000-8000-000000000002') then raise exception 'Other account deleted'; end if;
  if exists(select 1 from public.opere where id='c4000000-0000-4000-8000-000000000002') or exists(select 1 from public.music_tracks where id='c5000000-0000-4000-8000-000000000002') then raise exception 'Unapproved submissions retained'; end if;
  if not exists(select 1 from public.opere where id='c4000000-0000-4000-8000-000000000001' and owner_id is null) or not exists(select 1 from public.music_tracks where id='c5000000-0000-4000-8000-000000000001' and user_id is null) then raise exception 'Approved works lost or still linked'; end if;
  if (select count(*) from public.media_assets where id in ('c2000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000004') and owner_id is null)<>3 then raise exception 'Approved media lost or linked'; end if;
  if (select count(*) from public.r2_delete_jobs where record_id in ('c4000000-0000-4000-8000-000000000002','c5000000-0000-4000-8000-000000000002'))<>3 then raise exception 'Private media cleanup not queued'; end if;
  if not exists(select 1 from public.r2_uploads where id='c6000000-0000-4000-8000-000000000001' and user_id is null and metadata='{}'::jsonb and jsonb_array_length(files)=1) then raise exception 'Temporary upload cleanup evidence lost or personal metadata retained'; end if;
  if not exists(select 1 from public.championship_votes where id='ca000000-0000-4000-8000-000000000001' and user_id is null) or (select votes_1 from public.championship_matches where id='c9000000-0000-4000-8000-000000000001')<>1 then raise exception 'Vote history or tally changed'; end if;
  if (select count(*) from public.championship_entries where championship_id='c7000000-0000-4000-8000-000000000001')<>2 then raise exception 'Bracket history lost'; end if;
  if exists(select 1 from pg_constraint where conrelid in ('public.votes'::regclass,'public.music_votes'::regclass,'public.final_arena_votes'::regclass) and confrelid='auth.users'::regclass and confdeltype<>'n') then raise exception 'Historical votes not preserved'; end if;
end; $$;

-- Approved music without an account still enforces one work per artist.
insert into public.music_tracks(id,user_id,title,artist,cover_url,audio_url,cover_asset_id,audio_asset_id,status)
select ('cb000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,null,'Anonymous fixture '||n,
  case when n=1 then 'Fixture artist' else 'Another fixture artist '||n end,
  'https://example.invalid/cover.webp','https://example.invalid/audio.wav',
  'c2000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000004','accepted'
from generate_series(1,15) n;
select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',
  (select id from auth.users where lower(email)='deboshoot@gmail.com'))::text,true);
set local role authenticated;
do $$ begin
  begin perform public.create_championship('music','Deleted artist identity fixture',
    (select array_agg(id order by id) from public.music_tracks where id='c5000000-0000-4000-8000-000000000001' or title like 'Anonymous fixture %'),
    '2199-01-01T00:00:00Z');
    raise exception 'Two works from the same deleted artist accepted';
  exception when raise_exception then if sqlerrm<>'Select 16 different participants' then raise; end if; end;
end; $$;
reset role;
