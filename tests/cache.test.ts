import { describe, it, expect, vi } from 'vitest';
import { cached, peekCache, invalidate } from '../src/lib/cache';
import { memStorage } from './memStorage';

describe('cache', () => {
  it('does not call load when entry is fresh', async () => {
    const s = memStorage();
    const load = vi.fn().mockResolvedValue([1]);
    await cached('k', 60_000, load, s);
    const r = await cached('k', 60_000, load, s);
    expect(load).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ data: [1], stale: false });
    expect(peekCache('k', s)).toEqual([1]);
  });
  it('reloads when expired', async () => {
    const s = memStorage();
    await cached('k', 0, async () => 1, s);
    const r = await cached('k', 0, async () => 2, s);
    expect(r.data).toBe(2);
  });
  it('Infinity ttl survives JSON', async () => {
    const s = memStorage();
    const load = vi.fn().mockResolvedValue('x');
    await cached('k', Infinity, load, s);
    await cached('k', Infinity, load, s);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('returns stale data when load fails', async () => {
    const s = memStorage();
    await cached('k', 0, async () => 'old', s);
    const r = await cached('k', 0, () => Promise.reject(new Error('offline')), s);
    expect(r).toEqual({ data: 'old', stale: true });
  });
  it('rejects when load fails and nothing cached', async () => {
    await expect(cached('k', 0, () => Promise.reject(new Error('x')), memStorage())).rejects.toThrow('x');
  });
  it('peekCache on missing or corrupt entry', () => {
    const s = memStorage();
    s.setItem('cs:k', '{not json');
    expect(peekCache('k', s)).toBeUndefined();
    expect(peekCache('nope', s)).toBeUndefined();
  });
});

describe('invalidate', () => {
  it('forces a reload of matching fresh entries, keeps them as stale fallback', async () => {
    const s = memStorage();
    await cached('espn:top14:2026-12-06', 600_000, async () => 'v1', s);
    await cached('el:E2026', 600_000, async () => 'el', s);
    invalidate((k) => k.startsWith('espn:'), s);
    expect((await cached('espn:top14:2026-12-06', 600_000, async () => 'v2', s)).data).toBe('v2');
    expect((await cached('el:E2026', 600_000, async () => 'nope', s)).data).toBe('el');
    invalidate(() => true, s);
    const r = await cached('espn:top14:2026-12-06', 600_000, () => Promise.reject(new Error('offline')), s);
    expect(r).toEqual({ data: 'v2', stale: true });
  });
});
