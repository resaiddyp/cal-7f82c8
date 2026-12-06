import { describe, it, expect } from 'vitest';
import { parseEuroleagueGames, seasonCode } from '../src/providers/euroleague';
import { competitionById } from '../src/config/competitions';

const EL = competitionById('euroleague')!;
const club = (code: string, name: string) => ({ code, name, abbreviatedName: name, images: { crest: `https://x/${code}.png` } });
const json = {
  data: [
    { identifier: 'E2026_379', played: false, utcDate: '2027-04-16T18:30:00Z',
      local: { club: club('BAR', 'FC Barcelona'), score: 0 }, road: { club: club('PAR', 'Partizan Mozzart Bet Belgrade'), score: 0 } },
    { identifier: 'E2026_10', played: true, utcDate: '2026-10-02T18:00:00Z',
      local: { club: club('ASV', 'LDLC ASVEL Villeurbanne'), score: 81 }, road: { club: club('PAN', 'Panathinaikos'), score: 77 } },
    { identifier: 'broken' },
  ],
};

describe('euroleague', () => {
  it('seasonCode switches in July', () => {
    expect(seasonCode(EL, new Date(2026, 8, 1))).toBe('E2026');
    expect(seasonCode(EL, new Date(2027, 5, 1))).toBe('E2026');
    expect(seasonCode(competitionById('eurocup')!, new Date(2027, 6, 1))).toBe('U2027');
  });
  it('parses scheduled and finished games, skips broken ones', () => {
    const ms = parseEuroleagueGames(json, EL, new Date('2026-12-06T12:00:00Z'));
    expect(ms).toHaveLength(2);
    const [a, b] = ms;
    expect(a.home.name).toBe('FC Barcelona');
    expect(a.away.id).toBe('el:PAR');
    expect(a.start).toBe('2027-04-16T18:30:00.000Z');
    expect(a.status).toBe('scheduled');
    expect(a.homeScore).toBeUndefined();
    expect(b.status).toBe('final');
    expect([b.homeScore, b.awayScore]).toEqual([81, 77]);
  });
  it('rejects an unexpected payload', () => {
    expect(() => parseEuroleagueGames({ status: 'error' }, EL)).toThrow();
  });
  it('marks an unplayed game in progress as live', () => {
    const [a] = parseEuroleagueGames(json, EL, new Date('2027-04-16T19:30:00Z'));
    expect(a.status).toBe('live');
  });
});

describe('euroleague (feeds incrowd format)', () => {
  it('parses home/away + status result', () => {
    const feed = { status: 'success', data: [
      { identifier: 'E2026_1', status: 'result', date: '2026-10-01T18:00:00.000Z',
        home: { code: 'MAD', name: 'Real Madrid', imageUrls: { crest: 'https://x/mad.png' }, score: 90 },
        away: { code: 'OLY', name: 'Olympiacos Piraeus', imageUrls: { crest: 'https://x/oly.png' }, score: 85 },
        broadcasters: [{ name: 'beIN SPORTS', countryCode: 'FR' }, { name: 'DAZN', countryCode: 'ES' }] },
      { identifier: 'E2026_2', status: 'confirmed', date: '2027-01-01T18:00:00.000Z',
        home: { code: 'MAD', name: 'Real Madrid', score: 0 }, away: { code: 'MCO', name: 'AS Monaco', score: 0 } },
    ] };
    const [a, b] = parseEuroleagueGames(feed, EL, new Date('2026-12-06T12:00:00Z'));
    expect(a.status).toBe('final');
    expect([a.homeScore, a.awayScore]).toEqual([90, 85]);
    expect(a.home.logo).toBe('https://x/mad.png');
    expect(a.tv).toEqual([{ name: 'beIN SPORTS', exact: true }]);
    expect(b.status).toBe('scheduled');
    expect(b.away.name).toBe('AS Monaco');
    expect(b.homeScore).toBeUndefined();
  });
});
