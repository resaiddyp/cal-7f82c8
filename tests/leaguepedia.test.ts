import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseLeaguepedia } from '../src/providers/leaguepedia';
import { fetchDay } from '../src/providers';
import { competitionById } from '../src/config/competitions';

afterEach(() => vi.unstubAllGlobals());

const LEC = competitionById('lec')!;
const row = (t: Record<string, string>) => ({ title: t });
const json = {
  cargoquery: [
    row({ Team1: 'Turbo Gaming', Team2: 'Lund Esports', Team1Score: '3', Team2Score: '2', Winner: '1', DateTime: '2026-12-01 17:00:00', MatchId: 'X_1', League: 'LoL EMEA Championship' }),
    row({ Team1: 'Fnatic', Team2: 'G2 Esports', Team1Score: '', Team2Score: '', Winner: '', DateTime: '2026-12-08 18:00:00', MatchId: 'X_2', League: 'LoL EMEA Championship' }),
    row({ Team1: 'TBD', Team2: 'G2 Esports', DateTime: '2026-12-09 18:00:00', MatchId: 'X_3', League: 'LoL EMEA Championship' }),
    row({ Team1: 'A', Team2: 'B', DateTime: '2026-12-09 18:00:00', MatchId: 'X_4', League: 'Unknown League' }),
  ],
};

describe('leaguepedia', () => {
  it('parses finished and upcoming series', () => {
    const map = new Map([[LEC.params.league, LEC]]);
    const ms = parseLeaguepedia(json, map, new Date('2026-12-06T12:00:00Z'));
    expect(ms.map((m) => m.id)).toEqual(['lol:X_1', 'lol:X_2', 'lol:X_3']);
    const [a, b, c] = ms;
    expect(a.start).toBe('2026-12-01T17:00:00.000Z');
    expect(a.status).toBe('final');
    expect([a.homeScore, a.awayScore]).toEqual([3, 2]);
    expect(a.home.id).toBe('lol:turbo-gaming');
    expect(a.competitionId).toBe('lec');
    expect(b.status).toBe('scheduled');
    expect(b.homeScore).toBeUndefined();
    expect(c.home.name).toBe('À déterminer');
  });
});

describe('leaguepedia payload', () => {
  it('rejects an unexpected payload', () => {
    expect(() => parseLeaguepedia({ warnings: {} }, new Map())).toThrow();
  });
});

describe('fetchDay', () => {
  it('a failing source does not hide the others', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('lol.fandom.com')) return new Response('oops', { status: 500 });
      if (url.includes('scoreboard?dates=20261206'))
        return new Response(JSON.stringify({ events: [{ id: '9', date: '2026-12-06T19:00Z', status: { type: { state: 'pre' } },
          competitions: [{ competitors: [{ homeAway: 'home', team: { id: '1', displayName: 'Toulouse' } }, { homeAway: 'away', team: { id: '2', displayName: 'Racing' } }] }] }] }));
      return new Response(JSON.stringify({ events: [] }));
    }));
    const r = await fetchDay([competitionById('top14')!, LEC], '2026-12-06');
    expect(r.failed).toEqual(['lec']);
    expect(r.matches.map((m) => m.home.name)).toEqual(['Toulouse']);
  });
});
