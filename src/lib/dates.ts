import type { DayKey } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Midi local du jour : évite les surprises liées aux changements d'heure. */
export function fromDayKey(k: DayKey): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(k: DayKey, n: number): DayKey {
  const d = fromDayKey(k);
  d.setDate(d.getDate() + n);
  return toDayKey(d);
}

export function dayRange(center: DayKey, before: number, after: number): DayKey[] {
  const out: DayKey[] = [];
  for (let i = -before; i <= after; i++) out.push(addDays(center, i));
  return out;
}

export function localDayOf(isoUtc: string): DayKey {
  return toDayKey(new Date(isoUtc));
}

export const today = (): DayKey => toDayKey(new Date());

/**
 * Durée de vie du cache d'un jour : passé = permanent, aujourd'hui = 10 min,
 * futur = 6 h, sans jamais dépasser le début (minuit local) de ce jour, avec 1 min minimum.
 */
export function ttlFor(day: DayKey, todayKey: DayKey, now = Date.now()): number {
  if (day < todayKey) return Infinity;
  if (day === todayKey) return 10 * 60_000;
  const midnight = fromDayKey(day);
  midnight.setHours(0, 0, 0, 0);
  return Math.max(60_000, Math.min(6 * 3_600_000, midnight.getTime() - now));
}
