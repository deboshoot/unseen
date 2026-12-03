import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { app } from './cloudflare-env.mjs';
import { supabaseRequest as request } from './setup-supabase-r2.mjs';
import { legalManifest, archiveSql, manifestLock } from './legal-manifest.mjs';

const schema = await fs.readFile(path.join(app,'supabase/submission-consent-register.sql'),'utf8');
const tests = await fs.readFile(path.join(app,'supabase/tests/submission-consent-register.sql'),'utf8');
const manifest = await legalManifest();
const archive = archiveSql(manifest);
const hash = createHash('sha256').update(schema+archive+tests).digest('hex');
const folder = path.join(app,'debug.local/consent-register');
await fs.mkdir(folder,{recursive:true});
async function saveVersionLock() {
  const file=path.join(app,'src/content/legal-versions.json');
  const previous=await fs.readFile(file,'utf8').then(JSON.parse).catch(error=>{ if(error.code==='ENOENT') return {documents:{},releases:{}}; throw error; });
  const next=manifestLock(manifest);
  for(const group of ['documents','releases']) for(const [key,value] of Object.entries(next[group])) {
    assert.ok(!previous[group]?.[key] || previous[group][key]===value,'An archived version cannot be rewritten');
    previous[group][key]=value;
  }
  await fs.writeFile(file,JSON.stringify(previous,null,2)+'\n');
}

async function verify(rehearsal) {
  const result = await request('database/query','POST',{ query:`begin; set local statement_timeout='30s';\n${rehearsal ? schema+archive : ''}\n${tests}\nrollback; select 'passed' as consent_register_checks;`, read_only:false });
  assert.ok(result.some(row=>row.consent_register_checks==='passed'));
  await fs.writeFile(path.join(folder,rehearsal?'rehearsal.json':'verified.json'),JSON.stringify({hash,passed:true,rolledBack:true,at:new Date().toISOString()},null,2));
  console.log('Verificati ricevute, versioni, timestamp server, atomicità, tentativi ripetuti, ruoli e cancellazione account. Dati di prova annullati.');
}
if (process.argv.includes('--rehearse')) await verify(true);
if (process.argv.includes('--apply')) {
  const rehearsal=JSON.parse(await fs.readFile(path.join(folder,'rehearsal.json'),'utf8'));
  assert.ok(rehearsal.passed && rehearsal.hash===hash,'Run --rehearse on the same SQL and document versions');
  // Fingerprint every pre-existing public table inside the same transaction.
  const preserveBefore=`create temporary table consent_existing_tables(table_name text primary key,rows_count bigint,fingerprint text);
    do $$ declare t record; n bigint; h text; begin
      for t in select tablename from pg_tables where schemaname='public' loop
        execute format('select count(*),md5(coalesce(string_agg(h, %L order by h),%L)) from (select md5(to_jsonb(x)::text) h from public.%I x) s','','',t.tablename) into n,h;
        insert into consent_existing_tables values(t.tablename,n,h);
      end loop;
    end; $$;`;
  const preserveAfter=`do $$ declare t record; n bigint; h text; begin
    for t in select * from consent_existing_tables loop
      execute format('select count(*),md5(coalesce(string_agg(h, %L order by h),%L)) from (select md5(to_jsonb(x)::text) h from public.%I x) s','','',t.table_name) into n,h;
      if n<>t.rows_count or h<>t.fingerprint then raise exception 'Existing data changed in table %',t.table_name; end if;
    end loop;
  end; $$;`;
  await request('database/query','POST',{query:`begin; set local statement_timeout='45s';\n${preserveBefore}\n${schema}\n${archive}\n${preserveAfter}\ncommit;`,read_only:false});
  await verify(false);
  const name='unseen_submission_consent_register';
  await request('database/migrations','PUT',{name,query:schema});
  const history=await request('database/migrations');
  const migration=history.find(row=>row.name===name);
  assert.ok(migration,'Migration not registered');
  await fs.writeFile(path.join(app,'supabase/migrations',`${migration.version}_${name}.sql`),schema);
  await fs.writeFile(path.join(folder,'manifest.json'),JSON.stringify(manifest,null,2));
  await saveVersionLock();
  console.log('Registro e copie dei documenti attivati. Impronte di tutte le tabelle preesistenti invariate.');
}
if (process.argv.includes('--verify') && !process.argv.includes('--apply')) await verify(false);
if (process.argv.includes('--archive-documents')) {
  await request('database/query','POST',{query:`begin;\n${archive}\ncommit;`,read_only:false});
  await saveVersionLock();
  console.log('Versioni archiviate e impronte di pubblicazione confermate.');
}
if (process.argv.includes('--deploy-function')) {
  // Verify archives before deploying an upload function that requires them.
  await request('database/query','POST',{query:`begin;\n${archive}\ncommit;`,read_only:false});
  await saveVersionLock();
  const bundle=await build({entryPoints:[path.join(app,'supabase/functions/r2-media/index.ts')],bundle:true,write:false,format:'esm',platform:'neutral',external:['npm:*'],logLevel:'silent'});
  const before=await request('functions/r2-media');
  await fs.writeFile(path.join(folder,'function-before.json'),JSON.stringify(before,null,2));
  await request('functions/r2-media','PATCH',{name:'r2-media',body:bundle.outputFiles[0].text,verify_jwt:false});
  console.log('Funzione r2-media pubblicata con registrazione atomica delle accettazioni.');
}
