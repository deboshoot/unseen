import { createClient } from 'npm:@supabase/supabase-js@2.103.0';
import { createDeleteAccountHandler } from './handler.ts';

const setting = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing setting ${name}`);
  return value;
};
const db = createClient(setting('SUPABASE_URL'), setting('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});
Deno.serve(createDeleteAccountHandler({
  origins: setting('MEDIA_ALLOWED_ORIGINS').split(',').map(value => value.trim()),
  getUser: async token => {
    const { data, error } = await db.auth.getUser(token);
    return error ? null : data.user;
  },
  deleteUser: async id => {
    const { error } = await db.auth.admin.deleteUser(id, false);
    if (error) throw new Error('Account deletion failed');
  },
}));
