import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/public/admin')({
  server: { handlers: {
    POST: async ({ request }) => {
      const { adminRequest } = await import('@/lib/admin.server');
      return adminRequest(request);
    },
  } },
});
