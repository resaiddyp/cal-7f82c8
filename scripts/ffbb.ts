/**
 * Betclic Élite côté FFBB, via l'API REST de ffbb-api.desimone.fr (service tiers, non officiel).
 * Source principale du robot : calendrier, résultats officiels, classement officiel.
 * TheSportsDB fournit les identifiants et logos des équipes (favoris de l'app) ;
 * les matchs absents de la FFBB (phase finale pas encore créée…) sont gardés tels quels.
 */

export const FFBB_API = 'https://ffbb-api.desimone.fr/api/v1';

type Obj = Record<string, unknown>;
export type TsdbEvent = Record<string, unknown>;
export interface Team { id: string; name: string; badge?: string | null }
export interface StandingRow {
  rank: number; idTeam: string; strTeam: string; strBadge: string | null;
  played: number; won: number; lost: number; points: number; diff: number;
}

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const norm = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** mots sans valeur pour reconnaître un club */
const STOP = new Set(['basket', 'basketball', 'ball', 'club', 'sasp', 'sas', 'saos', 'sem', 'sa', 'de', 'du', 'la', 'le', 'les', 'pro', 'elan', 'en', 'et']);
/** noms FFBB sans mot commun avec TheSportsDB */
const ALIAS: Record<string, string> = { asvel: 'lyon villeurbanne', jda: 'dijon', sig: 'strasbourg', csp: 'limoges', jsf: 'nanterre' };

const words = (v: string) => new Set(norm(v).split(' ').filter((w) => w.length > 1 && !STOP.has(w)));

/** Équipe TheSportsDB correspondant à un nom de club FFBB (meilleur nombre de mots communs, sans ex-aequo). */
export function matchTeam(ffbbName: string, teams: Team[]): Team | undefined {
  const raw = norm(ffbbName);
  const extra = Object.entries(ALIAS).filter(([k]) => raw.split(' ').includes(k)).map(([, v]) => v).join(' ');
  const mine = words(`${raw} ${extra}`);
  let best: Team | undefined;
  let bestScore = 0;
  let tie = false;
  for (const t of teams) {
    const score = [...words(t.name)].filter((w) => mine.has(w)).length;
    if (score > bestScore) { best = t; bestScore = score; tie = false; }
    else if (score && score === bestScore) tie = true;
  }
  return tie ? undefined : best;
}

/** « 2026-12-06T19:00:00 » heure de Paris → « 2026-12-06T18:00:00 » UTC (format TheSportsDB). */
export function parisToUtc(local: string): string {
  const guess = Date.parse(`${local.slice(0, 19)}Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(guess).map((p) => [p.type, p.value]),
  );
  const asParis = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
  return new Date(guess - (asParis - guess)).toISOString().slice(0, 19);
}

/** Poule du championnat Betclic Élite dans une réponse de /search?query=Betclic. */
export function betclicPouleId(search: unknown): string | undefined {
  if (!Array.isArray(search)) return undefined;
  const hits = search.flatMap((i) => ((i as Obj).index_uid === 'ffbbserver_competitions' ? ((i as Obj).hits as Obj[]) ?? [] : []));
  const comp = hits
    .filter((h) => h.pro === true && /championnat/i.test(s(h.type_competition)) && /betclic/i.test(s(h.nom)))
    .sort((a, b) => s(b.date_created).localeCompare(s(a.date_created)))[0];
  const poules = (comp?.poules as Obj[] | undefined) ?? [];
  return poules.length ? s(poules[0].id) : undefined;
}

const title = (v: string) => v.trim().toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase());

/** Fusion FFBB (prioritaire) + TheSportsDB. */
export function mergeFfbb(tsdbEvents: TsdbEvent[], poule: unknown): { events: TsdbEvent[]; standings: StandingRow[] } {
  const p = (poule ?? {}) as Obj;
  const rencontres = Array.isArray(p.rencontres) ? (p.rencontres as Obj[]) : [];
  const classement = Array.isArray(p.classements) ? (p.classements as Obj[]) : [];

  const teams = new Map<string, Team>();
  for (const e of tsdbEvents) {
    teams.set(s(e.idHomeTeam), { id: s(e.idHomeTeam), name: s(e.strHomeTeam), badge: (e.strHomeTeamBadge as string) ?? null });
    teams.set(s(e.idAwayTeam), { id: s(e.idAwayTeam), name: s(e.strAwayTeam), badge: (e.strAwayTeamBadge as string) ?? null });
  }
  const list = [...teams.values()];
  const cache = new Map<string, Team>();
  const team = (name: string, fallbackId: string): Team => {
    const key = norm(name);
    if (!cache.has(key)) cache.set(key, matchTeam(name, list) ?? { id: `ffbb-${fallbackId || key.replace(/ /g, '-')}`, name: title(name), badge: null });
    return cache.get(key)!;
  };

  const used = new Set<TsdbEvent>();
  const events: TsdbEvent[] = [];
  for (const r of rencontres) {
    const date = s(r.date_rencontre);
    if (!date) continue;
    const home = team(s(r.nomEquipe1), '');
    const away = team(s(r.nomEquipe2), '');
    const ts = parisToUtc(date);
    // même affiche, date la plus proche (±10 jours : report possible)
    const twin = tsdbEvents
      .filter((e) => !used.has(e) && s(e.idHomeTeam) === home.id && s(e.idAwayTeam) === away.id)
      .map((e) => ({ e, gap: Math.abs(Date.parse(`${s(e.strTimestamp)}Z`) - Date.parse(`${ts}Z`)) }))
      .filter((x) => x.gap <= 10 * 86_400_000)
      .sort((a, b) => a.gap - b.gap)[0]?.e;
    if (twin) used.add(twin);
    const played = Number(r.joue) === 1 && s(r.resultatEquipe1) !== '' && s(r.resultatEquipe2) !== '';
    events.push({
      idEvent: twin ? twin.idEvent : `ffbb-${s(r.id)}`,
      strTimestamp: ts,
      intRound: s(r.numeroJournee) || (twin?.intRound ?? null),
      idHomeTeam: home.id,
      idAwayTeam: away.id,
      strHomeTeam: home.name,
      strAwayTeam: away.name,
      // résultat officiel FFBB ; sinon l'état TheSportsDB (direct éventuel)
      intHomeScore: played ? s(r.resultatEquipe1) : (twin?.intHomeScore ?? null),
      intAwayScore: played ? s(r.resultatEquipe2) : (twin?.intAwayScore ?? null),
      strStatus: played ? 'FT' : (twin?.strStatus ?? 'NS'),
      strHomeTeamBadge: home.badge ?? null,
      strAwayTeamBadge: away.badge ?? null,
    });
  }
  // matchs connus de TheSportsDB seulement (si la FFBB est vide, on garde tout TheSportsDB)
  for (const e of tsdbEvents) if (!used.has(e)) events.push(e);
  events.sort((a, b) => s(a.strTimestamp).localeCompare(s(b.strTimestamp)));

  const standings = classement
    .map((c): StandingRow => {
      const eng = (c.idEngagement ?? {}) as Obj;
      const t = team(s(eng.nom), s(eng.id));
      return {
        rank: Number(c.position) || 0, idTeam: t.id, strTeam: t.name, strBadge: t.badge ?? null,
        played: Number(c.matchJoues) || 0, won: Number(c.gagnes) || 0, lost: Number(c.perdus) || 0,
        points: Number(c.points) || 0, diff: Number(c.difference) || 0,
      };
    })
    .sort((a, b) => a.rank - b.rank);
  return { events, standings };
}
