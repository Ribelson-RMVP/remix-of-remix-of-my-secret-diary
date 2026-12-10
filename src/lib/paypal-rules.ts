import { z } from 'zod';
import { pricing } from '../../public/legacy/plans/pricing.js';

export const checkoutInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('pro'), period: z.enum(['monthly', 'semiannual', 'annual']), requestId: z.uuid() }).strict(),
  z.object({ kind: z.literal('extra'), quantity: z.number().int().min(1).max(pricing.MAX_EXTRA), requestId: z.uuid() }).strict(),
  z.object({ kind: z.literal('storage'), gb: z.union([z.literal(5), z.literal(10), z.literal(20)]), requestId: z.uuid() }).strict(),
]);

export function quote(input: z.infer<typeof checkoutInput>) {
  if (input.kind === 'extra') return { kind: input.kind, quantity: input.quantity, months: 0, period: null, cents: pricing.extraCents(input.quantity), pack_gb: 0 };
  if (input.kind === 'storage') {
    const pack = pricing.storagePack(input.gb);
    if (!pack) throw new Error('Pacote inválido.');
    // One purchase is one month of the pack, without automatic renewal.
    return { kind: input.kind, quantity: 0, months: 1, period: null, cents: pack.cents, pack_gb: pack.gb };
  }
  const s = pricing.SUBSCRIPTIONS.find(item => item.id === input.period);
  if (!s) throw new Error('Período inválido.');
  return { kind: input.kind, quantity: 0, months: s.months, period: input.period, cents: s.cents, pack_gb: 0 };
}

const paypalOrder = z.object({
  id: z.string(), status: z.string(),
  purchase_units: z.array(z.object({
    custom_id: z.string(),
    payments: z.object({ captures: z.array(z.object({
      id: z.string(), status: z.string(),
      amount: z.object({ currency_code: z.string(), value: z.string() }),
    })) }),
  })),
});

export function verifiedCapture(value: unknown, expected: { paypal_id: string; id: string; cents: number; currency: string }) {
  const order = paypalOrder.parse(value);
  const unit = order.purchase_units[0];
  const capture = unit?.payments.captures[0];
  if (order.id !== expected.paypal_id || order.status !== 'COMPLETED' || order.purchase_units.length !== 1 ||
      unit?.custom_id !== expected.id || unit.payments.captures.length !== 1 || !capture ||
      capture.status !== 'COMPLETED' || capture.amount.currency_code !== expected.currency ||
      capture.amount.value !== (expected.cents / 100).toFixed(2)) {
    throw new Error('O pagamento ainda não está confirmado ou o valor não corresponde ao pedido.');
  }
  return capture.id;
}