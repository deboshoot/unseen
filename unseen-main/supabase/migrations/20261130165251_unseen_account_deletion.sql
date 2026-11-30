-- Account deletion is performed only by the verified delete-account Edge Function.
-- Preserve approved works and the competition history while removing account links.
set local lock_timeout='5s';
set local statement_timeout='30s';
alter table public.music_tracks alter column user_id drop not null;
alter table public.music_tracks drop constraint music_tracks_user_id_fkey;
alter table public.music_tracks add constraint music_tracks_user_id_fkey foreign key(user_id) references auth.users(id) on delete set null;
alter table public.votes alter column user_id drop not null;
alter table public.votes drop constraint votes_user_id_fkey;
alter table public.votes add constraint votes_user_id_fkey foreign key(user_id) references auth.users(id) on delete set null;
alter table public.music_votes alter column user_id drop not null;
alter table public.music_votes drop constraint music_votes_user_id_fkey;
alter table public.music_votes add constraint music_votes_user_id_fkey foreign key(user_id) references auth.users(id) on delete set null;
alter table public.final_arena_votes alter column user_id drop not null;
alter table public.final_arena_votes drop constraint final_arena_votes_user_id_fkey;
alter table public.final_arena_votes add constraint final_arena_votes_user_id_fkey foreign key(user_id) references auth.users(id) on delete set null;

-- Keep anonymous upload reservations until the existing R2 job has removed their
-- temporary files. Deleting reservations immediately would orphan in-flight uploads.
alter table public.r2_uploads alter column user_id drop not null;
alter table public.r2_uploads drop constraint r2_uploads_user_id_fkey;
alter table public.r2_uploads add constraint r2_uploads_user_id_fkey foreign key(user_id) references auth.users(id) on delete set null;

create or replace function unseen_private.cleanup_deleted_account()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  -- Existing delete triggers enqueue media deletion; R2 cleanup retries failures.
  delete from public.opere where owner_id=old.id and status in ('pending','rejected');
  delete from public.music_tracks where user_id=old.id and status in ('pending','rejected');
  update public.r2_uploads set metadata='{}'::jsonb where user_id=old.id;
  return old;
end; $$;
revoke all on function unseen_private.cleanup_deleted_account() from public,anon,authenticated,service_role;
drop trigger if exists unseen_cleanup_deleted_account on auth.users;
create trigger unseen_cleanup_deleted_account before delete on auth.users
for each row execute function unseen_private.cleanup_deleted_account();
-- Approved tracks remain eligible even after the artist deletes their account.
create or replace function public.create_championship(p_kind text,p_name text,p_entry_ids uuid[],p_start_at timestamptz default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare cid uuid; eid uuid; s timestamptz:=coalesce(p_start_at,clock_timestamp()); n integer; r integer; pos integer; ids uuid[]:='{}'; work record; identities text[]:='{}'; identity_key text;
begin
  if not public.is_unseen_admin() then raise exception 'Administrator required'; end if;
  if p_kind not in ('photo','music') or p_kind is null or p_name is null or length(btrim(p_name)) not between 1 and 120 then raise exception 'Invalid championship'; end if;
  if cardinality(p_entry_ids)<>16 or p_entry_ids is null or (select count(distinct x) from unnest(p_entry_ids) x)<>16 then raise exception 'Select exactly 16 different entries'; end if;
  if s<clock_timestamp()-interval '5 seconds' then raise exception 'Start must be now or in the future'; end if;
  perform pg_advisory_xact_lock(741204);
  insert into public.championships(kind,name,start_at,end_at,created_by) values(p_kind,btrim(p_name),s,s+interval '720 hours',auth.uid()) returning id into cid;
  for n in 1..16 loop
    if p_kind='photo' then
      select id,titolo as title,autore as artist,immagine_url as image_url,null::text as audio_url,coalesce(owner_id::text,lower(btrim(autore))) as identity into work from public.opere where id=p_entry_ids[n] and status='accepted' for share;
    else
      select id,title,artist,cover_url as image_url,audio_url,coalesce(user_id::text,lower(btrim(artist))) as identity into work from public.music_tracks where id=p_entry_ids[n] and status='accepted' for share;
    end if;
    if not found then raise exception 'All 16 entries must be approved'; end if;
    identity_key:=work.identity;
    if identity_key=any(identities) then raise exception 'Select 16 different participants'; end if;
    identities:=array_append(identities,identity_key);
    insert into public.championship_entries(championship_id,seed,artwork_id,track_id,title,artist,image_url,audio_url) values(cid,n,case when p_kind='photo' then work.id end,case when p_kind='music' then work.id end,work.title,work.artist,work.image_url,work.audio_url) returning id into eid;
    ids:=array_append(ids,eid);
  end loop;
  for n in 1..15 loop
    r:=case when n<=8 then 1 when n<=12 then 2 when n<=14 then 3 else 4 end;
    pos:=case r when 1 then n when 2 then n-8 when 3 then n-12 else 1 end;
    insert into public.championship_matches(championship_id,number,round,position,entry_1_id,entry_2_id,start_at,end_at) values(cid,n,r,pos,case when n<=8 then ids[2*n-1] end,case when n<=8 then ids[2*n] end,s+((n-1)*interval '48 hours'),s+(n*interval '48 hours'));
  end loop;
  perform unseen_private.advance_championship(cid,clock_timestamp());
  return cid;
end;
$$;
revoke all on function public.create_championship(text,text,uuid[],timestamptz) from public,anon,authenticated;
grant execute on function public.create_championship(text,text,uuid[],timestamptz) to authenticated;


notify pgrst, 'reload schema';
