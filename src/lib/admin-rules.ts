import { z } from 'zod';

export const ADMIN_SESSION_MS = 30 * 60 * 1000;

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data))));
}

/** Compares two strings in time that does not depend on where they differ. */
export function sameText(a: string, b: string) {
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function signAdminSession(secret: string, now: number) {
  const exp = String(now + ADMIN_SESSION_MS);
  return `${exp}.${await hmac(secret, `admin.${exp}`)}`;
}

export async function verifyAdminSession(secret: string, token: string, now: number) {
  const [exp, sig] = token.split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) <= now || Number(exp) > now + ADMIN_SESSION_MS) return false;
  return sameText(sig, await hmac(secret, `admin.${exp}`));
}

/** The administrator is only the confirmed account whose email is the master email. */
export function isMasterAccount(user: { email?: string | null | undefined; email_confirmed_at?: string | null | undefined }, masterEmail: string) {
  const master = masterEmail.trim().toLowerCase();
  if (!master || !user.email || !user.email_confirmed_at) return false;
  return sameText(user.email.trim().toLowerCase(), master);
}

const uuid = z.string().uuid();
export const adminInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('whoami') }),
  z.object({ action: z.literal('login'), password: z.string().min(1).max(500) }),
  z.object({ action: z.literal('system') }),
  z.object({ action: z.literal('overview') }),
  z.object({ action: z.literal('recalcStorage') }),
  z.object({ action: z.literal('users'), query: z.string().max(200).default(''), page: z.number().int().min(1).max(500).default(1) }),
  z.object({ action: z.literal('setPlan'), userId: uuid, plan: z.enum(['free', 'pro']) }),
  z.object({ action: z.literal('addProDays'), userId: uuid, days: z.number().int().min(1).max(3650) }),
  z.object({ action: z.literal('addStorage'), userId: uuid, gb: z.number().min(-1000).max(1000) }),
  z.object({ action: z.literal('addDiaries'), userId: uuid, count: z.number().int().min(-100).max(100) }),
  z.object({ action: z.literal('suspend'), userId: uuid, suspended: z.boolean() }),
  z.object({ action: z.literal('promos') }),
  z.object({
    action: z.literal('createPromo'),
    code: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_-]+$/).transform((s) => s.toUpperCase()),
    benefitType: z.enum(['discount_percent', 'discount_fixed', 'pro_days', 'bonus_storage']),
    benefitValue: z.number().positive().max(100000),
    maxUses: z.number().int().positive().nullable().default(null),
    expiresAt: z.string().datetime().nullable().default(null),
  }),
  z.object({ action: z.literal('togglePromo'), id: uuid, active: z.boolean() }),
  z.object({ action: z.literal('feedbacks'), status: z.enum(['all', 'pending', 'read', 'resolved', 'archived']).default('all') }),
  z.object({ action: z.literal('setFeedback'), id: uuid, status: z.enum(['pending', 'read', 'resolved', 'archived']) }),
  z.object({ action: z.literal('replyFeedback'), id: uuid, reply: z.string().trim().min(1).max(4000) }),
  z.object({
    action: z.literal('setRelease'),
    version: z.string().trim().regex(/^\d+(\.\d+){0,3}$/),
    downloadUrl: z.string().trim().url().max(1000).refine((u) => u.startsWith('https://'), 'O link tem de começar por https://'),
    notes: z.string().trim().max(2000).default(''),
    force: z.boolean(),
  }),
]);
export type AdminInput = z.infer<typeof adminInput>;

/** Pro time added on top of whatever Pro time is still left. */
export function extendPro(current: string | null, days: number, now: number) {
  const start = Math.max(current ? Date.parse(current) : 0, now);
  return new Date(start + days * 86400000).toISOString();
}
