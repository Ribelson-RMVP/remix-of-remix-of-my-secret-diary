import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/public/paypal/$action')({
  server: { handlers: {
    GET: async ({ request, params }) => {
      const { paymentRequest } = await import('@/lib/paypal.server');
      return paymentRequest(request, params.action);
    },
    POST: async ({ request, params }) => {
      const { paymentRequest } = await import('@/lib/paypal.server');
      return paymentRequest(request, params.action);
    },
  } },
});