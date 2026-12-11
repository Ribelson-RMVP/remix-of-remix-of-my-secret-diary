import { describe, expect, it } from 'vitest';
import { isNativeOrigin, preflight, withNativeCors } from '@/lib/native-cors';

describe('native app access to the server', () => {
  it('allows only the Android and desktop app origins', () => {
    expect(isNativeOrigin('https://localhost')).toBe(true);
    expect(isNativeOrigin('capacitor://localhost')).toBe(true);
    expect(isNativeOrigin('http://127.0.0.1:23456')).toBe(true);
    expect(isNativeOrigin('https://evil.example')).toBe(false);
    expect(isNativeOrigin(null)).toBe(false);
  });
  it('rejects preflight from other sites and adds headers for the app', async () => {
    expect(preflight(new Request('https://a.test', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } })).status).toBe(403);
    const r = await withNativeCors(new Request('https://a.test', { headers: { Origin: 'https://localhost' } }), async () => Response.json({ ok: true }));
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('https://localhost');
  });
});
