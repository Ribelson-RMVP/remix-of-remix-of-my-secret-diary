import { describe, expect, it } from 'vitest';
import { addedBytes, b2Endpoint, GB, quotaRefusal, sameDiary, storageInput } from '@/lib/b2-rules';

const d = '11111111-1111-4111-8111-111111111111';
describe('B2 storage rules', () => {
  it('accepts only keys inside a diary folder', () => {
    expect(storageInput.safeParse({ action: 'read', path: `${d}/foto.jpg` }).success).toBe(true);
    expect(storageInput.safeParse({ action: 'read', path: `../${d}/foto.jpg` }).success).toBe(false);
    expect(storageInput.safeParse({ action: 'read', path: `${d}/a/b.jpg` }).success).toBe(false);
  });
  it('refuses deleting files of different diaries in one request', () => {
    expect(sameDiary([`${d}/a.jpg`, `${d}/b.jpg`])).toBe(d);
    expect(sameDiary([`${d}/a.jpg`, '22222222-2222-4222-8222-222222222222/b.jpg'])).toBeNull();
  });
  it('normalises the endpoint', () => {
    expect(b2Endpoint('s3.us-east-005.backblazeb2.com').origin).toBe('https://s3.us-east-005.backblazeb2.com');
    expect(() => b2Endpoint('example.com')).toThrow();
  });
});

describe('storage quota by plan', () => {
  const MB = 1024 * 1024;
  const base = { pro: false, bonusBytes: 0, usedBytes: 0, size: MB, type: 'image/jpeg' };
  it('free plan stops at a fixed 500 MB total', () => {
    expect(quotaRefusal({ ...base, usedBytes: 499 * MB })).toBeNull();
    expect(quotaRefusal({ ...base, usedBytes: 500 * MB })).toMatch(/500 MB/);
  });
  it('pro plan has 2 GB included plus bonus space', () => {
    expect(quotaRefusal({ ...base, pro: true, usedBytes: 2 * GB - 2 * MB })).toBeNull();
    expect(quotaRefusal({ ...base, pro: true, usedBytes: 2 * GB })).not.toBeNull();
    expect(quotaRefusal({ ...base, pro: true, usedBytes: 2 * GB, bonusBytes: 5 * GB })).toBeNull();
  });
  it('a storage pack adds its space only while it is active, on any plan', () => {
    const now = Date.parse('2027-01-10T00:00:00Z');
    const pack = { bonus_storage_bytes: GB, storage_pack_bytes: 20 * GB };
    expect(addedBytes({ ...pack, storage_pack_until: '2027-02-01T00:00:00Z' }, now)).toBe(21 * GB);
    expect(addedBytes({ ...pack, storage_pack_until: '2027-01-01T00:00:00Z' }, now)).toBe(GB);
    expect(addedBytes(null, now)).toBe(0);
    expect(quotaRefusal({ ...base, usedBytes: 600 * MB, bonusBytes: 20 * GB })).toBeNull();
  });
  it('files are limited to 50 MB free and 1 GB with Pro or a storage pack', () => {
    expect(quotaRefusal({ ...base, type: 'video/mp4', size: 51 * MB })).toMatch(/50 MB/);
    expect(quotaRefusal({ ...base, pro: true, type: 'video/mp4', size: GB })).toBeNull();
    expect(quotaRefusal({ ...base, pro: true, type: 'image/jpeg', size: GB + 1 })).toMatch(/1 GB/);
    expect(quotaRefusal({ ...base, bonusBytes: 20 * GB, type: 'application/pdf', size: GB })).toBeNull();
    expect(storageInput.safeParse({ action: 'upload', path: `${d}/a.mp4`, size: GB + 1 }).success).toBe(false);
  });
  it('any file is limited to 50 MB free and 1 GB pro', () => {
    expect(quotaRefusal({ ...base, type: 'application/pdf', size: 50 * MB })).toBeNull();
    expect(quotaRefusal({ ...base, type: 'image/jpeg', size: 51 * MB })).toMatch(/50 MB/);
    expect(quotaRefusal({ ...base, pro: true, type: 'application/pdf', size: GB })).toBeNull();
    expect(quotaRefusal({ ...base, pro: true, type: 'image/png', size: GB + 1 })).toMatch(/1 GB/);
  });
  it('free plan audio is limited to 10 MB', () => {
    expect(quotaRefusal({ ...base, type: 'audio/webm', size: 10 * MB })).toBeNull();
    expect(quotaRefusal({ ...base, type: 'audio/webm', size: 10 * MB + 1 })).toMatch(/10 MB/);
    expect(quotaRefusal({ ...base, pro: true, type: 'audio/webm', size: 100 * MB })).toBeNull();
  });
  it('upload requests must declare the file size', () => {
    expect(storageInput.safeParse({ action: 'upload', path: `${d}/a.jpg` }).success).toBe(false);
    expect(storageInput.safeParse({ action: 'upload', path: `${d}/a.jpg`, size: 10 }).success).toBe(true);
  });
});
