import { describe, it, expect, vi, afterEach } from 'vitest';
import top14 from './fixtures/espn-top14.json';
import nba from './fixtures/espn-nba.json';
import { parseEspnScoreboard, fetchEspnDay } from '../src/providers/espn';
import { COMPETITIONS, competitionById } from '../src/config/competitions';

const T14 = competitionById('top14')!;
const NBA = competitionById('nba')!;

afterEach(() => vi.unstubAllGlobals());

describe('registry', () => {
  it('has unique ids and the expected competitions', () => {
    const ids = COMPETITIONS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['nba', 'euroleague', 'fiba-wc', 'top14', 'six-nations', 'rwc', 'lec', 'lfl', 'worlds'])
      expect(ids).toContain(id);
    expect(competitionById('six-nations')!.national).toBe(true);
  });
});

describe('parseEspnScoreboard', () => {
  it('maps a finished Top 14 match', () => {
    const [m] = parseEspnScoreboard(top14, T14);
    expect(m.home.name).toBe('Stade Toulousain');
    expect(m.away.name).toBe('Racing 92');
    expect(m.homeScore).toBe(29);
    expect(m.awayScore).toBe(12);
    expect(m.status).toBe('final');
    expect(m.sport).toBe('rugby');
    expect(m.competitionId).toBe('top14');
    expect(m.start).toBe('2026-12-05T13:30:00.000Z');
  });
  it('omits scores for scheduled games', () => {
    const [m] = parseEspnScoreboard(nba, NBA);
    expect(m.status).toBe('scheduled');
    expect(m.homeScore).toBeUndefined();
    expect(m.home.name).toBe('Houston Rockets');
  });
  it('team ids are shared across competitions of the same sport', () => {
    const six = competitionById('six-nations')!;
    const a = parseEspnScoreboard(top14, T14)[0].home.id;
    const b = parseEspnScoreboard(top14, six)[0].home.id;
    expect(a).toBe('espn:rugby:25922');
    expect(b).toBe(a);
    expect(parseEspnScoreboard(top14, six)[0].home.isNational).toBe(true);
  });
  it('skips broken events but rejects an unexpected payload', () => {
    expect(parseEspnScoreboard({ events: [{ id: 1 }] }, T14)).toEqual([]);
    expect(parseEspnScoreboard({ events: [] }, T14)).toEqual([]);
    expect(() => parseEspnScoreboard(null, T14)).toThrow();
    expect(() => parseEspnScoreboard({ code: 404 }, T14)).toThrow();
  });
  it('basketball team ids are namespaced per league (ESPN reuses numbers)', () => {
    const ev = (uid: string) => ({ events: [{ id: '1', date: '2026-12-06T19:00Z', status: { type: { state: 'pre' } },
      competitions: [{ competitors: [
        { homeAway: 'home', team: { id: '5', uid, displayName: 'X' } },
        { homeAway: 'away', team: { id: '6', displayName: 'Y' } }] }] }] });
    const nbaId = parseEspnScoreboard(ev('s:40~l:46~t:5'), NBA)[0].home.id;
    const wnbaId = parseEspnScoreboard(ev('s:40~l:59~t:5'), competitionById('wnba')!)[0].home.id;
    expect(nbaId).not.toBe(wnbaId);
    // sans uid : espace de noms de la compétition pour le basket
    expect(parseEspnScoreboard(ev(''), NBA)[0].away.id).toBe('espn:basketball:nba:6');
  });
});

describe('fetchEspnDay', () => {
  it('queries day-1 and day, keeps only local-day games', async () => {
    const ev = (id: string, date: string) => ({
      id, date, status: { type: { state: 'pre', shortDetail: '' } },
      competitions: [{ competitors: [
        { homeAway: 'home', team: { id: '1', displayName: 'A' } },
        { homeAway: 'away', team: { id: '2', displayName: 'B' } }] }],
    });
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(url);
      const body = url.includes('dates=20261205')
        ? { events: [ev('late', '2026-12-06T00:30Z'), ev('early', '2026-12-05T18:00Z')] }
        : { events: [ev('today', '2026-12-06T19:00Z')] };
      return new Response(JSON.stringify(body));
    }));
    const ms = await fetchEspnDay(NBA, '2026-12-06');
    expect(calls.some((u) => u.includes('basketball/nba/scoreboard?dates=20261205'))).toBe(true);
    expect(calls.some((u) => u.includes('dates=20261206'))).toBe(true);
    expect(ms.map((m) => m.id).sort()).toEqual(['espn:late', 'espn:today']);
  });
});

describe('NBA Cup sur Prime Video', () => {
  const ev = (id: string, note: string) => ({
    id, date: '2026-12-09T01:00Z', status: { type: { state: 'pre', shortDetail: '' } },
    competitions: [{ notes: note ? [{ headline: note }] : [], competitors: [
      { homeAway: 'home', team: { id: '1', displayName: 'Boston Celtics', uid: 's:40~l:46~t:2' } },
      { homeAway: 'away', team: { id: '2', displayName: 'Detroit Pistons', uid: 's:40~l:46~t:8' } },
    ] }],
  });
  it('marks NBA Cup knockout games as Prime Video, not group games', () => {
    const nba = competitionById('nba')!;
    const out = parseEspnScoreboard({ events: [ev('1', 'NBA Cup - Semifinals'), ev('2', 'NBA Cup - West Group B'), ev('3', '')] }, nba);
    expect(out.map((x) => x.tv)).toEqual([[{ name: 'Prime Video', exact: true }], undefined, undefined]);
  });
});
