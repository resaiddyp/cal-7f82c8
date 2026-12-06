import { describe, it, expect } from 'vitest';
import nba from './fixtures/espn-standings-nba.json';
import top14 from './fixtures/espn-standings-top14.json';
import el from './fixtures/el-standings.json';
import { competitionById } from '../src/config/competitions';
import { computeStandings, hasStandings, parseElStandings, parseEspnStandings, parseLnbStandings } from '../src/data/standings';
import type { Match } from '../src/types';

const comp = (id: string) => competitionById(id)!;

describe('parseEspnStandings', () => {
  it('NBA: one table per conference, sorted by seed, with the scoreboard team ids', () => {
    const s = parseEspnStandings(nba, comp('nba'));
    expect(s.kind).toBe('basket');
    expect(s.groups.map((g) => g.name)).toEqual(['Conférence Est', 'Conférence Ouest']);
    expect(s.groups[0].rows).toHaveLength(15);
    expect(s.groups[0].rows[0]).toMatchObject({ rank: 1, won: 18, lost: 6, played: 24, pct: '.750' });
    expect(s.groups[0].rows[0].team).toMatchObject({ id: 'espn:basketball:l46:20', name: 'Philadelphia 76ers' });
    expect(s.groups[1].rows[0].team.name).toBe('San Antonio Spurs');
    expect(s.groups[0].rows.map((r) => r.rank)).toEqual([...Array(15)].map((_, i) => i + 1));
  });
  it('Top 14: points, draws and point difference', () => {
    const s = parseEspnStandings(top14, comp('top14'));
    expect(s.kind).toBe('rugby');
    expect(s.groups).toHaveLength(1);
    expect(s.groups[0].rows[0]).toMatchObject({
      rank: 1, played: 11, won: 8, drawn: 0, lost: 3, points: 37, diff: '+128',
      team: { id: 'espn:rugby:270567', name: 'Pau' },
    });
  });
  it('throws on an unexpected payload', () => {
    expect(() => parseEspnStandings({}, comp('nba'))).toThrow();
  });
});

describe('parseElStandings', () => {
  it('EuroLeague: official ranking with club ids from the games feed', () => {
    const s = parseElStandings(el, comp('euroleague'));
    expect(s.groups[0].rows).toHaveLength(20);
    expect(s.groups[0].rows[0]).toMatchObject({
      rank: 1, played: 13, won: 10, lost: 3, diff: '+104', team: { id: 'el:PAM', name: 'Valencia Basket' },
    });
  });
});

describe('computeStandings (Betclic Élite)', () => {
  const t = (id: string) => ({ id, name: id, shortName: id, sport: 'basketball' as const, isNational: false });
  const g = (h: string, a: string, hs?: number, as?: number): Match => ({
    id: `${h}${a}`, sport: 'basketball', competitionId: 'betclic', start: '2026-11-01T18:00:00.000Z',
    status: hs === undefined ? 'scheduled' : 'final', home: t(h), away: t(a), homeScore: hs, awayScore: as,
  });
  it('ranks by wins then point difference, ignoring unplayed games', () => {
    const s = computeStandings([g('A', 'B', 80, 70), g('C', 'A', 60, 90), g('C', 'B', 85, 84), g('B', 'C')], comp('betclic'));
    expect(s.groups[0].rows.map((r) => [r.rank, r.team.id, r.won, r.lost, r.diff])).toEqual([
      [1, 'A', 2, 0, '+40'],
      [2, 'C', 1, 1, '-29'],
      [3, 'B', 0, 2, '-11'],
    ]);
  });
});

describe('parseLnbStandings (classement officiel FFBB)', () => {
  it('keeps the official order and uses the TheSportsDB team ids', () => {
    const s = parseLnbStandings([
      { rank: 2, idTeam: '135245', strTeam: 'Nanterre', strBadge: null, played: 10, won: 8, lost: 2, points: 18, diff: 122 },
      { rank: 1, idTeam: '141489', strTeam: 'Paris Basketball', strBadge: 'https://x/p.png', played: 10, won: 9, lost: 1, points: 19, diff: 128 },
      { rank: 16, idTeam: 'ffbb-77', strTeam: 'Orleans', strBadge: null, played: 10, won: 0, lost: 10, points: 10, diff: -150 },
    ], comp('betclic'));
    expect(s.computed).toBeUndefined();
    expect(s.groups[0].rows.map((r) => [r.rank, r.team.id, r.won, r.lost, r.diff, r.pct])).toEqual([
      [1, 'tsdb:141489', 9, 1, '+128', '.900'],
      [2, 'tsdb:135245', 8, 2, '+122', '.800'],
      [16, 'tsdb:ffbb-77', 0, 10, '-150', '.000'],
    ]);
    expect(s.groups[0].rows[0].team.logo).toBe('https://x/p.png');
    expect(s.groups[0].rows[0].points).toBe(19);
  });
  it('computed standings are flagged', () => {
    expect(computeStandings([], comp('betclic')).computed).toBe(true);
  });
});

describe('hasStandings', () => {
  it('only for league competitions with a source', () => {
    expect(['nba', 'top14', 'euroleague', 'betclic'].every((id) => hasStandings(comp(id)))).toBe(true);
    expect(['lec', 'eurocup', 'fiba-wc', 'tests', 'rwc'].some((id) => hasStandings(comp(id)))).toBe(false);
  });
});
