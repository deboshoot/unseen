// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeleteAccountHandler } from '../../supabase/functions/delete-account/handler';

const getUser = vi.fn();
const deleteUser = vi.fn();
const handler = createDeleteAccountHandler({ origins: ['https://unseenfoundation.app'], getUser, deleteUser });
const request = (body: unknown = { confirmation: 'DELETE_MY_ACCOUNT' }, token = 'valid-token', origin = 'https://unseenfoundation.app') => new Request('https://example.test/delete-account', {
  method: 'POST', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), Origin: origin }, body: JSON.stringify(body),
});
beforeEach(() => { vi.resetAllMocks(); getUser.mockResolvedValue({ id: 'verified-user' }); deleteUser.mockResolvedValue(undefined); });
describe('account deletion endpoint', () => {
  it('deletes only the authenticated account after explicit confirmation', async () => {
    const response = await handler(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true });
    expect(getUser).toHaveBeenCalledWith('valid-token');
    expect(deleteUser).toHaveBeenCalledExactlyOnceWith('verified-user');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it('rejects anonymous, invalid and expired sessions', async () => {
    expect((await handler(request(undefined, ''))).status).toBe(401);
    getUser.mockResolvedValue(null);
    expect((await handler(request())).status).toBe(401);
    expect(deleteUser).not.toHaveBeenCalled();
  });
  it.each([{}, { confirmation: false }, { confirmation: 'DELETE_MY_ACCOUNT', user_id: 'another-user' }, null])('rejects missing confirmation or a forged account target: %j', async body => {
    expect((await handler(request(body))).status).toBe(400);
    expect(deleteUser).not.toHaveBeenCalled();
  });
  it('does not run deletion on preflight, GET, malformed input or a disallowed origin', async () => {
    expect((await handler(new Request('https://example.test', { method: 'OPTIONS', headers: { Origin: 'https://unseenfoundation.app' } }))).status).toBe(204);
    expect((await handler(new Request('https://example.test'))).status).toBe(405);
    expect((await handler(request(undefined, 'valid-token', 'https://other.example'))).status).toBe(403);
    expect((await handler(new Request('https://example.test', { method: 'POST', headers: { Authorization: 'Bearer token' }, body: '{' }))).status).toBe(400);
    expect(deleteUser).not.toHaveBeenCalled();
  });
  it('keeps failures retryable without leaking provider details or claiming success', async () => {
    deleteUser.mockRejectedValue(new Error('PRIVATE_EMAIL and SECRET_TOKEN'));
    const response = await handler(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'DELETE_FAILED' });
  });
});
