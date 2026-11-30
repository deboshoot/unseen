import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { app } from './cloudflare-env.mjs';
import { supabaseRequest as request } from './setup-supabase-r2.mjs';

const sql = await fs.readFile(path.join(app, 'supabase/account-deletion.sql'), 'utf8');
const tests = await fs.readFile(path.join(app, 'supabase/tests/account-deletion.sql'), 'utf8');
const hash = createHash('sha256').update(sql + tests).digest('hex');
const folder = path.resolve(app, '../debug.local/account-deletion');
await fs.mkdir(folder, { recursive: true });
async function verify(rehearsal) {
  const result = await request('database/query', 'POST', { query: `begin; set local statement_timeout='30s';\n${rehearsal ? sql : ''}\n${tests}\nrollback; select 'passed' as account_deletion_checks;`, read_only: false });
  assert.ok(result.some(row => row.account_deletion_checks === 'passed'));
  await fs.writeFile(path.join(folder, rehearsal ? 'rehearsal.json' : 'verified.json'), JSON.stringify({ hash, passed: true, rolledBack: true, at: new Date().toISOString() }, null, 2));
  console.log('Verificati account, profilo, candidature, coda R2, archivio, voti e isolamento degli altri utenti. Dati di prova annullati.');
}
if (process.argv.includes('--rehearse')) await verify(true);
if (process.argv.includes('--apply')) {
  const check = JSON.parse(await fs.readFile(path.join(folder, 'rehearsal.json'), 'utf8'));
  assert.ok(check.passed && check.hash === hash, 'Run --rehearse on the same SQL first');
  const before = await request('database/query/read-only', 'POST', { query: "select n.nspname as schema_name,c.relname as table_name,p.conname,pg_get_constraintdef(p.oid) as definition from pg_constraint p join pg_class c on c.oid=p.conrelid join pg_namespace n on n.oid=c.relnamespace where p.confrelid='auth.users'::regclass;" });
  await fs.writeFile(path.join(folder, `before-${Date.now()}.json`), JSON.stringify(before, null, 2));
  await request('database/query', 'POST', { query: `begin;\n${sql}\ncommit;`, read_only: false });
  await verify(false);
  const name = 'unseen_account_deletion';
  let history = await request('database/migrations');
  if (!history.some(row => row.name === name)) {
    await request('database/migrations', 'PUT', { name, query: sql });
    history = await request('database/migrations');
  }
  const migration = history.find(row => row.name === name);
  assert.ok(migration);
  await fs.writeFile(path.join(app, 'supabase/migrations', `${migration.version}_${name}.sql`), sql);
  const bundle = await build({ entryPoints: [path.join(app, 'supabase/functions/delete-account/index.ts')], bundle: true, write: false, format: 'esm', platform: 'neutral', external: ['npm:*'], logLevel: 'silent' });
  const functions = await request('functions');
  const exists = functions.some(fn => fn.slug === 'delete-account');
  // The handler verifies the bearer token against Auth and derives its own user ID.
  await request(exists ? 'functions/delete-account' : 'functions', exists ? 'PATCH' : 'POST', {
    ...(exists ? {} : { slug: 'delete-account' }), name: 'delete-account', body: bundle.outputFiles[0].text, verify_jwt: false,
  });
  console.log('Migrazione registrata e funzione delete-account pubblicata.');
}
if (process.argv.includes('--verify') && !process.argv.includes('--apply')) await verify(false);
