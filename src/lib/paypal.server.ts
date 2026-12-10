import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import { checkoutInput, quote, verifiedCapture } from './paypal-rules';
import { paymentsEnabled, paymentPausedMessage } from '../../public/legacy/plans/payment-config.js';

export class PaymentError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function paypal(path: string, init: RequestInit = {}) {
  const key = process.env['LOVABLE_API_KEY'];
  const connection = process.env['PAYPAL_API_KEY'];
  if (!key || !connection) throw new PaymentError('A ligação PayPal não está disponível.', 503);
  const response = await fetch(`https://connector-gateway.lovable.dev/paypal${path}`, {
    ...init,
    headers: { ...Object.fromEntries(new Headers(init.headers)), Authorization: `Bearer ${key}`, 'X-Connection-Api-Key': connection, 'Content-Type': 'application/json', Accept: 'application/json' },
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(`PayPal [${response.status}]: ${body}`);
    throw new PaymentError(`PayPal [${response.status}]: ${body}`, response.status);
  }
  const result: unknown = await response.json();
  return result;
}

export async function authenticated(request: Request) {
  // Public configuration is bundled too: previews may lack these runtime bindings.
  // These are the same public values used by the imported diary, never an admin key.
  const url = process.env['SUPABASE_URL'] || import.meta.env['VITE_SUPABASE_URL'] || 'https://nxfmcrqorujuppoacshm.supabase.co';
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'] || import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] || 'sb_publishable_gbULr7zK3CU6jGIDhLrVDg_uZD38tSq';
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new PaymentError('Inicia sessão para continuar.', 401);
  if (!url || !key) throw new PaymentError('O serviço não está disponível.', 503);
  const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new PaymentError('A sessão expirou. Inicia sessão novamente.', 401);
  return { client, userId: data.user.id, user: data.user };
}

export async function paymentRequest(request: Request, action: string) {
  try {
    if (request.method === 'POST' && ['create', 'capture'].includes(action) && !paymentsEnabled()) {
      throw new PaymentError(paymentPausedMessage, 503);
    }
    const { client, userId } = await authenticated(request);
    if (request.method === 'GET' && action === 'state') {
      const [plan, orders] = await Promise.all([
        client.from('plan_entitlements').select('pro_until,extra,storage_pack_bytes,storage_pack_until').eq('user_id', userId).maybeSingle(),
        client.from('paypal_orders').select('id,kind,period,cents,status,paypal_id,pack_gb,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(10),
      ]);
      if (plan.error) throw new Error(plan.error.message);
      if (orders.error) throw new Error(orders.error.message);
      const active = Boolean(plan.data?.pro_until && Date.parse(plan.data.pro_until) > Date.now());
      const packOn = Boolean(plan.data?.storage_pack_until && Date.parse(plan.data.storage_pack_until) > Date.now());
      const clientId = paymentsEnabled() ? process.env['VITE_LOVABLE_CONNECTOR_PAYPAL_CLIENT_ID'] || import.meta.env['VITE_LOVABLE_CONNECTOR_PAYPAL_CLIENT_ID'] || process.env['PAYPAL_CLIENT_ID'] || null : null;
      return Response.json({ userId, plan: active ? 'pro' : 'free', extra: plan.data?.extra ?? 0, until: plan.data?.pro_until ?? null, packGb: packOn ? Math.round((plan.data?.storage_pack_bytes ?? 0) / 1073741824) : 0, packUntil: packOn ? plan.data?.storage_pack_until ?? null : null, orders: orders.data, clientId, paymentsEnabled: paymentsEnabled() }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (request.method !== 'POST' || !['create', 'capture'].includes(action)) return new Response(null, { status: 404 });
    const raw: unknown = await request.json();
    // Identity is verified above; privileged operations are restricted to this user's order.
    const { supabaseAdmin: admin } = await import('@/integrations/supabase/client.server');
    if (action === 'create') {
      const input = checkoutInput.parse(raw);
      const q = quote(input);
      if (q.kind === 'extra') {
        const plan = await client.from('plan_entitlements').select('pro_until').eq('user_id', userId).maybeSingle();
        if (plan.error) throw new Error(plan.error.message);
        if (!plan.data?.pro_until || Date.parse(plan.data.pro_until) <= Date.now()) throw new PaymentError('Ativa o Pro antes de comprar diários adicionais.', 409);
      }
      if (q.kind === 'storage') {
        const plan = await client.from('plan_entitlements').select('storage_pack_bytes,storage_pack_until').eq('user_id', userId).maybeSingle();
        if (plan.error) throw new Error(plan.error.message);
        const on = Boolean(plan.data?.storage_pack_until && Date.parse(plan.data.storage_pack_until) > Date.now());
        // A different pack would replace the month already paid for.
        if (on && plan.data?.storage_pack_bytes !== q.pack_gb * 1073741824) throw new PaymentError('Já tens outro pacote de espaço ativo. Podes renová-lo, ou escolher outro quando terminar.', 409);
      }
      const inserted = await admin.from('paypal_orders').upsert({ id: input.requestId, user_id: userId, ...q }, { onConflict: 'id', ignoreDuplicates: true });
      if (inserted.error) throw new PaymentError(inserted.error.message, inserted.error.code === 'P0001' ? 409 : 500);
      const stored = await client.from('paypal_orders').select('*').eq('id', input.requestId).eq('user_id', userId).single();
      if (stored.error || !stored.data) throw new PaymentError('Pedido não encontrado nesta conta.', 404);
      const order = stored.data;
      if (order.kind !== q.kind || order.cents !== q.cents || order.quantity !== q.quantity || order.period !== q.period || order.pack_gb !== q.pack_gb) throw new PaymentError('Este pedido já tem outra seleção.', 409);
      if (order.status === 'completed') throw new PaymentError('Este pedido já foi pago.', 409);
      if (order.paypal_id) return Response.json({ orderId: order.paypal_id, requestId: order.id }, { headers: { 'Cache-Control': 'no-store' } });
      const created = z.object({ id: z.string().regex(/^[A-Z0-9]+$/) }).parse(await paypal('/v2/checkout/orders', {
        method: 'POST', headers: { 'PayPal-Request-Id': order.id },
        body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [{ custom_id: order.id, description: q.kind === 'pro' ? `My Secret Diary Pro — ${q.months} meses, sem renovação automática` : q.kind === 'storage' ? `My Secret Diary — +${q.pack_gb} GB de espaço por 1 mês, sem renovação automática` : `My Secret Diary — ${q.quantity} diários adicionais`, amount: { currency_code: 'EUR', value: (q.cents / 100).toFixed(2) } }] }),
      }));
      const saved = await admin.from('paypal_orders').update({ paypal_id: created.id }).eq('id', order.id).eq('user_id', userId);
      if (saved.error) throw new Error(saved.error.message);
      return Response.json({ orderId: created.id, requestId: order.id }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const { requestId } = z.object({ requestId: z.uuid() }).strict().parse(raw);
    const stored = await client.from('paypal_orders').select('*').eq('id', requestId).eq('user_id', userId).single();
    if (stored.error || !stored.data?.paypal_id) throw new PaymentError('Pedido não encontrado nesta conta.', 404);
    const order = stored.data;
    const paypalId = order.paypal_id;
    if (!paypalId || !/^[A-Z0-9]+$/.test(paypalId)) throw new PaymentError('Pedido PayPal inválido.', 400);
    if (order.status === 'completed') return Response.json({ completed: true }, { headers: { 'Cache-Control': 'no-store' } });
    if (order.kind === 'storage') {
      const plan = await client.from('plan_entitlements').select('storage_pack_bytes,storage_pack_until').eq('user_id', userId).maybeSingle();
      if (plan.error) throw new Error(plan.error.message);
      if (plan.data?.storage_pack_until && Date.parse(plan.data.storage_pack_until) > Date.now() && plan.data.storage_pack_bytes !== order.pack_gb * 1073741824) {
        throw new PaymentError('Já tens outro pacote de espaço ativo. Este pedido não será cobrado; renova o pacote atual ou espera que termine.', 409);
      }
    }
    let result = await paypal(`/v2/checkout/orders/${paypalId}`);
    const status = z.object({ status: z.string() }).parse(result).status;
    if (status === 'APPROVED') result = await paypal(`/v2/checkout/orders/${paypalId}/capture`, { method: 'POST', headers: { 'PayPal-Request-Id': `capture-${order.id}` }, body: '{}' });
    else if (status !== 'COMPLETED') throw new PaymentError('O pagamento ainda não foi aprovado no PayPal. Nada foi ativado.', 409);
    const captureId = verifiedCapture(result, { ...order, paypal_id: paypalId });
    const applied = await admin.rpc('apply_paypal_capture', { p_order: order.id, p_capture: captureId });
    if (applied.error) throw new Error(`Pagamento confirmado, mas a ativação precisa de nova verificação: ${applied.error.message}`);
    return Response.json({ completed: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Não foi possível verificar o pagamento.';
    return Response.json({ error: message }, { status: error instanceof PaymentError ? error.status : error instanceof z.ZodError ? 400 : 500, headers: { 'Cache-Control': 'no-store' } });
  }
}