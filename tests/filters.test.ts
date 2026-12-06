import { describe, it, expect } from 'vitest';
import { filterMatches, groupByCompetition, isEnabled } from '../src/data/filters';
import { competitionById } from '../src/config/competitions';
import type { Match, Team } from '../src/types';

const t = (id: string, sport: Team['sport'] = 'rugby'): Team => ({ id, name: id, shortName: id, sport, isNational: false });
const m = (id: string, comp: string, start: string, home: string, away: string, sport: Team['sport'] = 'rugby'): Match => ({
  id, sport, competitionId: comp, start, status: 'scheduled', home: t(home, sport), away: t(away, sport),
});

const ms = [
  m('3', 'top14', '2026-12-06T20:00:00Z', 'tls', 'rac'),
  m('1', 'nba', '2026-12-06T01:00:00Z', 'bos', 'det', 'basketball'),
  m('2', 'six-nations', '2026-12-06T15:00:00Z', 'fra', 'eng'),
  m('4', 'lec', '2026-12-06T17:00:00Z', 'g2', 'fnc', 'lol'),
];
const all = { sports: [], competitions: [], favoritesOnly: false, favorites: {} };

describe('filters', () => {
  it('sorts chronologically when no filter', () => {
    expect(filterMatches(ms, all).map((x) => x.id)).toEqual(['1', '2', '4', '3']);
  });
  it('filters by sport (empty = all)', () => {
    expect(filterMatches(ms, { ...all, sports: ['rugby'] }).map((x) => x.id)).toEqual(['2', '3']);
  });
  it('favoritesOnly keeps home or away favorites', () => {
    const favorites = { rac: t('rac'), g2: t('g2', 'lol') };
    expect(filterMatches(ms, { ...all, favoritesOnly: true, favorites }).map((x) => x.id)).toEqual(['4', '3']);
  });
  it('competition filter applies per sport', () => {
    // Rugby + Basket, seul le Top 14 coché : Top 14 + tout le basket
    expect(filterMatches(ms, { ...all, sports: ['rugby', 'basketball'], competitions: ['top14'] }).map((x) => x.id)).toEqual(['1', '3']);
    // + NBA coché : Top 14 + NBA
    expect(filterMatches(ms, { ...all, sports: ['rugby', 'basketball'], competitions: ['top14', 'nba'] }).map((x) => x.id)).toEqual(['1', '3']);
    // championnat coché d'un sport non sélectionné : ignoré
    expect(filterMatches(ms, { ...all, sports: ['lol'], competitions: ['top14'] }).map((x) => x.id)).toEqual(['4']);
    // aucun sport sélectionné : les championnats cochés restent sans effet
    expect(filterMatches(ms, { ...all, competitions: ['top14'] })).toHaveLength(4);
  });
  it('groups in registry order', () => {
    const g = groupByCompetition(filterMatches(ms, all));
    expect(g.map((x) => x.competition.id)).toEqual(['nba', 'top14', 'six-nations', 'lec']);
  });
  it('isEnabled falls back to defaultEnabled', () => {
    expect(isEnabled(competitionById('nba')!, {})).toBe(true);
    expect(isEnabled(competitionById('ncaam')!, {})).toBe(false);
    expect(isEnabled(competitionById('nba')!, { nba: false })).toBe(false);
  });
});
