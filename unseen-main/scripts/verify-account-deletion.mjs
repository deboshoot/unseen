import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { supabaseRequest as request } from './setup-supabase-r2.mjs';
import { readLocalEnv } from './cloudflare-env.mjs';

const env = await readLocalEnv('.env.production.local');
const keys = await request('api-keys');
const secret = keys.find(key => key.name === 'service_role')?.api_key;
assert.ok(secret);
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(env.VITE_SUPABASE_URL, secret, options);
const client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, options);
const ids = [];
const origin = 'https://unseenfoundation.app';
async function call(body, token, expected) {
  const response = await fetch(env.VITE_SUPABASE_URL + '/functions/v1/delete-account', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', apikey: env.VITE_SUPABASE_ANON_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, expected, 'Unexpected account deletion response');
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  return response.json();
}
try {
  await call({ confirmation: 'DELETE_MY_ACCOUNT' }, null, 401);
  await call({ confirmation: 'DELETE_MY_ACCOUNT' }, 'invalid-token', 401);
  let login;
  for (let index = 0; index < 2; index++) {
    const email = `unseen-account-test-${randomUUID()}@example.invalid`;
    const password = randomBytes(24).toString('hex');
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.equal(error, null); ids.push(data.user.id);
    if (index === 0) {
      login = await client.auth.signInWithPassword({ email, password });
      assert.equal(login.error, null);
    }
  }
  const token = login.data.session.access_token;
  await call({}, token, 400);
  await call({ confirmation: 'DELETE_MY_ACCOUNT', user_id: ids[1] }, token, 400);
  assert.equal((await admin.auth.admin.getUserById(ids[1])).data.user.id, ids[1]);
  assert.deepEqual(await call({ confirmation: 'DELETE_MY_ACCOUNT' }, token, 200), { deleted: true });
  const deleted = await admin.auth.admin.getUserById(ids[0]);
  assert.ok(deleted.error && !deleted.data.user, 'Auth account still exists');
  const profile = await admin.from('profiles').select('id').eq('id', ids[0]);
  assert.equal(profile.error, null); assert.deepEqual(profile.data, []);
  assert.equal((await admin.auth.admin.getUserById(ids[1])).data.user.id, ids[1]);
  await call({ confirmation: 'DELETE_MY_ACCOUNT' }, token, 401);
  const refreshed = await client.auth.refreshSession();
  assert.ok(refreshed.error && !refreshed.data.session, 'Deleted session can still refresh');
  console.log('Verifica online superata: conferma obbligatoria, cancellazione Auth e profilo, sessione revocata, token rifiutato, protezione degli altri utenti e CORS.');
} finally {
  for (const id of ids) {
    const account = await admin.auth.admin.getUserById(id);
    if (!account.data.user) continue;
    assert.ok(account.data.user.email.startsWith('unseen-account-test-') && account.data.user.email.endsWith('@example.invalid'), 'Refusing to delete a non-test account');
    const { error } = await admin.auth.admin.deleteUser(id, false);
    assert.equal(error, null, 'Temporary account cleanup failed');
  }
  await client.auth.signOut({ scope: 'local' });
}
