import { z } from 'zod';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { authenticated, PaymentError } from './paypal.server';
import { ADMIN_SESSION_MS, adminInput, extendPro, isMasterAccount, sameText, signAdminSession, verifyAdminSession, type AdminInput } from './admin-rules';
import { recalcStorage, storageCheck } from './b2.server';
import { paymentsEnabled } from '../../public/legacy/plans/payment-config.js';
import { addedBytes, GB, STORAGE_LIMITS } from './b2-rules';
import { pricing } from '../../public/legacy/plans/pricing.js';

const noStore = { 'Cache-Control': 'no-store' };
const fail = (error: unknown) => {
  if (error instanceof PaymentError) return Response.json({ error: error.message }, { status: error.status, headers: noStore });
  if (error instanceof Error && error.name === 'ZodError') return Response.json({ error: 'Pedido inválido.' }, { status: 400, headers: noStore });
  console.error('Admin', error);
  return Response.json({ error: 'O serviço não respondeu. Tenta novamente.' }, { status: 502, headers: noStore });
};
function check<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  if (r.data === null || r.data === undefined) throw new Error("Sem dados.");
  return r.data;
}
const run_ = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };

function secrets() {
  const email = process.env['ADMIN_MASTER_EMAIL'], password = process.env['ADMIN_MASTER_PASSWORD'], session = process.env['ADMIN_SESSION_SECRET'];
  if (!email || !password || !session) throw new PaymentError('A Área do Administrador não está configurada.', 503);
  return { email, password, session };
}

async function ensurePlan(userId: string) {
  run_(await supabaseAdmin.from('plan_entitlements').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true }));
  return check(await supabaseAdmin.from('plan_entitlements').select('*').eq('user_id', userId).single());
}

async function allUsers(query: string, page: number) {
  const q = query.trim().toLowerCase();
  if (!q) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 50 });
    if (error) throw new Error(error.message);
    return { users: data.users, more: data.users.length === 50 };
  }
  const found = [];
  for (let p = 1; p <= 40 && found.length < 50; p++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: p, perPage: 1000 });
    if (error) throw new Error(error.message);
    found.push(...data.users.filter((u) => (u.email ?? '').toLowerCase().includes(q)));
    if (data.users.length < 1000) break;
  }
  return { users: found.slice(0, 50), more: false };
}

async function run(input: AdminInput) {
  const now = Date.now();
  switch (input.action) {
    case 'whoami':
    case 'login': throw new PaymentError('Pedido inválido.', 400);
    case 'system': return {
      storage: await storageCheck(),
      payments: { enabled: paymentsEnabled(), configured: Boolean(process.env['LOVABLE_API_KEY'] && process.env['PAYPAL_API_KEY']) },
      plans: {
        freeDiaries: pricing.FREE_DIARIES, proDiaries: pricing.PRO_DIARIES, extraCents: pricing.EXTRA_CENTS,
        subscriptions: pricing.SUBSCRIPTIONS.map((x) => ({ label: x.label, cents: x.cents })),
        packs: pricing.STORAGE_PACKS,
        freeBytes: STORAGE_LIMITS.free.total, proBytes: STORAGE_LIMITS.pro.total,
        freeVideoBytes: STORAGE_LIMITS.free.video, proVideoBytes: STORAGE_LIMITS.pro.video,
      },
      sessionMinutes: ADMIN_SESSION_MS / 60000,
    };
    case 'recalcStorage': return recalcStorage();
    case 'overview': {
      const [plans, diaries, ledger, users, waiting] = await Promise.all([
        supabaseAdmin.from('plan_entitlements').select('pro_until, extra'),
        supabaseAdmin.from('diaries').select('id', { count: 'exact', head: true }),
        supabaseAdmin.from('user_storage_ledger').select('bytes_used'),
        supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1 }),
        supabaseAdmin.from('feedbacks').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      ]);
      const pro = check(plans).filter((p) => p.pro_until && Date.parse(p.pro_until) > now).length;
      if (diaries.error) throw new Error(diaries.error.message);
      if (users.error) throw new Error(users.error.message);
      const total = 'total' in users.data && typeof users.data.total === 'number' ? users.data.total : users.data.users.length;
      const monthly = pricing.SUBSCRIPTIONS[0]?.cents ?? 0;
      return { users: total, pro, free: Math.max(0, total - pro), diaries: diaries.count ?? 0, bytes: check(ledger).reduce((s, r) => s + r.bytes_used, 0), pendingFeedbacks: waiting.count ?? 0, monthlyCents: pro * monthly, yearlyCents: pro * monthly * 12 };
    }
    case 'users': {
      const { users, more } = await allUsers(input.query, input.page);
      const ids = users.map((u) => u.id);
      const [plans, ledger, owned] = await Promise.all([
        supabaseAdmin.from('plan_entitlements').select('*').in('user_id', ids),
        supabaseAdmin.from('user_storage_ledger').select('*').in('user_id', ids),
        supabaseAdmin.from('members').select('user_id').eq('role', 'dono').in('user_id', ids),
      ]);
      const planOf = new Map(check(plans).map((p) => [p.user_id, p]));
      const usedOf = new Map(check(ledger).map((l) => [l.user_id, l.bytes_used]));
      const count = new Map<string, number>();
      for (const m of check(owned)) count.set(m.user_id, (count.get(m.user_id) ?? 0) + 1);
      return { more, users: users.map((u) => {
        const p = planOf.get(u.id);
        const isPro = Boolean(p?.pro_until && Date.parse(p.pro_until) > now);
        const extra = p?.extra ?? 0, bonus = p?.bonus_storage_bytes ?? 0;
        return { id: u.id, email: u.email ?? '', createdAt: u.created_at, plan: isPro ? 'pro' : 'free', proUntil: p?.pro_until ?? null,
          diaries: count.get(u.id) ?? 0, diaryLimit: pricing.diaryLimit(isPro ? 'pro' : 'free', extra), extra,
          bytes: usedOf.get(u.id) ?? 0, quota: (isPro ? STORAGE_LIMITS.pro.total : STORAGE_LIMITS.free.total) + addedBytes(p, now), bonus, suspended: p?.is_suspended ?? false };
      }) };
    }
    case 'setPlan': {
      await ensurePlan(input.userId);
      const pro_until = input.plan === 'pro' ? extendPro(null, 30, now) : new Date(now - 1000).toISOString();
      const cur = await ensurePlan(input.userId);
      const keep = input.plan === 'pro' && cur.pro_until && Date.parse(cur.pro_until) > now;
      if (!keep) run_(await supabaseAdmin.from('plan_entitlements').update({ pro_until }).eq('user_id', input.userId));
      return { ok: true };
    }
    case 'addProDays': {
      const cur = await ensurePlan(input.userId);
      run_(await supabaseAdmin.from('plan_entitlements').update({ pro_until: extendPro(cur.pro_until, input.days, now) }).eq('user_id', input.userId));
      return { ok: true };
    }
    case 'addStorage': {
      const cur = await ensurePlan(input.userId);
      run_(await supabaseAdmin.from('plan_entitlements').update({ bonus_storage_bytes: Math.max(0, cur.bonus_storage_bytes + Math.round(input.gb * GB)) }).eq('user_id', input.userId));
      return { ok: true };
    }
    case 'addDiaries': {
      const cur = await ensurePlan(input.userId);
      run_(await supabaseAdmin.from('plan_entitlements').update({ extra: Math.max(0, cur.extra + input.count) }).eq('user_id', input.userId));
      return { ok: true };
    }
    case 'suspend': {
      await ensurePlan(input.userId);
      run_(await supabaseAdmin.from('plan_entitlements').update({ is_suspended: input.suspended }).eq('user_id', input.userId));
      // Ends active sessions so a suspended account cannot keep using the app.
      const ban = await supabaseAdmin.auth.admin.updateUserById(input.userId, { ban_duration: input.suspended ? '876000h' : 'none' });
      if (ban.error) throw new Error(ban.error.message);
      return { ok: true };
    }
    case 'promos': return { promos: check(await supabaseAdmin.from('promo_codes').select('*').order('created_at', { ascending: false }).limit(200)) };
    case 'createPromo': {
      const r = await supabaseAdmin.from('promo_codes').insert({ code: input.code, benefit_type: input.benefitType, benefit_value: input.benefitValue, max_uses: input.maxUses, expires_at: input.expiresAt });
      if (r.error?.code === '23505') throw new PaymentError('Já existe um código com esse nome.', 409);
      run_(r);
      return { ok: true };
    }
    case 'togglePromo': run_(await supabaseAdmin.from('promo_codes').update({ is_active: input.active }).eq('id', input.id)); return { ok: true };
    case 'feedbacks': {
      let q = supabaseAdmin.from('feedbacks').select('*').order('created_at', { ascending: false }).limit(300);
      q = input.status === 'all' ? q.neq('status', 'archived') : q.eq('status', input.status);
      return { feedbacks: check(await q) };
    }
    case 'replyFeedback':
      run_(await supabaseAdmin.from('feedbacks').update({ admin_reply: input.reply, replied_at: new Date(now).toISOString(), status: 'resolved' }).eq('id', input.id));
      return { ok: true };
    case 'setFeedback': run_(await supabaseAdmin.from('feedbacks').update({ status: input.status }).eq('id', input.id)); return { ok: true };
    case 'setRelease':
      run_(await supabaseAdmin.from('app_release').upsert({ id: 1, version: input.version, download_url: input.downloadUrl, notes: input.notes, force_update: input.force, updated_at: new Date(now).toISOString() }));
      return { ok: true };
  }
}

export async function adminRequest(request: Request) {
  try {
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    const input = adminInput.parse(await request.json());
    // Every signed-in account may ask this; the answer is only about the account that asks.
    if (input.action === 'whoami') {
      const { user } = await authenticated(request);
      return Response.json({ admin: isMasterAccount(user, process.env['ADMIN_MASTER_EMAIL'] ?? '') }, { headers: noStore });
    }
    const cfg = secrets();
    if (input.action === 'login') {
      const { user } = await authenticated(request);
      const ok = isMasterAccount(user, cfg.email) && sameText(input.password, cfg.password);
      if (!ok) { await new Promise((r) => setTimeout(r, 800)); throw new PaymentError('Palavra-passe master incorreta.', 403); }
      const now = Date.now();
      return Response.json({ token: await signAdminSession(cfg.session, now), expiresAt: now + ADMIN_SESSION_MS }, { headers: noStore });
    }
    const token = request.headers.get('X-Admin-Session') ?? '';
    if (!(await verifyAdminSession(cfg.session, token, Date.now()))) throw new PaymentError('A sessão de administrador terminou. Entra novamente.', 401);
    const { user } = await authenticated(request);
    if (!isMasterAccount(user, cfg.email)) throw new PaymentError('Esta conta não tem acesso ao painel.', 403);
    return Response.json(await run(input), { headers: noStore });
  } catch (error) { return fail(error); }
}

const promoInput = z.object({ code: z.string().trim().min(3).max(40) });

export async function promoRequest(request: Request) {
  try {
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    const { userId } = await authenticated(request);
    const { code } = promoInput.parse(await request.json());
    const { data, error } = await supabaseAdmin.rpc('redeem_promo', { p_user: userId, p_code: code });
    if (error) throw new PaymentError(error.message || 'Código inválido.', 400);
    return Response.json({ benefit: data }, { headers: noStore });
  } catch (error) { return fail(error); }
}
