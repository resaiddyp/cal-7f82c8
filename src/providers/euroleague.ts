import type { Competition } from '../config/competitions';
import type { DayKey, Match, MatchStatus, Team } from '../types';
import { localDayOf } from '../lib/dates';
import { cached } from '../lib/cache';
import { arr, getJson, num, obj, str } from './http';

// flux public utilisé par euroleaguebasketball.net (CORS ouvert, contrairement à api-live.euroleague.net)
const BASE = 'https://feeds.incrowdsports.com/provider/euroleague-feeds/v2/competitions';
const LIVE_WINDOW_MS = 2.5 * 3_600_000;

export function seasonCode(comp: Competition, now: Date): string {
  const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return `${comp.params.code}${y}`;
}

export function elTeam(raw: unknown, comp: Competition): Team | undefined {
  // deux formats : { club: {...} } (api-live) ou club à plat (feeds incrowd)
  const side = obj(raw);
  const c = side.club ? obj(side.club) : side;
  const code = str(c.code);
  const name = str(c.name);
  if (!code || !name) return undefined;
  return {
    id: `el:${code}`,
    name,
    shortName: str(c.abbreviatedName) ?? name,
    logo: str(obj(c.images).crest) ?? str(obj(c.imageUrls).crest),
    sport: comp.sport,
    isNational: false,
  };
}

function frenchBroadcasters(raw: unknown): Match['tv'] {
  const names = arr(raw)
    .map(obj)
    .filter((b) => str(b.countryCode) === 'FR')
    .map((b) => str(b.name))
    .filter((n): n is string => !!n);
  return names.length ? [...new Set(names)].map((name) => ({ name, exact: true })) : undefined;
}

export function parseEuroleagueGames(json: unknown, comp: Competition, now = new Date()): Match[] {
  const games = obj(json).data;
  if (!Array.isArray(games)) throw new Error(`EuroLeague ${comp.id} : réponse inattendue`);
  const out: Match[] = [];
  for (const raw of games) {
    const g = obj(raw);
    const id = str(g.identifier) ?? str(g.id);
    const date = str(g.utcDate) ?? str(g.date);
    const h = g.local ?? g.home;
    const a = g.road ?? g.away;
    const home = elTeam(h, comp);
    const away = elTeam(a, comp);
    if (!id || !date || !home || !away || Number.isNaN(Date.parse(date))) continue;
    const start = new Date(date);
    const st = str(g.status)?.toLowerCase() ?? '';
    const played = g.played === true || st === 'result';
    const elapsed = now.getTime() - start.getTime();
    const status: MatchStatus = played ? 'final'
      : /postpon|cancel/.test(st) ? 'postponed'
      : /play|live|progress/.test(st) || (elapsed >= 0 && elapsed < LIVE_WINDOW_MS) ? 'live'
      : 'scheduled';
    out.push({
      id: `el:${id}`,
      sport: comp.sport,
      competitionId: comp.id,
      start: start.toISOString(),
      status,
      statusLabel: status === 'final' ? 'Terminé' : undefined,
      home,
      away,
      tv: frenchBroadcasters(g.broadcasters),
      homeScore: status === 'final' || status === 'live' ? num(obj(h).score) : undefined,
      awayScore: status === 'final' || status === 'live' ? num(obj(a).score) : undefined,
    });
  }
  return out;
}

async function season(comp: Competition): Promise<Match[]> {
  const code = seasonCode(comp, new Date());
  const { data } = await cached(`el:${code}`, 30 * 60_000, async () =>
    parseEuroleagueGames(await getJson(`${BASE}/${comp.params.code}/seasons/${code}/games?limit=1000`), comp),
  );
  // le statut « en direct » dépend de l'heure : on le recalcule à chaque lecture
  const now = Date.now();
  return data.map((m) => {
    if (m.status === 'final' || m.status === 'postponed') return m;
    const el = now - Date.parse(m.start);
    return { ...m, status: el >= 0 && el < LIVE_WINDOW_MS ? 'live' : 'scheduled' };
  });
}

export async function fetchEuroleagueDay(comp: Competition, day: DayKey): Promise<Match[]> {
  return (await season(comp)).filter((m) => localDayOf(m.start) === day);
}

export async function fetchEuroleagueTeams(comp: Competition): Promise<Team[]> {
  const teams = new Map<string, Team>();
  for (const m of await season(comp)) for (const t of [m.home, m.away]) teams.set(t.id, t);
  return [...teams.values()];
}
