import { describe, expect, it } from 'vitest';
import { ADMIN_SESSION_MS, adminInput, extendPro, signAdminSession, verifyAdminSession } from '@/lib/admin-rules';

describe('master admin session', () => {
  const now = Date.UTC(2026, 0, 1);
  it('lasts 30 minutes and then expires', async () => {
    const t = await signAdminSession('s3cret', now);
    expect(await verifyAdminSession('s3cret', t, now + ADMIN_SESSION_MS - 1)).toBe(true);
    expect(await verifyAdminSession('s3cret', t, now + ADMIN_SESSION_MS + 1)).toBe(false);
    expect(ADMIN_SESSION_MS).toBe(30 * 60 * 1000);
  });
  it('rejects forged or altered sessions', async () => {
    const t = await signAdminSession('s3cret', now);
    expect(await verifyAdminSession('other', t, now)).toBe(false);
    const [, sig] = t.split('.');
    expect(await verifyAdminSession('s3cret', `${now + 10 * ADMIN_SESSION_MS}.${sig}`, now)).toBe(false);
  });
});

describe('admin actions', () => {
  it('bonus Pro days stack on remaining Pro time', () => {
    const now = Date.UTC(2026, 0, 1);
    expect(extendPro(null, 7, now)).toBe(new Date(now + 7 * 86400000).toISOString());
    const future = new Date(now + 10 * 86400000).toISOString();
    expect(extendPro(future, 30, now)).toBe(new Date(now + 40 * 86400000).toISOString());
  });
  it('promo codes are stored uppercase and only with safe characters', () => {
    const ok = adminInput.parse({ action: 'createPromo', code: 'amigo50', benefitType: 'pro_days', benefitValue: 30 });
    expect(ok.action === 'createPromo' && ok.code).toBe('AMIGO50');
    expect(adminInput.safeParse({ action: 'createPromo', code: 'a b', benefitType: 'pro_days', benefitValue: 30 }).success).toBe(false);
  });
});
