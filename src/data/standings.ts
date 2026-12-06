import type { Competition } from '../config/competitions';
import type { Match, Team } from '../types';
import { cached } from '../lib/cache';
import { arr, getJson, num, obj, str } from '../providers/http';
import { espnTeam } from '../providers/espn';
import { elTeam } from '../providers/euroleague';
import { fetchTsdbOfficialStandings, fetchTsdbSeason, tsdbTeam } from '../providers/tsdb';

export interface StandingRow {
  rank: number;
  team: Team;
  played: number;
  won: number;
  lost: number;
  drawn?: number;
  /** points au classement (rugby) */
  points?: number;
  /** différence de points, signée (« +128 ») */
  diff?: string;
  /** pourcentage de victoires (basket) */
  pct?: string;
}
export interface StandingGroup { name: string; rows: StandingRow[] }
export interface Standings {
  kind: 'basket' | 'rugby';
  groups: StandingGroup[];
  /** classement calculé par l'app à partir des résultats (pas de source officielle) */
  computed?: boolean;
}

/** Championnats avec un classement disponible (les tournois à élimination n'en ont pas). */
const WITH_STANDINGS = new Set([
  'nba', 'wnba', 'nbl', 'betclic', 'euroleague',
  'top14', 'champions-cup', 'six-nations', 'rugby-championship', 'prem', 'urc',
]);
export const hasStandings = (c: Competition) => WITH_STANDINGS.has(c.id);

const GROUP_NAMES: Record<string, string> = {
  'Eastern Conference': 'Conférence Est',
  'Western Conference': 'Conférence Ouest',
};
const groupName = (n: string) => GROUP_NAMES[n] ?? n.replace(/^Pool (\w+)$/, 'Poule $1');
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
const pct = (won: number, lost: number) => (won + lost ? (won / (won + lost)).toFixed(3).replace(/^0/, '') : undefined);

export function parseEspnStandings(json: unknown, comp: Competition): Standings {
  const root = obj(json);
  if (!Array.isArray(root.children)) throw new Error(`ESPN ${comp.id} : classement inattendu`);
  const groups = root.children.map(obj).map((c) => {
    const rows = arr(obj(c.standings).entries).map(obj).flatMap((e): StandingRow[] => {
      const team = espnTeam(e.team, comp);
      if (!team) return [];
      const st = new Map(arr(e.stats).map(obj).map((s) => [str(s.name), s]));
      const n = (k: string) => num(st.get(k)?.value) ?? 0;
      const d = (k: string) => str(st.get(k)?.displayValue);
      const rugby = comp.sport === 'rugby';
      const won = rugby ? n('gamesWon') : n('wins');
      const lost = rugby ? n('gamesLost') : n('losses');
      return [{
        rank: n('playoffSeed'),
        team,
        played: rugby ? n('gamesPlayed') : won + lost,
        won,
        lost,
        ...(rugby ? { drawn: n('gamesDrawn'), points: n('points'), diff: d('pointsDifference') } : { pct: d('winPercent') }),
      }];
    });
    rows.sort((a, b) => (a.rank || 99) - (b.rank || 99));
    rows.forEach((r, i) => (r.rank ||= i + 1));
    return { name: groupName(str(c.name) ?? ''), rows };
  });
  return { kind: comp.sport === 'rugby' ? 'rugby' : 'basket', groups: groups.filter((g) => g.rows.length) };
}

export function parseElStandings(json: unknown, comp: Competition): Standings {
  const teams = obj(json).teams;
  if (!Array.isArray(teams)) throw new Error(`${comp.name} : classement inattendu`);
  const rows = teams.map(obj).flatMap((t): StandingRow[] => {
    const team = elTeam(t.club, comp);
    if (!team) return [];
    const won = num(t.gamesWon) ?? 0;
    const lost = num(t.gamesLost) ?? 0;
    return [{
      rank: num(t.position) ?? 0, team, played: num(t.gamesPlayed) ?? won + lost, won, lost,
      diff: str(t.pointsDifference), pct: won + lost ? (won / (won + lost)).toFixed(3).replace(/^0/, '') : undefined,
    }];
  });
  return { kind: 'basket', groups: [{ name: comp.name, rows: rows.sort((a, b) => a.rank - b.rank) }] };
}

/** Classement calculé à partir des résultats (victoires, puis différence de points). */
export function computeStandings(matches: Match[], comp: Competition): Standings {
  const acc = new Map<string, { team: Team; won: number; lost: number; diff: number }>();
  const line = (t: Team) => acc.get(t.id) ?? acc.set(t.id, { team: t, won: 0, lost: 0, diff: 0 }).get(t.id)!;
  for (const m of matches) {
    const h = line(m.home);
    const a = line(m.away);
    if (m.status !== 'final' || m.homeScore === undefined || m.awayScore === undefined) continue;
    const d = m.homeScore - m.awayScore;
    h.diff += d;
    a.diff -= d;
    if (d > 0) { h.won++; a.lost++; } else if (d < 0) { a.won++; h.lost++; }
  }
  const rows = [...acc.values()]
    .sort((x, y) => y.won - x.won || x.lost - y.lost || y.diff - x.diff || x.team.name.localeCompare(y.team.name, 'fr'))
    .map((x, i): StandingRow => ({
      rank: i + 1, team: x.team, played: x.won + x.lost, won: x.won, lost: x.lost, diff: signed(x.diff),
      pct: pct(x.won, x.lost),
    }));
  return { kind: 'basket', groups: [{ name: comp.name, rows }], computed: true };
}

/** Classement officiel FFBB (lnb.json du robot). */
export function parseLnbStandings(rows: Record<string, unknown>[], comp: Competition): Standings {
  const out = rows.flatMap((r): StandingRow[] => {
    const team = tsdbTeam(r.idTeam, r.strTeam, r.strBadge, comp);
    if (!team) return [];
    const won = num(r.won) ?? 0;
    const lost = num(r.lost) ?? 0;
    return [{
      rank: num(r.rank) ?? 0, team, played: num(r.played) ?? won + lost, won, lost,
      points: num(r.points), diff: signed(num(r.diff) ?? 0), pct: pct(won, lost),
    }];
  });
  return { kind: 'basket', groups: [{ name: comp.name, rows: out.sort((a, b) => a.rank - b.rank) }] };
}

async function betclicStandings(comp: Competition): Promise<Standings> {
  const official = await fetchTsdbOfficialStandings();
  if (official) {
    const s = parseLnbStandings(official, comp);
    if (s.groups[0].rows.length) return s;
  }
  return computeStandings(await fetchTsdbSeason(comp), comp);
}

const ESPN = 'https://site.api.espn.com/apis/v2/sports';
const EL = 'https://feeds.incrowdsports.com/provider/euroleague-feeds';

async function espnStandings(comp: Competition): Promise<Standings> {
  const now = new Date();
  // saisons « à cheval » : 2026-2027 = 2027 chez ESPN ; on recule d'un an si la saison n'a pas encore commencé
  const y = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
  for (const season of comp.sport === 'rugby' ? [y, y - 1] : [undefined]) {
    const q = season ? `&season=${season}` : '';
    const s = parseEspnStandings(await getJson(`${ESPN}/${comp.params.path}/standings?region=fr&lang=fr${q}`, { retries: 3 }), comp);
    if (s.groups.length) return s;
  }
  return { kind: 'rugby', groups: [] };
}

async function elStandings(comp: Competition): Promise<Standings> {
  const now = new Date();
  const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const season = `${comp.params.code}${y}`;
  const rounds = arr(obj(await getJson(`${EL}/v2/competitions/${comp.params.code}/seasons/${season}/rounds`)).data)
    .map(obj)
    .filter((r) => Date.parse(str(r.minGameStartDate) ?? '') <= now.getTime())
    .map((r) => num(r.round) ?? 0)
    .sort((a, b) => b - a);
  // la journée en cours n'a parfois pas encore de classement : on remonte jusqu'à trois journées
  for (const r of rounds.slice(0, 3)) {
    try {
      return parseElStandings(await getJson(`${EL}/v3/competitions/${comp.params.code}/seasons/${season}/rounds/${r}/basicstandings`), comp);
    } catch {
      /* journée suivante */
    }
  }
  throw new Error(`${comp.name} : classement indisponible`);
}

export async function fetchStandings(comp: Competition): Promise<Standings> {
  const { data } = await cached(`st:${comp.id}`, 30 * 60_000, () =>
    comp.provider === 'euroleague' ? elStandings(comp)
    : comp.provider === 'tsdb' ? betclicStandings(comp)
    : espnStandings(comp),
  );
  return data;
}
