import { z } from 'zod';

/** Attachments stored in Backblaze B2 carry this prefix in their saved path. */
export const B2_PREFIX = 'b2:';
const MB = 1024 * 1024;
export const GB = 1024 * MB;
export const MAX_FILE_BYTES = GB;
/** Media limits per plan; text never goes through this path, so it is never blocked. */
export const STORAGE_LIMITS = {
  free: { total: 500 * MB, video: 50 * MB },
  pro: { total: 2 * GB, video: GB },
} as const;

/** Space added on top of the plan: admin or promo bonus, plus a storage pack while it is active. */
export function addedBytes(plan: { bonus_storage_bytes?: number | null; storage_pack_bytes?: number | null; storage_pack_until?: string | null } | null | undefined, now: number) {
  const packOn = Boolean(plan?.storage_pack_until && Date.parse(plan.storage_pack_until) > now);
  return Math.max(0, plan?.bonus_storage_bytes ?? 0) + (packOn ? Math.max(0, plan?.storage_pack_bytes ?? 0) : 0);
}

export type QuotaInput = { pro: boolean; bonusBytes: number; usedBytes: number; size: number; type?: string | undefined };

/** Returns the refusal message, or null when the upload fits the owner's plan. */
export function quotaRefusal({ pro, bonusBytes, usedBytes, size, type }: QuotaInput) {
  // Pro, or any paid space (an active pack or bonus), allows files up to 1 GB.
  const lim = pro || bonusBytes > 0 ? STORAGE_LIMITS.pro : STORAGE_LIMITS.free;
  const big = pro || bonusBytes > 0;
  if (type?.startsWith('video/') && size > lim.video)
    return big ? 'Os vídeos podem ter até 1 GB.' : 'No plano Gratuito os vídeos podem ter até 50 MB. Com o Pro ou um pacote de espaço chegam a 1 GB.';
  if (!big && type?.startsWith('audio/') && size > 10 * MB)
    return 'No plano Gratuito os áudios podem ter até 10 MB. Com o Pro ou um pacote de espaço chegam a 1 GB.';
  if (size > lim.video)
    return big ? 'Os ficheiros podem ter até 1 GB.' : 'No plano Gratuito os ficheiros podem ter até 50 MB. Com o Pro ou um pacote de espaço chegam a 1 GB.';
  if (usedBytes + size > lim.total + Math.max(0, bonusBytes))
    return pro
      ? 'O espaço na nuvem deste diário está cheio. Liberta espaço ou acrescenta um pacote de espaço. O texto continua a ser guardado.'
      : 'Os 500 MB do plano Gratuito estão cheios. Liberta espaço, ativa o Pro ou acrescenta um pacote de espaço. O texto continua a ser guardado.';
  return null;
}

const objectKey = z.string().regex(/^[0-9a-f-]{36}\/[\w.-]{1,200}$/i);

export const storageInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('upload'), path: objectKey, type: z.string().max(200).optional(), size: z.number().int().positive().max(MAX_FILE_BYTES) }),
  z.object({ action: z.literal('read'), path: objectKey }),
  z.object({ action: z.literal('delete'), paths: z.array(objectKey).min(1).max(100) }),
  z.object({ action: z.literal('purge'), diaryId: z.string().uuid() }),
]);
export type StorageInput = z.infer<typeof storageInput>;

/** Every object key starts with the diary it belongs to. */
export function diaryOf(key: string) { return key.split('/')[0] ?? ''; }

export function sameDiary(keys: string[]) {
  const first = diaryOf(keys[0] ?? '');
  return keys.every((k) => diaryOf(k) === first) ? first : null;
}

/** Accepts "s3.<region>.backblazeb2.com" with or without scheme or bucket host. */
export function b2Endpoint(raw: string) {
  const region = raw.match(/s3\.([a-z0-9-]+)\.backblazeb2\.com/i)?.[1];
  if (!region) throw new Error('Endereço B2 inválido.');
  return { region, origin: `https://s3.${region}.backblazeb2.com` };
}
