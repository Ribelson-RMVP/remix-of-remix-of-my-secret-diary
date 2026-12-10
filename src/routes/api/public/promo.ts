import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/public/promo')({
  server: { handlers: {
    POST: async ({ request }) => {
      const { promoRequest } = await import('@/lib/admin.server');
      return promoRequest(request);
    },
  } },
});
