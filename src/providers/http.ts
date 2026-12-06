const MAX_PARALLEL = 6;
let running = 0;
const queue: (() => void)[] = [];

async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>((r) => queue.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    queue.shift()?.();
  }
}

async function once(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new HttpError(r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

/**
 * GET JSON, 6 requêtes simultanées au plus.
 * `retries` : certains serveurs (ESPN) omettent parfois l'en-tête CORS, ce qui donne
 * une erreur réseau ; on réessaie alors avec un paramètre unique pour changer de cache.
 */
export async function getJson(url: string, opts: { retries?: number } = {}): Promise<unknown> {
  const retries = opts.retries ?? 0;
  for (let attempt = 0; ; attempt++) {
    const u = attempt === 0 ? url : `${url}${url.includes('?') ? '&' : '?'}_=${Math.random().toString(36).slice(2, 10)}`;
    try {
      return await slot(() => once(u));
    } catch (e) {
      if (e instanceof HttpError || attempt >= retries) throw e;
    }
  }
}

/** Accès défensif aux objets JSON non typés. */
export const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const str = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined;
export const num = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
