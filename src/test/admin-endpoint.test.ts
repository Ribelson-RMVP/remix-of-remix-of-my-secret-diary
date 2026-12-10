import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminRequest } from '@/lib/admin.server';
import { ADMIN_SESSION_MS, signAdminSession } from '@/lib/admin-rules';

const uid = '11111111-1111-4111-8111-111111111111';
const feedbackId = '22222222-2222-4222-8222-222222222222';
const masterEmail = 'master@example.invalid';
const sessionSecret = 'isolated-session-secret';
function request(body: object, bearer = 'master', ticket = '') {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (bearer) headers.set('Authorization', `Bearer ${bearer}`);
  if (ticket) headers.set('X-Admin-Session', ticket);
  return adminRequest(new Request('https://app.example.invalid/api/public/admin', {
    method: 'POST', headers, body: JSON.stringify(body),
  }));
}

describe('Admin endpoint with isolated services', () => {
  let confirmed: boolean;
  let feedback: Record<string, unknown>;
  const writes: { table: string; body: unknown; id: string | null }[] = [];
  beforeEach(() => {
    confirmed = true;
    writes.length = 0;
    feedback = { id: feedbackId, user_id: uid, category: 'suggestion', message: 'Mensagem de teste', status: 'pending', admin_reply: null };
    vi.stubEnv('SUPABASE_URL', 'https://admin.example.invalid');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'isolated-service');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'isolated-public');
    vi.stubEnv('ADMIN_MASTER_EMAIL', masterEmail);
    vi.stubEnv('ADMIN_MASTER_PASSWORD', 'isolated-master-password');
    vi.stubEnv('ADMIN_SESSION_SECRET', sessionSecret);
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const req = new Request(input, init), url = new URL(req.url);
      if (url.pathname.endsWith('/auth/v1/user')) {
        if (req.headers.get('Authorization') === 'Bearer expired') return Response.json({ message: 'Expired' }, { status: 401 });
        return Response.json({ id: uid, email: req.headers.get('Authorization') === 'Bearer master' ? masterEmail : 'user@example.invalid', email_confirmed_at: confirmed ? '2026-01-01T00:00:00Z' : null, aud: 'authenticated' });
      }
      const table = url.pathname.split('/').at(-1) ?? '';
      if (req.method === 'PATCH' || req.method === 'POST') {
        const body: unknown = await req.json();
        writes.push({ table, body, id: url.searchParams.get('id') });
        if (table === 'feedbacks' && body && typeof body === 'object') feedback = { ...feedback, ...body };
        return new Response(null, { status: 204 });
      }
      if (table === 'feedbacks') return Response.json([feedback]);
      if (table === 'promo_codes') return Response.json([]);
      throw new Error(`Unexpected request: ${url.pathname}`);
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it('recognises only the confirmed master account', async () => {
    expect(await (await request({ action: 'whoami' })).json()).toEqual({ admin: true });
    expect(await (await request({ action: 'whoami' }, 'user')).json()).toEqual({ admin: false });
    confirmed = false;
    expect(await (await request({ action: 'whoami' })).json()).toEqual({ admin: false });
  });
  it('requires the master password before issuing a 30-minute session', async () => {
    expect((await request({ action: 'login', password: 'wrong' })).status).toBe(403);
    const start = Date.now();
    const response = await request({ action: 'login', password: 'isolated-master-password' });
    const data: unknown = await response.json();
    expect(response.status).toBe(200);
    expect(data).toMatchObject({ expiresAt: expect.any(Number), token: expect.any(String) });
    if (!data || typeof data !== 'object' || !('expiresAt' in data) || typeof data.expiresAt !== 'number') throw new Error('Missing expiry');
    expect(data.expiresAt).toBeGreaterThanOrEqual(start + ADMIN_SESSION_MS);
    expect(data.expiresAt).toBeLessThanOrEqual(Date.now() + ADMIN_SESSION_MS);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it('does not issue a master session to a normal account even with the correct password', async () => {
    expect((await request({ action: 'login', password: 'isolated-master-password' }, 'user')).status).toBe(403);
  });
  it('rejects unsigned and expired sessions without writes', async () => {
    expect((await request({ action: 'setFeedback', id: feedbackId, status: 'resolved' })).status).toBe(401);
    const ticket = await signAdminSession(sessionSecret, Date.now() - ADMIN_SESSION_MS - 1);
    expect((await request({ action: 'setFeedback', id: feedbackId, status: 'resolved' }, 'master', ticket)).status).toBe(401);
    expect(writes).toHaveLength(0);
  });
  it('requires a current authenticated master account on every privileged request', async () => {
    const ticket = await signAdminSession(sessionSecret, Date.now());
    const body = { action: 'setFeedback', id: feedbackId, status: 'resolved' };
    expect((await request(body, '', ticket)).status).toBe(401);
    expect((await request(body, 'expired', ticket)).status).toBe(401);
    expect((await request(body, 'user', ticket)).status).toBe(403);
    confirmed = false;
    expect((await request(body, 'master', ticket)).status).toBe(403);
    expect(writes).toHaveLength(0);
  });
  it('saves an administrator reply, resolves it and reads the reply back', async () => {
    const ticket = await signAdminSession(sessionSecret, Date.now());
    expect((await request({ action: 'replyFeedback', id: feedbackId, reply: '  Obrigado pela sugestão.  ' }, 'master', ticket)).status).toBe(200);
    expect(writes).toEqual([{ table: 'feedbacks', id: `eq.${feedbackId}`, body: { admin_reply: 'Obrigado pela sugestão.', status: 'resolved', replied_at: expect.any(String) } }]);
    const response = await request({ action: 'feedbacks', status: 'resolved' }, 'master', ticket);
    expect(await response.json()).toMatchObject({ feedbacks: [{ id: feedbackId, admin_reply: 'Obrigado pela sugestão.', status: 'resolved' }] });
  });
  it('rejects an empty reply before any write', async () => {
    const ticket = await signAdminSession(sessionSecret, Date.now());
    expect((await request({ action: 'replyFeedback', id: feedbackId, reply: '  ' }, 'master', ticket)).status).toBe(400);
    expect(writes).toHaveLength(0);
  });
});
