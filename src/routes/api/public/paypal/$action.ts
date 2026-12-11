import { createFileRoute } from '@tanstack/react-router';
import { preflight, withNativeCors } from '@/lib/native-cors';

export const Route = createFileRoute('/api/public/paypal/$action')({
  server: { handlers: {
    OPTIONS: ({ request }) => preflight(request),
    GET: ({ request, params }) => withNativeCors(request, async () => {
      const { paymentRequest } = await import('@/lib/paypal.server');
      return paymentRequest(request, params.action);
    }),
    POST: ({ request, params }) => withNativeCors(request, async () => {
      const { paymentRequest } = await import('@/lib/paypal.server');
      return paymentRequest(request, params.action);
    }),
  } },
});
