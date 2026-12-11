import { createFileRoute } from '@tanstack/react-router';
import { preflight, withNativeCors } from '@/lib/native-cors';

export const Route = createFileRoute('/api/public/storage/b2')({
  server: { handlers: {
    OPTIONS: ({ request }) => preflight(request),
    POST: ({ request }) => withNativeCors(request, async () => {
      const { storageRequest } = await import('@/lib/b2.server');
      return storageRequest(request);
    }),
  } },
});
