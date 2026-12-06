import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { betclicPouleId, matchTeam, mergeFfbb, parisToUtc } from '../scripts/ffbb.ts';

const load = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf-8'));
const lnb = load('lnb-sample.json');
const poule = load('ffbb-poule.json');

const TEAMS = [
  ['135234', 'Bourg-en-Bresse'], ['135235', 'Élan Chalon'], ['135237', 'Dijon'], ['135238', 'Cholet'],
  ['135239', 'Gravelines-Dunkerque'], ['135241', 'Le Mans Sarthe Basket'], ['135242', 'Limoges'],
  ['135243', 'Lyon-Villeurbanne'], ['135245', 'Nanterre'], ['135248', 'Élan Béarnais'], ['135250', 'Strasbourg'],
  ['136264', 'Boulazac Basket Dordogne'], ['137293', 'Chorale Roanne Basket'], ['137296', 'SLUC Nancy Basket'],
  ['141489', 'Paris Basketball'], ['141490', 'Saint-Quentin Basket-Ball'],
].map(([id, name]) => ({ id, name }));

describe('FFBB (Betclic Élite)', () => {
  it('parisToUtc converts Paris local time, winter and summer', () => {
    expect(parisToUtc('2026-12-06T19:00:00')).toBe('2026-12-06T18:00:00');
    expect(parisToUtc('2026-09-25T20:00:00')).toBe('2026-09-25T18:00:00');
  });

  it('matchTeam maps every FFBB club name to its TheSportsDB team', () => {
    const ffbb: Record<string, string> = {
      'J.L. BOURG BASKET ': '135234', 'SEM ELAN CHALON': '135235', 'SASP JDA DIJON BASKET': '135237',
      'CHOLET BASKET': '135238', 'BASKET CLUB MARITIME GRAVELINES - GRAND FORT PHILIPPE': '135239',
      'LE MANS SARTHE BASKET': '135241', 'LIMOGES CSP (SASP)': '135242', 'ASVEL BASKET (SAS)': '135243',
      'JSF NANTERRE': '135245', 'ELAN BEARNAIS PAU LACQ ORTHEZ': '135248', 'SIG STRASBOURG': '135250',
      'BOULAZAC BASKET DORDOGNE PRO': '136264', 'SAOS CHORALE DE ROANNE BASKET': '137293',
      'SASP SLUC NANCY BASKET': '137296', 'PARIS BASKETBALL': '141489', 'SASP - SAINT QUENTIN BASKET BALL': '141490',
    };
    for (const [name, id] of Object.entries(ffbb)) expect(matchTeam(name, TEAMS)?.id, name).toBe(id);
    expect(matchTeam('ORLEANS LOIRET BASKET', TEAMS)).toBeUndefined();
  });

  it('betclicPouleId picks the pro championship, not friendlies', () => {
    expect(betclicPouleId(load('ffbb-search.json'))).toBe('200000003059249');
    expect(betclicPouleId([])).toBeUndefined();
  });

  it('mergeFfbb: official final score wins over a stale TheSportsDB live score', () => {
    const { events } = mergeFfbb(lnb.events, poule);
    const sig = events.find((e) => e.strHomeTeam === 'Strasbourg');
    expect(sig).toMatchObject({ idHomeTeam: '135250', idAwayTeam: '135243', intHomeScore: '87', intAwayScore: '90', strStatus: 'FT' });
    // l'identifiant TheSportsDB est conservé (favoris, cache)
    expect(sig?.idEvent).toBe(lnb.events.find((e: { strHomeTeam: string }) => e.strHomeTeam === 'Strasbourg').idEvent);
    const pau = events.find((e) => e.strHomeTeam === 'Élan Béarnais');
    expect(pau).toMatchObject({ strTimestamp: '2026-12-06T18:00:00', strStatus: 'NS', intHomeScore: null });
    expect(events).toHaveLength(8);
  });

  it('mergeFfbb: FFBB-only match is added, TheSportsDB-only match is kept', () => {
    const tsdbOnly = { ...lnb.events[0], idEvent: '999', idHomeTeam: '135238', idAwayTeam: '135248', strHomeTeam: 'Cholet', strAwayTeam: 'Élan Béarnais', strTimestamp: '2027-05-20T18:00:00' };
    const extra = { ...poule.rencontres[0], id: 'sc_x_42', date_rencontre: '2027-01-10T18:00:00', joue: 0, resultatEquipe1: '', resultatEquipe2: '' };
    const { events } = mergeFfbb([...lnb.events, tsdbOnly], { ...poule, rencontres: [...poule.rencontres, extra] });
    expect(events).toHaveLength(10);
    expect(events.some((e) => e.idEvent === '999')).toBe(true);
    const added = events.find((e) => e.idEvent === 'ffbb-sc_x_42');
    expect(added).toMatchObject({ strTimestamp: '2027-01-10T17:00:00', strStatus: 'NS' });
    expect(added?.strHomeTeamBadge).toBeTruthy(); // logo repris de TheSportsDB
  });

  it('mergeFfbb: official standings with TheSportsDB ids and logos', () => {
    const { standings } = mergeFfbb(lnb.events, poule);
    expect(standings[0]).toMatchObject({ rank: 1, idTeam: '141489', strTeam: 'Paris Basketball', played: 10, won: 9, lost: 1, points: 19, diff: 128 });
    expect(standings[0].strBadge).toBeTruthy();
  });

  it('mergeFfbb: unknown club keeps the FFBB name', () => {
    const odd = { ...poule, classements: [{ ...poule.classements[0], idEngagement: { id: '77', nom: 'ORLEANS LOIRET BASKET' } }] };
    expect(mergeFfbb(lnb.events, odd).standings[0]).toMatchObject({ idTeam: 'ffbb-77', strTeam: 'Orleans Loiret Basket', strBadge: null });
  });
});
