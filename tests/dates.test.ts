import { describe, it, expect } from 'vitest';
import { toDayKey, addDays, dayRange, localDayOf, ttlFor } from '../src/lib/dates';

describe('dates', () => {
  it('runs in Europe/Paris', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Paris');
  });
  it('localDayOf converts UTC to the local day', () => {
    expect(localDayOf('2026-12-06T00:30Z')).toBe('2026-12-06');
    expect(localDayOf('2026-12-05T22:59:00Z')).toBe('2026-12-05');
    expect(localDayOf('2026-12-05T23:00:00Z')).toBe('2026-12-06');
  });
  it('addDays crosses months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29'); // DST change
  });
  it('toDayKey and dayRange', () => {
    expect(toDayKey(new Date(2026, 11, 6, 23, 59))).toBe('2026-12-06');
    expect(dayRange('2026-12-06', 1, 2)).toEqual(['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08']);
  });
  it('ttlFor', () => {
    expect(ttlFor('2026-12-05', '2026-12-06')).toBe(Infinity);
    expect(ttlFor('2026-12-06', '2026-12-06')).toBe(10 * 60_000);
    expect(ttlFor('2026-12-08', '2026-12-06', new Date(2026, 11, 6, 12).getTime())).toBe(6 * 3_600_000);
  });
  it('ttlFor caps a future day at its local midnight', () => {
    const now = new Date(2026, 11, 6, 22, 0).getTime();
    expect(ttlFor('2026-12-07', '2026-12-06', now)).toBe(2 * 3_600_000);
    expect(ttlFor('2026-12-07', '2026-12-06', new Date(2026, 11, 6, 23, 59, 50).getTime())).toBe(60_000);
  });
});
