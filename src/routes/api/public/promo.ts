import { createFileRoute } from '@tanstack/react-router';
import { preflight, withNativeCors } from '@/lib/native-cors';

export const Route = createFileRoute('/api/public/promo')({
  server: { handlers: {
    OPTIONS: ({ request }) => preflight(request),
    POST: ({ request }) => withNativeCors(request, async () => {
      const { promoRequest } = await import('@/lib/admin.server');
      return promoRequest(request);
    }),
  } },
});
