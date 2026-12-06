import { describe, it, expect, vi, afterEach } from 'vitest';
import { getJson } from '../src/providers/http';

afterEach(() => vi.unstubAllGlobals());

describe('getJson', () => {
  it('retries network/CORS failures with a cache-busting param', async () => {
    const urls: string[] = [];
    let n = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url);
      if (n++ < 2) throw new TypeError('Failed to fetch');
      return new Response('{"ok":1}');
    }));
    expect(await getJson('https://x/a?b=1', { retries: 3 })).toEqual({ ok: 1 });
    expect(urls[0]).toBe('https://x/a?b=1');
    expect(urls[1]).toMatch(/^https:\/\/x\/a\?b=1&_=\w+$/);
    expect(urls[2]).not.toBe(urls[1]);
  });
  it('gives up after the retries and does not retry HTTP errors', async () => {
    const f = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    vi.stubGlobal('fetch', f);
    await expect(getJson('https://x/a', { retries: 2 })).rejects.toThrow('Failed to fetch');
    expect(f).toHaveBeenCalledTimes(3);
    const g = vi.fn(async () => new Response('', { status: 404 }));
    vi.stubGlobal('fetch', g);
    await expect(getJson('https://x/a', { retries: 2 })).rejects.toThrow('HTTP 404');
    expect(g).toHaveBeenCalledTimes(1);
  });
});
