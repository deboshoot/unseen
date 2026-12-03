-- Additive only: no backfill, update or delete of existing application records.
set local lock_timeout='5s';
set local statement_timeout='30s';

create table if not exists public.submission_consents (
  submission_id uuid primary key,
  user_id uuid references auth.users(id) on delete set null,
  submission_kind text not null check (submission_kind in ('photo','music')),
  terms_version text not null check (length(terms_version) between 1 and 32),
  age_rights_confirmed boolean not null check(age_rights_confirmed),
  terms_accepted boolean not null check(terms_accepted),
  accepted_at timestamptz not null
);
alter table public.submission_consents enable row level security;
revoke all on public.submission_consents from public,anon,authenticated;
grant all on public.submission_consents to service_role;
create index if not exists submission_consents_user_accepted_idx on public.submission_consents(user_id,accepted_at desc);

create table public.legal_document_versions (
  id uuid primary key default gen_random_uuid(),
  document_kind text not null check(document_kind in ('terms','privacy','rules')),
  version text not null check(length(version) between 1 and 32),
  locale text not null check(locale in ('it','en','es','fr','de')),
  content text not null check(length(content)>0),
  content_sha256 text not null check(length(content_sha256)=64),
  archived_at timestamptz not null default clock_timestamp(),
  unique(document_kind,version,locale)
);
create table public.submission_consent_releases (
  version text primary key,
  terms_version text not null,
  privacy_version text not null,
  rules_version text not null,
  checkbox_texts jsonb not null,
  activated_at timestamptz not null default clock_timestamp()
);
create table public.submission_consent_events (
  submission_id uuid not null references public.submission_consents(submission_id),
  event_kind text not null check(event_kind in ('accepted','completed')),
  release_version text not null references public.submission_consent_releases(version),
  terms_document_id uuid not null references public.legal_document_versions(id),
  privacy_document_id uuid not null references public.legal_document_versions(id),
  rules_document_id uuid not null references public.legal_document_versions(id),
  locale text not null check(locale in ('it','en','es','fr','de')),
  accepted_at timestamptz not null,
  submission_kind text not null check(submission_kind in ('photo','music')),
  submission_title text not null,
  artist text not null,
  privacy_acknowledged boolean not null check(privacy_acknowledged),
  rules_accepted boolean not null check(rules_accepted),
  recorded_at timestamptz not null default clock_timestamp(),
  primary key(submission_id,event_kind)
);
create index submission_consent_events_recorded_idx on public.submission_consent_events(recorded_at desc);
comment on table public.submission_consent_events is 'New acceptance/completion events only. No historical consent is inferred. Event and document rows are append-only for application roles.';

alter table public.legal_document_versions enable row level security;
alter table public.submission_consent_releases enable row level security;
alter table public.submission_consent_events enable row level security;
revoke all on public.legal_document_versions,public.submission_consent_releases,public.submission_consent_events from public,anon,authenticated,service_role;
grant select,insert on public.legal_document_versions,public.submission_consent_releases to service_role;
grant select on public.submission_consent_events to service_role;

create function unseen_private.hash_legal_document() returns trigger
language plpgsql set search_path='' as $$
begin new.content_sha256:=encode(sha256(convert_to(new.content,'UTF8')),'hex'); return new; end; $$;
revoke all on function unseen_private.hash_legal_document() from public,anon,authenticated,service_role;
create trigger legal_document_versions_hash before insert on public.legal_document_versions for each row execute function unseen_private.hash_legal_document();

create function unseen_private.reject_consent_rewrite() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'Acceptance evidence is append-only' using errcode='42501'; end; $$;
revoke all on function unseen_private.reject_consent_rewrite() from public,anon,authenticated,service_role;
create trigger legal_document_versions_append_only before update or delete on public.legal_document_versions for each row execute function unseen_private.reject_consent_rewrite();
create trigger submission_consent_releases_append_only before update or delete on public.submission_consent_releases for each row execute function unseen_private.reject_consent_rewrite();
create trigger submission_consent_events_append_only before update or delete on public.submission_consent_events for each row execute function unseen_private.reject_consent_rewrite();

create function public.record_submission_acceptance(p_id uuid,p_user_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare u public.r2_uploads; r public.submission_consent_releases; t uuid; p uuid; g uuid; lang text;
begin
  select * into u from public.r2_uploads where id=p_id and user_id=p_user_id for update;
  if not found then raise exception 'Upload not found'; end if;
  -- Old in-flight uploads can finish, but must never acquire invented consent.
  if u.metadata->>'consent_version' is null then return; end if;
  if u.metadata->>'age_rights_accepted' is distinct from 'true' or u.metadata->>'terms_accepted' is distinct from 'true'
    or u.metadata->>'privacy_acknowledged' is distinct from 'true' or u.metadata->>'rules_accepted' is distinct from 'true' then
    raise exception 'Missing acceptance confirmations';
  end if;
  select * into r from public.submission_consent_releases where version=u.metadata->>'consent_version';
  lang:=u.metadata->>'consent_locale';
  if not found or r.terms_version is distinct from u.metadata->>'terms_version' or r.privacy_version is distinct from u.metadata->>'privacy_version'
    or r.rules_version is distinct from u.metadata->>'rules_version' or not (r.checkbox_texts ? lang) then raise exception 'Unknown acceptance release'; end if;
  select id into t from public.legal_document_versions where document_kind='terms' and version=r.terms_version and locale='it';
  select id into p from public.legal_document_versions where document_kind='privacy' and version=r.privacy_version and locale='it';
  select id into g from public.legal_document_versions where document_kind='rules' and version=r.rules_version and locale=lang;
  if t is null or p is null or g is null then raise exception 'Document version not archived'; end if;
  insert into public.submission_consents(submission_id,user_id,submission_kind,terms_version,age_rights_confirmed,terms_accepted,accepted_at)
    values(u.id,u.user_id,u.kind,r.terms_version,true,true,u.created_at) on conflict(submission_id) do nothing;
  insert into public.submission_consent_events(submission_id,event_kind,release_version,terms_document_id,privacy_document_id,rules_document_id,locale,accepted_at,submission_kind,submission_title,artist,privacy_acknowledged,rules_accepted)
    values(u.id,'accepted',r.version,t,p,g,lang,u.created_at,u.kind,coalesce(u.metadata->>'titolo',u.metadata->>'title',''),coalesce(u.metadata->>'autore',u.metadata->>'artist',''),true,true)
    on conflict(submission_id,event_kind) do nothing;
  if u.state='complete' then
    -- Copy the first receipt, preserving its original references on every retry.
    insert into public.submission_consent_events(submission_id,event_kind,release_version,terms_document_id,privacy_document_id,rules_document_id,locale,accepted_at,submission_kind,submission_title,artist,privacy_acknowledged,rules_accepted)
      select submission_id,'completed',release_version,terms_document_id,privacy_document_id,rules_document_id,locale,accepted_at,submission_kind,submission_title,artist,privacy_acknowledged,rules_accepted
      from public.submission_consent_events where submission_id=u.id and event_kind='accepted'
      on conflict(submission_id,event_kind) do nothing;
  end if;
end; $$;

create function public.r2_reserve_upload_with_acceptance(p_id uuid,p_user_id uuid,p_kind text,p_metadata jsonb,p_files jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_metadata->>'consent_version' is null then raise exception 'Current documents must be accepted'; end if;
  perform public.r2_reserve_upload(p_id,p_user_id,p_kind,p_metadata,p_files);
  perform public.record_submission_acceptance(p_id,p_user_id);
end; $$;
create function public.r2_complete_upload_with_acceptance(p_id uuid,p_user_id uuid,p_bucket text,p_etags jsonb,p_public_url text) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  result:=public.r2_complete_upload(p_id,p_user_id,p_bucket,p_etags,p_public_url);
  perform public.record_submission_acceptance(p_id,p_user_id);
  return result;
end; $$;
revoke all on function public.record_submission_acceptance(uuid,uuid),public.r2_reserve_upload_with_acceptance(uuid,uuid,text,jsonb,jsonb),public.r2_complete_upload_with_acceptance(uuid,uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.record_submission_acceptance(uuid,uuid),public.r2_reserve_upload_with_acceptance(uuid,uuid,text,jsonb,jsonb),public.r2_complete_upload_with_acceptance(uuid,uuid,text,jsonb,text) to service_role;

create function public.get_admin_submission_consents(p_page integer default 0,p_kind text default null,p_search text default '') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not public.is_unseen_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  if p_page is null or p_page<0 or p_page>100000 or (p_kind is not null and p_kind not in ('photo','music')) or length(coalesce(p_search,''))>320 then raise exception 'Invalid filters'; end if;
  with receipts as (
    select c.submission_id,c.user_id,coalesce(e.submission_kind,c.submission_kind) as submission_kind,coalesce(e.accepted_at,c.accepted_at) as accepted_at,coalesce(t.version,c.terms_version) as terms_version,c.age_rights_confirmed,c.terms_accepted,
      pr.email,e.submission_title,e.artist,e.locale,e.release_version,e.privacy_acknowledged,e.rules_accepted,
      d.recorded_at as completed_at,p.version as privacy_version,g.version as rules_version,
      t.content_sha256 as terms_sha256,p.content_sha256 as privacy_sha256,g.content_sha256 as rules_sha256
    from public.submission_consents c
    left join public.profiles pr on pr.id=c.user_id
    left join public.submission_consent_events e on e.submission_id=c.submission_id and e.event_kind='accepted'
    left join public.submission_consent_events d on d.submission_id=c.submission_id and d.event_kind='completed'
    left join public.legal_document_versions t on t.id=e.terms_document_id
    left join public.legal_document_versions p on p.id=e.privacy_document_id
    left join public.legal_document_versions g on g.id=e.rules_document_id
    where (p_kind is null or c.submission_kind=p_kind) and (btrim(coalesce(p_search,''))='' or
      position(lower(btrim(p_search)) in lower(concat_ws(' ',pr.email,c.submission_id::text,e.submission_title,e.artist,c.terms_version,p.version,g.version)))>0)
  )
  select jsonb_build_object('total',(select count(*) from receipts),'rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.accepted_at desc,x.submission_id) from
    (select * from receipts order by accepted_at desc,submission_id limit 50 offset p_page*50) x),'[]'::jsonb),
    'stats',jsonb_build_object('recorded',(select count(*) from public.submission_consent_events where event_kind='accepted'),
      'completed',(select count(*) from public.submission_consent_events where event_kind='completed'),
      'without_record',(select count(*) from public.opere o where not exists(select 1 from public.submission_consents c where c.submission_id=o.id))+
        (select count(*) from public.music_tracks m where not exists(select 1 from public.submission_consents c where c.submission_id=m.id)),
      'activated_at',(select min(activated_at) from public.submission_consent_releases))) into result;
  return result;
end; $$;

create function public.get_admin_submission_consent_detail(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not public.is_unseen_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  select jsonb_build_object('consent',to_jsonb(c)||jsonb_build_object('accepted_at',coalesce(a.accepted_at,c.accepted_at),'submission_kind',coalesce(a.submission_kind,c.submission_kind)),'events',coalesce((select jsonb_agg(to_jsonb(e) order by e.recorded_at) from public.submission_consent_events e where e.submission_id=c.submission_id),'[]'::jsonb),
    'checkbox_texts',r.checkbox_texts->a.locale,
    'documents',coalesce((select jsonb_agg(to_jsonb(d) order by d.document_kind) from public.legal_document_versions d where d.id in (a.terms_document_id,a.privacy_document_id,a.rules_document_id)),'[]'::jsonb))
    into result from public.submission_consents c
    left join public.submission_consent_events a on a.submission_id=c.submission_id and a.event_kind='accepted'
    left join public.submission_consent_releases r on r.version=a.release_version where c.submission_id=p_id;
  return result;
end; $$;
revoke all on function public.get_admin_submission_consents(integer,text,text),public.get_admin_submission_consent_detail(uuid) from public,anon;
grant execute on function public.get_admin_submission_consents(integer,text,text),public.get_admin_submission_consent_detail(uuid) to authenticated;
