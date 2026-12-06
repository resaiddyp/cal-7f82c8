import type { Competition } from '../config/competitions';
import type { DayKey, Match, MatchStatus, Team } from '../types';
import { localDayOf, today } from '../lib/dates';
import { cached } from '../lib/cache';
import { getJson, num, obj, str } from './http';

/**
 * Betclic Élite via TheSportsDB (clé publique de test « 123 »).
 * Le calendrier complet (fusionné avec les résultats et le classement officiels FFBB) est préparé
 * par le robot (public/data/lnb.json, toutes les 6 h) ;
 * la journée en cours est relue en direct pour les scores.
 */
const API = 'https://www.thesportsdb.com/api/v1/json/123';
const LIVE_WINDOW_MS = 2.5 * 3_600_000;

export function tsdbTeam(id: unknown, name: unknown, badge: unknown, comp: Competition): Team | undefined {
  const i = str(id);
  const n = str(name);
  if (!i || !n) return undefined;
  return { id: `tsdb:${i}`, name: n, shortName: n, logo: str(badge) ?? undefined, sport: comp.sport, isNational: comp.national };
}

function status(raw: string, start: number, now: number): MatchStatus {
  const s = raw.toUpperCase();
  if (['FT', 'AOT', 'AET', 'AWD', 'WO'].includes(s)) return 'final';
  if (['PST', 'CANC', 'ABD', 'SUSP', 'INT'].includes(s)) return 'postponed';
  if (s === '' || s === 'NS' || s === 'TBD' || s === 'NOT STARTED') {
    const el = now - start;
    return el >= 0 && el < LIVE_WINDOW_MS ? 'live' : 'scheduled';
  }
  return 'live'; // Q1…Q4, HT, OT…
}

export function parseTsdbEvents(json: unknown, comp: Competition, now = new Date()): Match[] {
  const events = obj(json).events;
  if (!Array.isArray(events)) throw new Error('Betclic Élite : réponse inattendue');
  const out: Match[] = [];
  for (const raw of events) {
    const e = obj(raw);
    const id = str(e.idEvent);
    const ts = str(e.strTimestamp);
    const start = ts ? Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(ts) ? ts : `${ts}Z`) : NaN;
    const home = tsdbTeam(e.idHomeTeam, e.strHomeTeam, e.strHomeTeamBadge, comp);
    const away = tsdbTeam(e.idAwayTeam, e.strAwayTeam, e.strAwayTeamBadge, comp);
    if (!id || Number.isNaN(start) || !home || !away) continue;
    const rawStatus = str(e.strStatus) ?? '';
    const st = status(rawStatus, start, now.getTime());
    const scored = st === 'final' || st === 'live';
    out.push({
      id: `tsdb:${id}`,
      sport: comp.sport,
      competitionId: comp.id,
      start: new Date(start).toISOString(),
      status: st,
      statusLabel: st === 'live' && rawStatus && rawStatus !== 'NS' ? rawStatus : undefined,
      home,
      away,
      homeScore: scored ? num(e.intHomeScore) : undefined,
      awayScore: scored ? num(e.intAwayScore) : undefined,
    });
  }
  return out;
}

async function seasonFile(): Promise<{ season?: string; events: Record<string, unknown>[]; standings?: Record<string, unknown>[] }> {
  const { data } = await cached('tsdb:lnb', 30 * 60_000, async () => {
    const json = obj(await getJson('./data/lnb.json'));
    if (!Array.isArray(json.events) || !json.events.length) throw new Error('Betclic Élite : calendrier pas encore disponible');
    return {
      season: str(json.season),
      events: json.events as Record<string, unknown>[],
      standings: Array.isArray(json.standings) && json.standings.length ? (json.standings as Record<string, unknown>[]) : undefined,
    };
  });
  return data;
}

export async function fetchTsdbDay(comp: Competition, day: DayKey): Promise<Match[]> {
  const file = await seasonFile();
  let events = file.events;
  const matches = parseTsdbEvents({ events }, comp).filter((m) => localDayOf(m.start) === day);
  // aujourd'hui : scores frais de la journée en cours, directement chez TheSportsDB
  if (day === today() && file.season && matches.some((m) => m.status !== 'final')) {
    const ids = new Set(matches.map((m) => m.id.slice(5)));
    const rounds = new Set(events.filter((e) => ids.has(str(e.idEvent) ?? '')).map((e) => str(e.intRound)));
    for (const r of rounds) {
      if (!r) continue;
      try {
        const { data } = await cached(`tsdb:round:${r}`, 10 * 60_000, async () => {
          const json = obj(await getJson(`${API}/eventsround.php?id=${comp.params.league}&r=${r}&s=${file.season}`, { retries: 1 }));
          return Array.isArray(json.events) ? (json.events as Record<string, unknown>[]) : [];
        });
        const fresh = new Map(data.map((e) => [str(e.idEvent), e]));
        events = events.map((e) => fresh.get(str(e.idEvent)) ?? e);
      } catch {
        /* pas de direct : on garde le calendrier du robot */
      }
    }
    return parseTsdbEvents({ events }, comp).filter((m) => localDayOf(m.start) === day);
  }
  return matches;
}

/** Toute la saison (pour le classement). */
export async function fetchTsdbSeason(comp: Competition): Promise<Match[]> {
  return parseTsdbEvents({ events: (await seasonFile()).events }, comp);
}

/** Classement officiel FFBB préparé par le robot, s'il existe. */
export async function fetchTsdbOfficialStandings(): Promise<Record<string, unknown>[] | undefined> {
  return (await seasonFile()).standings;
}

export async function fetchTsdbTeams(comp: Competition): Promise<Team[]> {
  const teams = new Map<string, Team>();
  for (const m of parseTsdbEvents({ events: (await seasonFile()).events }, comp))
    for (const t of [m.home, m.away]) teams.set(t.id, t);
  return [...teams.values()];
}
