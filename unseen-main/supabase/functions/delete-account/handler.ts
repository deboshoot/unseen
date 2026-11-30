type Dependencies = {
  origins: string[];
  getUser: (token: string) => Promise<{ id: string } | null>;
  deleteUser: (id: string) => Promise<void>;
};

/** The target account comes exclusively from the verified bearer token. */
export function createDeleteAccountHandler({ origins, getUser, deleteUser }: Dependencies) {
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('Origin');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    };
    if (origin && origins.includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
    if (origin && !origins.includes(origin)) return reply({ code: 'ORIGIN_DENIED' }, 403);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply({ code: 'METHOD_NOT_ALLOWED' }, 405);
    const token = request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) return reply({ code: 'UNAUTHORIZED' }, 401);
    try {
      const user = await getUser(token);
      if (!user) return reply({ code: 'UNAUTHORIZED' }, 401);
      const raw = await request.text();
      if (raw.length > 256) return reply({ code: 'INVALID_CONFIRMATION' }, 400);
      const body = JSON.parse(raw);
      if (!body || body.confirmation !== 'DELETE_MY_ACCOUNT' || Object.keys(body).some(key => key !== 'confirmation')) {
        return reply({ code: 'INVALID_CONFIRMATION' }, 400);
      }
      await deleteUser(user.id);
      return reply({ deleted: true });
    } catch (error) {
      if (error instanceof SyntaxError) return reply({ code: 'INVALID_CONFIRMATION' }, 400);
      // Provider responses may contain private account information.
      return reply({ code: 'DELETE_FAILED' }, 503);
    }
  };
}
