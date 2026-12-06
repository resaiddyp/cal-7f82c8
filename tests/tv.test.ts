import { describe, it, expect } from 'vitest';
import { attachTv, normalize, teamKeys } from '../src/data/tv';
import type { Match, Sport } from '../src/types';
import type { TvProgramme } from '../scripts/xmltv.ts';

const team = (name: string, sport: Sport) => ({ id: name, name, shortName: name, sport, isNational: false });
const m = (id: string, comp: string, sport: Sport, start: string, home: string, away: string): Match => ({
  id, competitionId: comp, sport, start, status: 'scheduled', home: team(home, sport), away: team(away, sport),
});
const p = (start: string, channel: string, text: string): TvProgramme => ({ start, channel, text });

const guide: TvProgramme[] = [
  p('2026-12-06T20:05:00.000Z', 'Canal+', 'Toulon / Bordeaux-Bègles Rugby. Top 14. 11e journée.'),
  p('2026-12-06T20:05:00.000Z', 'Canal+ Live 1', 'Toulon / Bordeaux-Bègles Top 14 - 11e journée'),
  p('2026-12-07T20:00:00.000Z', 'Canal+ Sport', 'Rugby : Top 14 | Toulon / Bordeaux-Bègles'), // rediffusion
  p('2026-12-05T15:25:00.000Z', 'Canal+ Live 2', 'Montpellier / La Rochelle Top 14 - 11e journée'),
  p('2026-12-05T15:30:00.000Z', 'Canal+ Live 3', 'Castres / Lyon Top 14 - 11e journée'),
  p('2026-12-06T18:00:00.000Z', "La Chaîne L'Équipe", 'Basket-ball : Betclic Elite | Pau-Orthez / Paris Basketball French League'),
  p('2026-12-06T01:00:00.000Z', 'beIN SPORTS 1', 'Basket-ball : NBA | Miami Heat / Washington Wizards'),
  p('2026-12-06T13:15:00.000Z', 'Sport en France', 'Basket-ball : La Boulangère Wonderligue | Chartres / Toulouse'),
];

describe('normalize / teamKeys', () => {
  it('normalizes accents and punctuation', () => {
    expect(normalize("Bordeaux-Bègles")).toBe('bordeaux begles');
    expect(teamKeys('Stade Toulousain')).toContain('toulouse');
    expect(teamKeys('Élan Béarnais')).toContain('pau');
    expect(teamKeys('Los Angeles Lakers')).toEqual(['lakers']);
  });
});

describe('attachTv', () => {
  it('finds the live channel, main channel first', () => {
    const [x] = attachTv([m('a', 'top14', 'rugby', '2026-12-06T20:05:00.000Z', 'Toulon', 'Bordeaux Begles')], guide);
    expect(x.tv).toEqual([{ name: 'Canal+', exact: true }, { name: 'Canal+ Live 1', exact: true }]);
  });
  it('ignores a rebroadcast the next day', () => {
    const [x] = attachTv([m('a', 'top14', 'rugby', '2026-12-07T14:00:00.000Z', 'Toulon', 'Bordeaux Begles')], guide);
    expect(x.tv).toBeUndefined();
  });
  it('simultaneous matches each get their own stream', () => {
    const [a, b] = attachTv([
      m('a', 'top14', 'rugby', '2026-12-05T15:30:00.000Z', 'Montpellier', 'La Rochelle'),
      m('b', 'top14', 'rugby', '2026-12-05T15:30:00.000Z', 'Castres Olympique', 'Lyon'),
    ], guide);
    expect(a.tv).toEqual([{ name: 'Canal+ Live 2', exact: true }]);
    expect(b.tv).toEqual([{ name: 'Canal+ Live 3', exact: true }]);
  });
  it('uses aliases (Élan Béarnais = Pau-Orthez)', () => {
    const [x] = attachTv([m('a', 'betclic', 'basketball', '2026-12-06T18:00:00.000Z', 'Élan Béarnais', 'Paris Basketball')], guide);
    expect(x.tv).toEqual([{ name: "La Chaîne L'Équipe", exact: true }]);
  });
  it('NBA game at night', () => {
    const [x] = attachTv([m('a', 'nba', 'basketball', '2026-12-06T00:30:00.000Z', 'Miami Heat', 'Washington Wizards')], guide);
    expect(x.tv?.[0]).toEqual({ name: 'beIN SPORTS 1', exact: true });
  });
  it('does not cross sports (rugby Toulouse vs women basket Toulouse)', () => {
    const [x] = attachTv([m('a', 'top14', 'rugby', '2026-12-06T13:00:00.000Z', 'Stade Toulousain', 'Chartres')], guide);
    expect(x.tv).toBeUndefined();
  });
  it('LoL defaults to Twitch, not exact', () => {
    const [x] = attachTv([m('a', 'lec', 'lol', '2026-12-06T17:00:00.000Z', 'G2 Esports', 'Fnatic')], guide);
    expect(x.tv).toEqual([{ name: 'Twitch', exact: false }]);
  });
  it('keeps an exact source value when the guide has nothing', () => {
    const el = { ...m('a', 'euroleague', 'basketball', '2026-12-10T19:00:00.000Z', 'Real Madrid', 'AS Monaco'), tv: [{ name: 'beIN SPORTS', exact: true }] };
    expect(attachTv([el], guide)[0].tv).toEqual([{ name: 'beIN SPORTS', exact: true }]);
  });
});

describe('Prime Video (NBA)', () => {
  it('adds Prime Video for an announced game, whatever the home/away order', () => {
    const [x] = attachTv([m('a', 'nba', 'basketball', '2027-01-14T19:00:00.000Z', 'New Orleans Pelicans', 'San Antonio Spurs')], []);
    expect(x.tv).toEqual([{ name: 'Prime Video', exact: true }]);
  });
  it('does not add it to the same teams another week, nor to the WNBA', () => {
    const [a, b] = attachTv([
      m('a', 'nba', 'basketball', '2027-03-20T00:00:00.000Z', 'San Antonio Spurs', 'New Orleans Pelicans'),
      m('b', 'wnba', 'basketball', '2027-01-14T19:00:00.000Z', 'San Antonio Spurs', 'New Orleans Pelicans'),
    ], []);
    expect(a.tv).toBeUndefined();
    expect(b.tv).toBeUndefined();
  });
  it('keeps a known broadcaster next to the guide channels', () => {
    const base = m('a', 'nba', 'basketball', '2026-12-06T01:00:00.000Z', 'Washington Wizards', 'Miami Heat');
    const [x] = attachTv([{ ...base, tv: [{ name: 'Prime Video', exact: true }] }], guide);
    expect(x.tv).toEqual([{ name: 'beIN SPORTS 1', exact: true }, { name: 'Prime Video', exact: true }]);
  });
});
