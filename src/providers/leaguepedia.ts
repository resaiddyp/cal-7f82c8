import { COMPETITIONS, type Competition } from '../config/competitions';
import type { DayKey, Match, MatchStatus, Team } from '../types';
import { addDays, fromDayKey, localDayOf, today, toDayKey, ttlFor } from '../lib/dates';
import { cached } from '../lib/cache';
import { getJson, num, obj, str } from './http';

const API = 'https://lol.fandom.com/api.php';
const LIVE_WINDOW_MS = 4 * 3_600_000;

export const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function team(name: string | undefined): Team {
  const known = name && name !== 'TBD';
  const n = known ? name : 'À déterminer';
  return {
    id: known ? `lol:${slug(name)}` : 'lol:tbd',
    name: n,
    shortName: n,
    logo: known ? `https://lol.fandom.com/wiki/Special:Redirect/file/${encodeURIComponent(`${name}logo square.png`)}` : undefined,
    sport: 'lol',
    isNational: false,
  };
}

export function parseLeaguepedia(json: unknown, leagueToComp: Map<string, Competition>, now = new Date()): Match[] {
  const rows = obj(json).cargoquery;
  if (!Array.isArray(rows)) throw new Error('Leaguepedia : réponse inattendue');
  const out: Match[] = [];
  for (const raw of rows) {
    const r = obj(obj(raw).title);
    const comp = leagueToComp.get(str(r.League) ?? '');
    const id = str(r.MatchId);
    const dt = str(r.DateTime) ?? str(r['DateTime UTC']);
    if (!comp || !id || !dt) continue;
    const start = new Date(dt.replace(' ', 'T') + 'Z');
    if (Number.isNaN(start.getTime())) continue;
    const winner = str(r.Winner);
    const elapsed = now.getTime() - start.getTime();
    const status: MatchStatus = winner ? 'final' : elapsed >= 0 && elapsed < LIVE_WINDOW_MS ? 'live' : 'scheduled';
    const bo = str(r.BestOf);
    out.push({
      id: `lol:${id}`,
      sport: 'lol',
      competitionId: comp.id,
      start: start.toISOString(),
      status,
      statusLabel: bo ? `BO${bo}` : undefined,
      home: team(str(r.Team1)),
      away: team(str(r.Team2)),
      homeScore: status === 'scheduled' ? undefined : num(r.Team1Score),
      awayScore: status === 'scheduled' ? undefined : num(r.Team2Score),
    });
  }
  return out;
}

const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;

function weekStart(day: DayKey): DayKey {
  const d = fromDayKey(day);
  return addDays(day, -((d.getDay() + 6) % 7));
}

// Leaguepedia limite les rafales : une requête à la fois, et une nouvelle tentative si « ratelimited ».
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MIN_GAP_MS = 1500;
let chain: Promise<unknown> = Promise.resolve();
let last = 0;
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = async () => {
    const wait = last + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      return await fn();
    } finally {
      last = Date.now();
    }
  };
  const p = chain.then(run, run);
  chain = p.catch(() => {});
  return p;
}

async function query(comps: Competition[], from: DayKey, to: DayKey): Promise<Match[]> {
  const leagues = comps.map((c) => c.params.league);
  const q = new URLSearchParams({
    action: 'cargoquery',
    format: 'json',
    origin: '*',
    tables: 'MatchSchedule=MS,Tournaments=T',
    join_on: 'MS.OverviewPage=T.OverviewPage',
    fields: 'MS.Team1,MS.Team2,MS.Team1Score,MS.Team2Score,MS.Winner,MS.DateTime_UTC=DateTime,MS.MatchId,MS.BestOf,T.League',
    where: `MS.DateTime_UTC >= ${quote(from)} AND MS.DateTime_UTC < ${quote(to)} AND T.League IN (${leagues.map(quote).join(',')})`,
    order_by: 'MS.DateTime_UTC',
    limit: '500',
  });
  return serial(async () => {
    for (let attempt = 0; ; attempt++) {
      const json = obj(await getJson(`${API}?${q}`, { retries: 1 }));
      if (!json.error) return parseLeaguepedia(json, new Map(comps.map((c) => [c.params.league, c])));
      const err = obj(json.error);
      if (str(err.code) !== 'ratelimited' || attempt >= 2) throw new Error(str(err.info) ?? 'Leaguepedia');
      await sleep(5000 * (attempt + 1));
    }
  });
}

const ALL_LOL = COMPETITIONS.filter((c) => c.provider === 'leaguepedia');

/** Toujours toutes les ligues LoL du registre : une seule requête (et entrée de cache) par semaine. */
async function fetchWeek(monday: DayKey): Promise<Match[]> {
  const comps = ALL_LOL;
  const key = `lp:${monday}`;
  const ttl = ttlFor(addDays(monday, 7), today()) === Infinity ? Infinity : 15 * 60_000;
  // marge d'un jour de chaque côté pour les conversions UTC ↔ heure locale
  const { data } = await cached(key, ttl, () => query(comps, addDays(monday, -1), addDays(monday, 8)));
  return data;
}

export async function fetchLeaguepediaDay(comps: Competition[], day: DayKey): Promise<Match[]> {
  if (!comps.length) return [];
  const ids = new Set(comps.map((c) => c.id));
  return (await fetchWeek(weekStart(day))).filter((m) => ids.has(m.competitionId) && localDayOf(m.start) === day);
}

/** Équipes ayant joué ou devant jouer entre -10 et +6 semaines : une seule requête. */
export async function fetchLeaguepediaTeams(comps: Competition[]): Promise<Team[]> {
  if (!comps.length) return [];
  const now = toDayKey(new Date());
  const key = `lp-teams:${comps.map((c) => c.id).sort().join(',')}`;
  const { data } = await cached(key, 86_400_000, async () => {
    const teams = new Map<string, Team>();
    for (const m of await query(comps, addDays(now, -70), addDays(now, 42)))
      for (const t of [m.home, m.away]) if (t.id !== 'lol:tbd') teams.set(t.id, t);
    return [...teams.values()];
  });
  return data;
}
