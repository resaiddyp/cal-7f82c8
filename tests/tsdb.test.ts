import { describe, it, expect } from 'vitest';
import round from './fixtures/tsdb-round10.json';
import { parseTsdbEvents } from '../src/providers/tsdb';
import { competitionById } from '../src/config/competitions';

const BE = competitionById('betclic')!;

describe('tsdb (Betclic Élite)', () => {
  it('registry entry', () => {
    expect(BE.sport).toBe('basketball');
    expect(BE.provider).toBe('tsdb');
  });
  it('parses finished, scheduled and live games; skips broken', () => {
    const ms = parseTsdbEvents(round, BE, new Date('2026-12-06T16:00:00Z'));
    expect(ms).toHaveLength(3);
    const [a, b, c] = ms;
    expect([a.home.name, a.away.name, a.homeScore, a.awayScore, a.status]).toEqual(['Saint-Quentin Basket-Ball', 'Nanterre', 77, 113, 'final']);
    expect(a.start).toBe('2026-12-05T17:00:00.000Z');
    expect(a.home.logo).toContain('r2.thesportsdb.com');
    expect(b.start).toBe('2026-12-06T18:00:00.000Z');
    expect(b.status).toBe('scheduled');
    expect(b.homeScore).toBeUndefined();
    expect(b.home.id).toBe('tsdb:134003');
    expect(b.id).toBe('tsdb:2390007');
    expect(c.status).toBe('live');
    expect(c.statusLabel).toBe('Q3');
    expect([c.homeScore, c.awayScore]).toEqual([45, 50]);
  });
  it('a started NS game is shown live', () => {
    const b = parseTsdbEvents(round, BE, new Date('2026-12-06T18:30:00Z'))[1];
    expect(b.status).toBe('live');
  });
  it('rejects an unexpected payload (missing robot file)', () => {
    expect(() => parseTsdbEvents({}, BE)).toThrow();
    expect(() => parseTsdbEvents(null, BE)).toThrow();
  });
});
