import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/public/storage/b2')({
  server: { handlers: {
    POST: async ({ request }) => {
      const { storageRequest } = await import('@/lib/b2.server');
      return storageRequest(request);
    },
  } },
});
