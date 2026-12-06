const PREFIX = 'cs:';

interface Entry<T> {
  /** horodatage d'expiration (ms) ; null = jamais */
  exp: number | null;
  data: T;
}

function store(s?: Storage): Storage | undefined {
  if (s) return s;
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function read<T>(key: string, s?: Storage): Entry<T> | undefined {
  try {
    const raw = store(s)?.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Entry<T>) : undefined;
  } catch {
    return undefined;
  }
}

function write<T>(key: string, e: Entry<T>, s?: Storage) {
  const st = store(s);
  if (!st) return;
  try {
    st.setItem(PREFIX + key, JSON.stringify(e));
  } catch {
    // Quota dépassé : on vide le cache et on réessaie une fois.
    clearCache(st);
    try {
      st.setItem(PREFIX + key, JSON.stringify(e));
    } catch {
      /* tant pis, pas de cache */
    }
  }
}

export function peekCache<T>(key: string, s?: Storage): T | undefined {
  return read<T>(key, s)?.data;
}

const inflight = new Map<string, Promise<unknown>>();

export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  s?: Storage,
): Promise<{ data: T; stale: boolean }> {
  const e = read<T>(key, s);
  if (e && (e.exp === null || e.exp > Date.now())) return { data: e.data, stale: false };
  try {
    const p = (inflight.get(key) as Promise<T> | undefined) ?? load();
    inflight.set(key, p);
    const data = await p.finally(() => inflight.delete(key));
    write(key, { exp: Number.isFinite(ttlMs) ? Date.now() + ttlMs : null, data }, s);
    return { data, stale: false };
  } catch (err) {
    if (e) return { data: e.data, stale: true };
    throw err;
  }
}

export function clearCache(s?: Storage) {
  const st = store(s);
  if (!st) return;
  for (let i = st.length - 1; i >= 0; i--) {
    const k = st.key(i);
    if (k?.startsWith(PREFIX)) st.removeItem(k);
  }
}
