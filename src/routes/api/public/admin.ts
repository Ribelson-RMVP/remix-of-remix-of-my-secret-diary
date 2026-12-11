import { createFileRoute } from '@tanstack/react-router';
import { preflight, withNativeCors } from '@/lib/native-cors';

export const Route = createFileRoute('/api/public/admin')({
  server: { handlers: {
    OPTIONS: ({ request }) => preflight(request),
    POST: ({ request }) => withNativeCors(request, async () => {
      const { adminRequest } = await import('@/lib/admin.server');
      return adminRequest(request);
    }),
  } },
});
