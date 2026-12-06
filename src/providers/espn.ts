import type { Competition } from '../config/competitions';
import type { DayKey, Match, MatchStatus, Team } from '../types';
import { addDays, localDayOf, today, ttlFor } from '../lib/dates';
import { cached } from '../lib/cache';
import { arr, getJson, num, obj, str } from './http';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports';
// Sans ces paramètres, certaines réponses ESPN arrivent sans en-tête CORS (constaté le 2026-12-06).
const LOCALE = 'region=fr&lang=fr';

function status(type: Record<string, unknown>): MatchStatus {
  const name = str(type.name) ?? '';
  if (/POSTPONED|CANCELED|CANCELLED|SUSPENDED|DELAYED/.test(name)) return 'postponed';
  switch (str(type.state)) {
    case 'in':
      return 'live';
    case 'post':
      return 'final';
    default:
      return 'scheduled';
  }
}

function team(raw: unknown, comp: Competition): Team | undefined {
  const t = obj(raw);
  const id = str(t.id);
  const name = str(t.displayName) ?? str(t.name);
  if (!id || !name) return undefined;
  const logos = arr(t.logos);
  return {
    id: `espn:${comp.sport}:${id}`,
    name,
    shortName: str(t.shortDisplayName) ?? str(t.abbreviation) ?? name,
    logo: str(t.logo) ?? str(obj(logos[0]).href),
    sport: comp.sport,
    isNational: comp.national,
  };
}

export function parseEspnScoreboard(json: unknown, comp: Competition): Match[] {
  const out: Match[] = [];
  for (const raw of arr(obj(json).events)) {
    const e = obj(raw);
    const id = str(e.id);
    const date = str(e.date);
    const competitors = arr(obj(arr(e.competitions)[0]).competitors).map(obj);
    const h = competitors.find((c) => c.homeAway === 'home');
    const a = competitors.find((c) => c.homeAway === 'away');
    if (!id || !date || !h || !a || Number.isNaN(Date.parse(date))) continue;
    const home = team(h.team, comp);
    const away = team(a.team, comp);
    if (!home || !away) continue;
    const type = obj(obj(e.status).type);
    const st = status(type);
    const scored = st === 'live' || st === 'final';
    out.push({
      id: `espn:${id}`,
      sport: comp.sport,
      competitionId: comp.id,
      start: new Date(date).toISOString(),
      status: st,
      statusLabel: str(type.shortDetail),
      home,
      away,
      homeScore: scored ? num(h.score) : undefined,
      awayScore: scored ? num(a.score) : undefined,
    });
  }
  return out;
}

const espnDate = (k: DayKey) => k.replaceAll('-', '');

async function fetchEspnDate(comp: Competition, day: DayKey): Promise<Match[]> {
  const url = `${BASE}/${comp.params.path}/scoreboard?dates=${espnDate(day)}&${LOCALE}`;
  // jour ESPN (heure US) ≈ jour local - quelques heures : on garde la marge en décalant le TTL d'un jour
  const { data } = await cached(`espn:${comp.id}:${day}`, ttlFor(addDays(day, 1), today()), async () =>
    parseEspnScoreboard(await getJson(url, { retries: 4 }), comp),
  );
  return data;
}

/** Les journées ESPN suivent l'heure américaine : on interroge J-1 et J puis on filtre par jour local. */
export async function fetchEspnDay(comp: Competition, day: DayKey): Promise<Match[]> {
  const [prev, cur] = await Promise.all([fetchEspnDate(comp, addDays(day, -1)), fetchEspnDate(comp, day)]);
  const seen = new Set<string>();
  return [...prev, ...cur].filter((m) => {
    if (seen.has(m.id) || localDayOf(m.start) !== day) return false;
    seen.add(m.id);
    return true;
  });
}

export async function fetchEspnTeams(comp: Competition): Promise<Team[]> {
  const { data } = await cached(`espn-teams:${comp.id}`, 7 * 86_400_000, async () => {
    const json = await getJson(`${BASE}/${comp.params.path}/teams?${LOCALE}`, { retries: 4 });
    const list = arr(obj(arr(obj(arr(obj(json).sports)[0]).leagues)[0]).teams);
    return list.map((t) => team(obj(t).team, comp)).filter((t): t is Team => !!t);
  });
  return data;
}
