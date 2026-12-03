-- Always enclosed in BEGIN / ROLLBACK by the setup script.
insert into auth.users(id,email,raw_user_meta_data) values('b1000000-0000-4000-8000-000000000001','consent-register-fixture@example.invalid','{}');
create temporary table consent_fixture as
  select jsonb_build_object('titolo','Consent fixture','autore','TEST','title','Consent track','artist','TEST','collaborators','[]','audio_duration_seconds','1',
    'age_rights_accepted','true','terms_accepted','true','privacy_acknowledged','true','rules_accepted','true','consent_locale','it',
    'terms_version',terms_version,'privacy_version',privacy_version,'rules_version',rules_version,'consent_version',version,
    'accepted_at','1900-01-01T00:00:00Z') as metadata
  from public.submission_consent_releases order by activated_at desc limit 1;
grant select on consent_fixture to service_role;
set local role service_role;
select public.r2_reserve_upload_with_acceptance('b1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001','photo',(select metadata from consent_fixture),
  '[{"id":"b1000000-0000-4000-8000-000000000010","kind":"image","mime":"image/png","bytes":100,"key":"assets/b1000000-0000-4000-8000-000000000010/image.png","uploadKey":"incoming/b1000000-0000-4000-8000-000000000002/image.png"}]');
select public.record_submission_acceptance('b1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001');
do $$ begin
  if (select count(*) from public.submission_consent_events where submission_id='b1000000-0000-4000-8000-000000000002')<>1 then raise exception 'Duplicate acceptance'; end if;
  if not exists(select 1 from public.submission_consents c join public.r2_uploads u on u.id=c.submission_id where c.submission_id='b1000000-0000-4000-8000-000000000002' and c.accepted_at=u.created_at and c.accepted_at>now()-interval '1 minute') then raise exception 'Client timestamp trusted'; end if;
  begin
    perform public.r2_reserve_upload_with_acceptance('b1000000-0000-4000-8000-000000000003','b1000000-0000-4000-8000-000000000001','photo',(select metadata||'{"rules_accepted":"false"}'::jsonb from consent_fixture),(select files from public.r2_uploads where id='b1000000-0000-4000-8000-000000000002'));
    raise exception 'Missing agreement accepted';
  exception when raise_exception then if sqlerrm<>'Missing acceptance confirmations' then raise; end if; end;
  if exists(select 1 from public.r2_uploads where id='b1000000-0000-4000-8000-000000000003') then raise exception 'Non-atomic reservation'; end if;
  begin
    perform public.r2_reserve_upload_with_acceptance('b1000000-0000-4000-8000-000000000004','b1000000-0000-4000-8000-000000000001','photo',(select metadata||'{"rules_version":"unknown"}'::jsonb from consent_fixture),(select files from public.r2_uploads where id='b1000000-0000-4000-8000-000000000002'));
    raise exception 'Unarchived version accepted';
  exception when raise_exception then if sqlerrm<>'Unknown acceptance release' then raise; end if; end;
end; $$;
select public.r2_complete_upload_with_acceptance('b1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001','unseen-uploads','{"b1000000-0000-4000-8000-000000000010":"test-etag"}','https://media.example');
select public.r2_complete_upload_with_acceptance('b1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001','unseen-uploads','{}','https://media.example');
select public.r2_reserve_upload_with_acceptance('b1000000-0000-4000-8000-000000000005','b1000000-0000-4000-8000-000000000001','music',(select metadata||'{"consent_locale":"en"}'::jsonb from consent_fixture),
 '[{"id":"b1000000-0000-4000-8000-000000000011","kind":"cover","mime":"image/png","bytes":100,"key":"assets/b1000000-0000-4000-8000-000000000011/cover.png","uploadKey":"incoming/b1000000-0000-4000-8000-000000000005/cover.png"},{"id":"b1000000-0000-4000-8000-000000000012","kind":"audio","mime":"audio/wav","bytes":100,"key":"assets/b1000000-0000-4000-8000-000000000012/audio.wav","uploadKey":"incoming/b1000000-0000-4000-8000-000000000005/audio.wav"}]');
select public.r2_complete_upload_with_acceptance('b1000000-0000-4000-8000-000000000005','b1000000-0000-4000-8000-000000000001','unseen-uploads','{"b1000000-0000-4000-8000-000000000011":"test-etag","b1000000-0000-4000-8000-000000000012":"test-etag"}','https://media.example');
-- Historical evidence remains exactly as it was; no version is inferred for it.
insert into public.submission_consents values('b1000000-0000-4000-8000-000000000006','b1000000-0000-4000-8000-000000000001','photo','2026-11-22',true,true,'2026-11-22T12:00:00Z');
reset role;
do $$ begin
  if (select count(*) from public.submission_consent_events where submission_id='b1000000-0000-4000-8000-000000000002')<>2 then raise exception 'Completion duplicated'; end if;
  if not exists(select 1 from public.submission_consent_events e join public.legal_document_versions d on d.id=e.rules_document_id where e.submission_id='b1000000-0000-4000-8000-000000000005' and d.locale='en') then raise exception 'Wrong document language'; end if;
  begin update public.submission_consent_events set artist='ALTERED' where submission_id='b1000000-0000-4000-8000-000000000002'; raise exception 'Event rewritable'; exception when insufficient_privilege then null; end;
  begin update public.legal_document_versions set content='ALTERED'; raise exception 'Archive rewritable'; exception when insufficient_privilege then null; end;
  begin delete from public.submission_consent_releases; raise exception 'Release deletable'; exception when insufficient_privilege then null; end;
end; $$;
set local role anon;
do $$ begin
  begin perform public.get_admin_submission_consents(); raise exception 'Anonymous registry access'; exception when insufficient_privilege then null; end;
  begin perform content from public.legal_document_versions; raise exception 'Anonymous archive access'; exception when insufficient_privilege then null; end;
end; $$;
reset role;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"b1000000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
do $$ begin
  begin perform public.get_admin_submission_consents(); raise exception 'Ordinary account registry access'; exception when insufficient_privilege then null; end;
  begin perform public.get_admin_submission_consent_detail('b1000000-0000-4000-8000-000000000002'); raise exception 'Ordinary account detail access'; exception when insufficient_privilege then null; end;
  begin perform count(*) from public.submission_consent_events; raise exception 'Direct receipt access'; exception when insufficient_privilege then null; end;
  begin perform public.record_submission_acceptance('b1000000-0000-4000-8000-000000000002',auth.uid()); raise exception 'Client can fabricate consent'; exception when insufficient_privilege then null; end;
end; $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',(select user_id from unseen_private.admin_accounts order by user_id limit 1))::text,true);
set local role authenticated;
do $$ declare x jsonb; begin
  x:=public.get_admin_submission_consents(0,null,'consent-register-fixture@');
  if (x->>'total')::integer<>3 then raise exception 'Admin search/pagination missing receipts'; end if;
  x:=public.get_admin_submission_consents(0,'music','consent-register-fixture@');
  if (x->>'total')::integer<>1 then raise exception 'Category filter failed'; end if;
  x:=public.get_admin_submission_consent_detail('b1000000-0000-4000-8000-000000000002');
  if jsonb_array_length(x->'documents')<>3 or jsonb_array_length(x->'events')<>2 then raise exception 'Evidence detail incomplete'; end if;
  x:=public.get_admin_submission_consent_detail('b1000000-0000-4000-8000-000000000006');
  if jsonb_array_length(x->'documents')<>0 or x->'consent'->>'terms_version'<>'2026-11-22' then raise exception 'Legacy consent fabricated or modified'; end if;
end; $$;
reset role;
-- Deleting an account keeps the receipts and anonymizes the existing identity link.
delete from auth.users where id='b1000000-0000-4000-8000-000000000001';
do $$ begin
  if not exists(select 1 from public.submission_consents where submission_id='b1000000-0000-4000-8000-000000000002' and user_id is null) then raise exception 'Deleted account identity not cleared'; end if;
  if (select count(*) from public.submission_consent_events where submission_id='b1000000-0000-4000-8000-000000000002')<>2 then raise exception 'Receipts lost with account'; end if;
end; $$;
reset role;
