// The Android and desktop apps run from a local address and call the published server.
// They send a bearer token (never cookies), so only these local app origins are allowed.
const NATIVE_ORIGIN = /^(https?:\/\/localhost|capacitor:\/\/localhost|http:\/\/127\.0\.0\.1:\d{2,5})$/;

export function isNativeOrigin(origin: string | null): origin is string {
  return !!origin && NATIVE_ORIGIN.test(origin);
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Admin-Session',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export function preflight(request: Request): Response {
  const origin = request.headers.get('Origin');
  if (!isNativeOrigin(origin)) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

export async function withNativeCors(request: Request, run: () => Promise<Response>): Promise<Response> {
  const response = await run();
  const origin = request.headers.get('Origin');
  if (!isNativeOrigin(origin)) return response;
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders(origin))) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
