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

export function ttlFor(day: DayKey, todayKey: DayKey): number {
  if (day < todayKey) return Infinity;
  if (day === todayKey) return 10 * 60_000;
  return 6 * 3_600_000;
}
