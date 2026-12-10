import { AwsClient } from 'aws4fetch';
import { authenticated, PaymentError } from './paypal.server';
import { addedBytes, b2Endpoint, diaryOf, quotaRefusal, sameDiary, storageInput } from './b2-rules';
import { supabaseAdmin } from '@/integrations/supabase/client.server';

function config() {
  const keyId = process.env['B2_KEY_ID'];
  const secret = process.env['B2_APPLICATION_KEY'];
  const bucket = process.env['B2_BUCKET_NAME'];
  const endpoint = process.env['B2_ENDPOINT'];
  if (!keyId || !secret || !bucket || !endpoint) throw new PaymentError('O armazenamento não está disponível.', 503);
  const { region, origin } = b2Endpoint(endpoint);
  return { aws: new AwsClient({ accessKeyId: keyId, secretAccessKey: secret, service: 's3', region }), base: `${origin}/${bucket}` };
}

/** Asks the bucket for a single entry: tells the administrator whether the storage keys still work. */
export async function storageCheck() {
  try {
    const { aws, base } = config();
    const res = await aws.fetch(`${base}?list-type=2&max-keys=1`, { signal: AbortSignal.timeout(8000) });
    return { configured: true, reachable: res.ok, status: res.status };
  } catch (error) {
    if (error instanceof PaymentError) return { configured: false, reachable: false, status: 0 };
    return { configured: true, reachable: false, status: 0 };
  }
}

const objectUrl = (base: string, key: string) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`;

async function presign(method: 'GET' | 'PUT', key: string, seconds: number, size?: number) {
  const { aws, base } = config();
  const url = new URL(objectUrl(base, key));
  url.searchParams.set('X-Amz-Expires', String(seconds));
  // The signed Content-Length makes B2 refuse a body larger than the size that was counted.
  const headers: Record<string, string> = size ? { 'Content-Length': String(size) } : {};
  const signed = await aws.sign(url.toString(), { method, headers, aws: { signQuery: true, allHeaders: Boolean(size) } });
  return signed.url;
}

async function objectSize(key: string) {
  const { aws, base } = config();
  // One quiet retry: the first call after an idle period sometimes fails transiently.
  let res: Response;
  try {
    res = await aws.fetch(objectUrl(base, key), { method: 'HEAD' });
    if (res.status >= 500) throw new Error(`B2 head [${res.status}]`);
  } catch {
    res = await aws.fetch(objectUrl(base, key), { method: 'HEAD' });
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`B2 head [${res.status}]`);
  return Number(res.headers.get('Content-Length') ?? 0);
}

async function removeKeys(keys: string[]) {
  const { aws, base } = config();
  let bytes = 0, files = 0;
  for (const key of keys) {
    const size = await objectSize(key);
    const res = await aws.fetch(objectUrl(base, key), { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`B2 delete [${res.status}]`);
    if (size !== null) { bytes += size; files += 1; }
  }
  return { bytes, files };
}

async function adjust(userId: string, bytes: number, files: number) {
  const { error } = await supabaseAdmin.rpc('adjust_storage', { p_user: userId, p_bytes: bytes, p_files: files });
  if (error) throw new Error(error.message);
}

/** Space is counted against the diary owner's account pool. */
async function ownerOf(diaryId: string) {
  const { data, error } = await supabaseAdmin.from('members').select('user_id').eq('diary_id', diaryId).eq('role', 'dono').maybeSingle();
  if (error) throw new Error(error.message);
  return data?.user_id ?? null;
}

async function entitlement(userId: string) {
  const [plan, ledger] = await Promise.all([
    supabaseAdmin.from('plan_entitlements').select('pro_until, bonus_storage_bytes, storage_pack_bytes, storage_pack_until, is_suspended').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('user_storage_ledger').select('bytes_used').eq('user_id', userId).maybeSingle(),
  ]);
  if (plan.error) throw new Error(plan.error.message);
  if (ledger.error) throw new Error(ledger.error.message);
  const until = plan.data?.pro_until ? Date.parse(plan.data.pro_until) : 0;
  return { pro: until > Date.now(), bonusBytes: addedBytes(plan.data, Date.now()), suspended: plan.data?.is_suspended ?? false, usedBytes: ledger.data?.bytes_used ?? 0 };
}

/** Lists bucket objects (key and size) under a prefix, or the whole bucket. */
async function listObjects(prefix: string) {
  const { aws, base } = config();
  const out: { key: string; size: number }[] = [];
  let token = '';
  do {
    const url = new URL(base);
    url.searchParams.set('list-type', '2');
    if (prefix) url.searchParams.set('prefix', prefix);
    if (token) url.searchParams.set('continuation-token', token);
    const res = await aws.fetch(url.toString());
    if (!res.ok) throw new Error(`B2 list [${res.status}]`);
    const xml = await res.text();
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const key = m[1]?.match(/<Key>([^<]+)<\/Key>/)?.[1];
      if (key) out.push({ key, size: Number(m[1]?.match(/<Size>(\d+)<\/Size>/)?.[1] ?? 0) });
    }
    token = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1] ?? '';
  } while (token);
  return out;
}
const listDiary = async (diaryId: string) => (await listObjects(`${diaryId}/`)).map((o) => o.key);

/** Older attachments live in the Supabase bucket; the service key removes them after the diary is gone. */
async function purgeSupabaseFolder(folder: string): Promise<number> {
  const bucket = supabaseAdmin.storage.from('diary-files');
  let removed = 0;
  for (;;) {
    const { data, error } = await bucket.list(folder, { limit: 100 });
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    const files = rows.filter((x) => x.id !== null).map((x) => `${folder}/${x.name}`);
    for (const sub of rows.filter((x) => x.id === null)) removed += await purgeSupabaseFolder(`${folder}/${sub.name}`);
    if (files.length) {
      const del = await bucket.remove(files);
      if (del.error) throw new Error(del.error.message);
      removed += files.length;
    }
    if (rows.length < 100 || !files.length) return removed;
  }
}

/** Rebuilds every account's used space from what the bucket really holds; files of deleted diaries are removed. */
export async function recalcStorage() {
  const objects = await listObjects('');
  const [owners, diaries, ledger] = await Promise.all([
    supabaseAdmin.from('members').select('diary_id, user_id').eq('role', 'dono'),
    supabaseAdmin.from('diaries').select('id'),
    supabaseAdmin.from('user_storage_ledger').select('user_id'),
  ]);
  for (const r of [owners, diaries, ledger]) if (r.error) throw new Error(r.error.message);
  const ownerOfDiary = new Map((owners.data ?? []).map((m) => [m.diary_id, m.user_id]));
  const alive = new Set((diaries.data ?? []).map((d) => d.id));
  const totals = new Map<string, { bytes: number; files: number }>();
  for (const l of ledger.data ?? []) totals.set(l.user_id, { bytes: 0, files: 0 });
  const orphans: string[] = [];
  for (const o of objects) {
    const diary = diaryOf(o.key);
    const owner = ownerOfDiary.get(diary);
    if (!alive.has(diary)) { orphans.push(o.key); continue; }
    if (!owner) continue;
    const t = totals.get(owner) ?? { bytes: 0, files: 0 };
    t.bytes += o.size; t.files += 1; totals.set(owner, t);
  }
  const freed = orphans.reduce((n, k) => n + (objects.find((o) => o.key === k)?.size ?? 0), 0);
  if (orphans.length) await removeKeys(orphans);
  const now = new Date().toISOString();
  const rows = [...totals].map(([user_id, t]) => ({ user_id, bytes_used: t.bytes, files_count: t.files, last_calculated_at: now }));
  if (rows.length) {
    const { error } = await supabaseAdmin.from('user_storage_ledger').upsert(rows);
    if (error) throw new Error(error.message);
  }
  return { accounts: rows.length, orphanFiles: orphans.length, freedBytes: freed };
}

export async function storageRequest(request: Request) {
  try {
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    const { client, userId } = await authenticated(request);
    const input = storageInput.parse(await request.json());
    const diaryId = input.action === 'purge' ? input.diaryId : input.action === 'delete' ? sameDiary(input.paths) : diaryOf(input.path);
    if (!diaryId) throw new PaymentError('Os ficheiros pertencem a diários diferentes.', 400);
    const member = await client.from('members').select('role').eq('user_id', userId).eq('diary_id', diaryId).maybeSingle();
    if (member.error) throw new Error(member.error.message);
    const headers = { 'Cache-Control': 'no-store' };
    if (!member.data) {
      // Only files of a diary that no longer exists may be cleaned up by a non-member (after owner deletion).
      const diary = await supabaseAdmin.from('diaries').select('id').eq('id', diaryId).maybeSingle();
      if (diary.error) throw new Error(diary.error.message);
      if (diary.data || (input.action !== 'delete' && input.action !== 'purge')) throw new PaymentError('Não tens acesso a este diário.', 403);
    }
    if (input.action !== 'delete' && input.action !== 'purge' && (await entitlement(userId)).suspended)
      throw new PaymentError('Esta conta está suspensa.', 403);
    if (input.action === 'upload') {
      const owner = (await ownerOf(diaryId)) ?? userId;
      // A retried upload of a file already stored was counted the first time.
      if ((await objectSize(input.path)) === null) {
        const refusal = quotaRefusal({ ...(await entitlement(owner)), size: input.size, type: input.type });
        if (refusal) throw new PaymentError(refusal, 413);
        await adjust(owner, input.size, 1);
      }
      return Response.json({ url: await presign('PUT', input.path, 3600, input.size) }, { headers });
    }
    if (input.action === 'read') return Response.json({ url: await presign('GET', input.path, 3600) }, { headers });
    const keys = input.action === 'delete' ? input.paths : await listDiary(diaryId);
    // After a diary is deleted, its former owner runs the cleanup and gets the space back.
    const owner = (await ownerOf(diaryId)) ?? userId;
    const freed = await removeKeys(keys);
    if (freed.files) await adjust(owner, -freed.bytes, -freed.files);
    // The browser loses storage access once the diary row is gone, so older attachments are removed here.
    const old = input.action === 'purge' && !member.data ? await purgeSupabaseFolder(diaryId) : 0;
    return Response.json({ removed: keys.length + old }, { headers });
  } catch (error) {
    if (error instanceof PaymentError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.name === 'ZodError') return Response.json({ error: 'Pedido inválido.' }, { status: 400 });
    console.error('B2 storage', error);
    return Response.json({ error: 'O armazenamento não respondeu. Tenta novamente.' }, { status: 502 });
  }
}
