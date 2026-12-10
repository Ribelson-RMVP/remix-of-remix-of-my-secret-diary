import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkoutInput, quote, verifiedCapture } from '@/lib/paypal-rules';
import { paymentRequest } from '@/lib/paypal.server';
import { paymentsEnabled } from '../../public/legacy/plans/payment-config.js';

vi.mock('../../public/legacy/plans/payment-config.js', async importOriginal => {
  const original = await importOriginal<typeof import('../../public/legacy/plans/payment-config.js')>();
  return { ...original, paymentsEnabled: vi.fn(original.paymentsEnabled) };
});

const uid = '11111111-1111-4111-8111-111111111111';
const id = '22222222-2222-4222-8222-222222222222';
function receipt(value = '19.99', status = 'COMPLETED') {
  return { id: 'PAYPAL1', status: 'COMPLETED', purchase_units: [{ custom_id: id, payments: { captures: [{ id: 'CAPTURE1', status, amount: { currency_code: 'EUR', value } }] } }] };
}
const expected = { id, paypal_id: 'PAYPAL1', cents: 1999, currency: 'EUR' };
function post(action: string, body: object) {
  return paymentRequest(new Request(`https://app.example.invalid/api/public/paypal/${action}`, { method: 'POST', headers: { Authorization: 'Bearer test-buyer', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), action);
}

describe('Server-authoritative PayPal rules', () => {
  it('enables payments in the shared production configuration', async () => {
    const config = await vi.importActual<typeof import('../../public/legacy/plans/payment-config.js')>('../../public/legacy/plans/payment-config.js');
    expect(config.paymentsEnabled()).toBe(true);
  });
  it('quotes all three existing Pro prices and periods', () => {
    expect(['monthly', 'semiannual', 'annual'].map(period => quote(checkoutInput.parse({ kind: 'pro', period, requestId: id })))).toEqual([
      { kind: 'pro', period: 'monthly', months: 1, quantity: 0, cents: 200, pack_gb: 0 },
      { kind: 'pro', period: 'semiannual', months: 6, quantity: 0, cents: 1099, pack_gb: 0 },
      { kind: 'pro', period: 'annual', months: 12, quantity: 0, cents: 1999, pack_gb: 0 },
    ]);
  });
  it('gives every third additional diary free at 2.00 EUR each', () => {
    expect(quote(checkoutInput.parse({ kind: 'extra', quantity: 3, requestId: id })).cents).toBe(400);
    expect(quote(checkoutInput.parse({ kind: 'extra', quantity: 6, requestId: id })).cents).toBe(800);
  });
  it('charges 2,50 €, 5,00 € and 10,00 € for one month of +5, +10 and +20 GB', () => {
    expect([5, 10, 20].map(gb => quote(checkoutInput.parse({ kind: 'storage', gb, requestId: id })))).toEqual([
      { kind: 'storage', period: null, months: 1, quantity: 0, cents: 250, pack_gb: 5 },
      { kind: 'storage', period: null, months: 1, quantity: 0, cents: 500, pack_gb: 10 },
      { kind: 'storage', period: null, months: 1, quantity: 0, cents: 1000, pack_gb: 20 },
    ]);
    expect(checkoutInput.safeParse({ kind: 'storage', gb: 30, requestId: id }).success).toBe(false);
  });
  it('rejects a buyer-supplied amount and out-of-range quantities', () => {
    expect(checkoutInput.safeParse({ kind: 'pro', period: 'annual', requestId: id, cents: 1 }).success).toBe(false);
    expect(checkoutInput.safeParse({ kind: 'extra', quantity: 31, requestId: id }).success).toBe(false);
  });
  it('requires a completed capture for the exact server order and amount', () => {
    expect(verifiedCapture(receipt(), expected)).toBe('CAPTURE1');
    expect(() => verifiedCapture(receipt('0.01'), expected)).toThrow();
    expect(() => verifiedCapture(receipt('19.99', 'PENDING'), expected)).toThrow();
    expect(() => verifiedCapture(receipt(), { ...expected, id: uid })).toThrow();
  });
});

describe('Checkout server flow with isolated services', () => {
  let row: Record<string, unknown> | null;
  let active: boolean;
  let captures: number;
  let applications: number;
  let validAmount: boolean;
  let activePackGb: number;
  let reservationConflict: boolean;
  const calls: { path: string; method: string; requestId: string | null }[] = [];
  beforeEach(() => {
    vi.mocked(paymentsEnabled).mockReturnValue(true);
    row = null; active = false; captures = 0; applications = 0; validAmount = true; activePackGb = 0; reservationConflict = false; calls.length = 0;
    vi.stubEnv('SUPABASE_URL', 'https://payments.example.invalid');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'test-public');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service');
    vi.stubEnv('LOVABLE_API_KEY', 'test-gateway');
    vi.stubEnv('PAYPAL_API_KEY', 'test-connection');
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const req = new Request(input, init);
      const url = new URL(req.url);
      const path = url.pathname;
      calls.push({ path, method: req.method, requestId: req.headers.get('PayPal-Request-Id') });
      if (path.endsWith('/auth/v1/user')) return Response.json({ id: uid, aud: 'authenticated', email: 'buyer@example.invalid' });
      if (path.includes('/paypal/')) {
        if (path.endsWith('/capture')) { captures++; return Response.json(receipt(validAmount ? '19.99' : '0.01')); }
        if (path.endsWith('/PAYPAL1')) return Response.json({ id: 'PAYPAL1', status: 'APPROVED' });
        return Response.json({ id: 'PAYPAL1', status: 'CREATED' });
      }
      if (path.endsWith('/paypal_orders')) {
        if (req.method === 'POST' && reservationConflict) return Response.json({ code: 'P0001', message: 'Tens uma compra de outro pacote por concluir.' }, { status: 400 });
        if (req.method === 'POST') { const body: unknown = await req.json(); if (body && typeof body === 'object' && !Array.isArray(body)) row = { ...body, currency: 'EUR', status: 'created', paypal_id: null }; return new Response(null, { status: 201 }); }
        if (req.method === 'PATCH') { const body: unknown = await req.json(); if (body && typeof body === 'object') row = { ...row, ...body }; return new Response(null, { status: 204 }); }
        if (url.searchParams.get('id')) return row ? Response.json(row) : Response.json({ message: 'not found' }, { status: 406 });
        return Response.json(row ? [row] : []);
      }
      if (path.endsWith('/plan_entitlements')) return Response.json(active || activePackGb ? { pro_until: active ? '2099-01-01T00:00:00Z' : null, extra: 0, storage_pack_bytes: activePackGb * 1073741824, storage_pack_until: activePackGb ? '2099-01-01T00:00:00Z' : null } : null);
      if (path.endsWith('/rpc/apply_paypal_capture')) { applications++; active = true; row = { ...row, status: 'completed', capture_id: 'CAPTURE1' }; return new Response(null, { status: 204 }); }
      throw new Error(`Unexpected isolated request: ${path}`);
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it('blocks new orders while PayPal is paused without calling any service', async () => {
    vi.mocked(paymentsEnabled).mockReturnValue(false);
    expect((await post('create', { kind: 'pro', period: 'annual', requestId: id })).status).toBe(503);
    expect(calls).toHaveLength(0);
    expect(row).toBeNull();
  });
  it('blocks captures while PayPal is paused without activating access', async () => {
    vi.mocked(paymentsEnabled).mockReturnValue(false);
    expect((await post('capture', { requestId: id })).status).toBe(503);
    expect(calls).toHaveLength(0);
    expect(applications).toBe(0);
  });
  it('preserves existing Pro access while PayPal is paused', async () => {
    vi.mocked(paymentsEnabled).mockReturnValue(false);
    active = true;
    const response = await paymentRequest(new Request('https://app.example.invalid/api/public/paypal/state', { headers: { Authorization: 'Bearer test-buyer' } }), 'state');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ plan: 'pro', paymentsEnabled: false, clientId: null });
    expect(calls.some(call => call.path.includes('/paypal/'))).toBe(false);
  });
  it('lets a free account order a storage pack at the server price', async () => {
    expect((await post('create', { kind: 'storage', gb: 10, requestId: id })).status).toBe(200);
    expect(row).toMatchObject({ kind: 'storage', cents: 500, pack_gb: 10, months: 1 });
  });
  it('does not create a payable 10 GB order when another pack reservation is refused', async () => {
    reservationConflict = true;
    expect((await post('create', { kind: 'storage', gb: 10, requestId: id })).status).toBe(409);
    expect(calls.some(call => call.path.includes('/paypal/'))).toBe(false);
    expect(row).toBeNull();
  });
  it('does not charge a pending 5 GB order when a 10 GB pack is already active', async () => {
    expect((await post('create', { kind: 'storage', gb: 5, requestId: id })).status).toBe(200);
    activePackGb = 10;
    expect((await post('capture', { requestId: id })).status).toBe(409);
    expect(captures).toBe(0);
    expect(applications).toBe(0);
    expect(activePackGb).toBe(10);
  });
  it('creates, captures, activates, reads Pro back, and deduplicates capture retries', async () => {
    expect((await post('create', { kind: 'pro', period: 'annual', requestId: id })).status).toBe(200);
    expect(row?.['cents']).toBe(1999);
    expect((await post('capture', { requestId: id })).status).toBe(200);
    expect((await post('capture', { requestId: id })).status).toBe(200);
    expect(captures).toBe(1); expect(applications).toBe(1);
    expect(calls.find(call => call.path.endsWith('/capture'))?.requestId).toBe(`capture-${id}`);
    const response = await paymentRequest(new Request('https://app.example.invalid/api/public/paypal/state', { headers: { Authorization: 'Bearer test-buyer' } }), 'state');
    const data: unknown = await response.json();
    expect(data).toMatchObject({ userId: uid, plan: 'pro', extra: 0 });
  });
  it('does not activate when PayPal confirms the wrong amount', async () => {
    await post('create', { kind: 'pro', period: 'annual', requestId: id });
    validAmount = false;
    expect((await post('capture', { requestId: id })).status).toBe(500);
    expect(applications).toBe(0); expect(active).toBe(false);
  });
  it('refuses extras before Pro is active', async () => {
    expect((await post('create', { kind: 'extra', quantity: 3, requestId: id })).status).toBe(409);
    expect(calls.some(call => call.path.includes('/paypal/'))).toBe(false);
  });
  it('refuses signed-out requests before reading data or calling PayPal', async () => {
    expect((await paymentRequest(new Request('https://app.example.invalid/api/public/paypal/state'), 'state')).status).toBe(401);
    expect(calls).toHaveLength(0);
  });
  it('loads the existing diary configuration when runtime public bindings are absent', async () => {
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    const origins: string[] = [];
    const isolatedFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) => {
      const req = new Request(input, init);
      origins.push(new URL(req.url).origin);
      expect(req.headers.get('apikey')).toBe('sb_publishable_gbULr7zK3CU6jGIDhLrVDg_uZD38tSq');
      expect(req.headers.get('Authorization')).toBe('Bearer test-buyer');
      return isolatedFetch(input, init);
    });
    const response = await paymentRequest(new Request('https://app.example.invalid/api/public/paypal/state', { headers: { Authorization: 'Bearer test-buyer' } }), 'state');
    expect(response.status).toBe(200);
    expect(origins).toEqual(Array(3).fill('https://nxfmcrqorujuppoacshm.supabase.co'));
  });
  it('returns the connector runtime client ID without exposing payment credentials', async () => {
    vi.stubEnv('PAYPAL_CLIENT_ID', 'sandbox-public-client');
    vi.stubEnv('VITE_LOVABLE_CONNECTOR_PAYPAL_CLIENT_ID', '');
    const response = await paymentRequest(new Request('https://app.example.invalid/api/public/paypal/state', { headers: { Authorization: 'Bearer test-buyer' } }), 'state');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ clientId: 'sandbox-public-client' });
  });
  it('accepts the existing public connector field when the unprefixed client ID is absent', async () => {
    vi.stubEnv('PAYPAL_CLIENT_ID', '');
    vi.stubEnv('VITE_LOVABLE_CONNECTOR_PAYPAL_CLIENT_ID', 'sandbox-bundled-client');
    const response = await paymentRequest(new Request('https://app.example.invalid/api/public/paypal/state', { headers: { Authorization: 'Bearer test-buyer' } }), 'state');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ clientId: 'sandbox-bundled-client' });
  });
  it('uses the linked connector client ID instead of a separately saved client ID', async () => {
    vi.stubEnv('PAYPAL_CLIENT_ID', 'old-client');
    vi.stubEnv('VITE_LOVABLE_CONNECTOR_PAYPAL_CLIENT_ID', 'linked-live-client');
    const response = await paymentRequest(new Request('https://app.example.invalid/api/public/paypal/state', { headers: { Authorization: 'Bearer test-buyer' } }), 'state');
    expect(await response.json()).toMatchObject({ clientId: 'linked-live-client', paymentsEnabled: true });
  });
});