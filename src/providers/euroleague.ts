import type { Competition } from '../config/competitions';
import type { DayKey, Match, Team } from '../types';
import { localDayOf } from '../lib/dates';
import { cached } from '../lib/cache';
import { arr, getJson, num, obj, str } from './http';

const BASE = 'https://api-live.euroleague.net/v2/competitions';
const LIVE_WINDOW_MS = 2.5 * 3_600_000;

export function seasonCode(comp: Competition, now: Date): string {
  const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return `${comp.params.code}${y}`;
}

function team(raw: unknown, comp: Competition): Team | undefined {
  const c = obj(obj(raw).club);
  const code = str(c.code);
  const name = str(c.name);
  if (!code || !name) return undefined;
  return {
    id: `el:${code}`,
    name,
    shortName: str(c.abbreviatedName) ?? name,
    logo: str(obj(c.images).crest),
    sport: comp.sport,
    isNational: false,
  };
}

export function parseEuroleagueGames(json: unknown, comp: Competition, now = new Date()): Match[] {
  const out: Match[] = [];
  for (const raw of arr(obj(json).data)) {
    const g = obj(raw);
    const id = str(g.identifier) ?? str(g.id);
    const date = str(g.utcDate);
    const home = team(g.local, comp);
    const away = team(g.road, comp);
    if (!id || !date || !home || !away || Number.isNaN(Date.parse(date))) continue;
    const start = new Date(date);
    const played = g.played === true;
    const elapsed = now.getTime() - start.getTime();
    const status = played ? 'final' : elapsed >= 0 && elapsed < LIVE_WINDOW_MS ? 'live' : 'scheduled';
    out.push({
      id: `el:${id}`,
      sport: comp.sport,
      competitionId: comp.id,
      start: start.toISOString(),
      status,
      statusLabel: status === 'final' ? 'Terminé' : undefined,
      home,
      away,
      homeScore: status !== 'scheduled' ? num(obj(g.local).score) : undefined,
      awayScore: status !== 'scheduled' ? num(obj(g.road).score) : undefined,
    });
  }
  return out;
}

async function season(comp: Competition): Promise<Match[]> {
  const code = seasonCode(comp, new Date());
  const { data } = await cached(`el:${code}`, 30 * 60_000, async () =>
    parseEuroleagueGames(await getJson(`${BASE}/${comp.params.code}/seasons/${code}/games`), comp),
  );
  // le statut « en direct » dépend de l'heure : on le recalcule à chaque lecture
  const now = Date.now();
  return data.map((m) => {
    if (m.status === 'final') return m;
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
