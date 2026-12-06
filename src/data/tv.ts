import type { Match, Sport } from '../types';
import type { TvProgramme } from '../../scripts/xmltv.ts';
import { cached } from '../lib/cache';
import { getJson, obj } from '../providers/http';

export const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Mots trop génériques pour identifier une équipe. */
const STOP = new Set(
  ('fc sc ac as cs us rc club basket basketball ball rugby stade union olympique sporting racing ' +
    'de la le les du des the of and saint st los angeles new york san city real sarthe').split(' '),
);
// « racing » est générique sauf pour Racing 92 (alias ci-dessous)

/** Noms utilisés par les guides TV pour certaines équipes. */
const ALIASES: Record<string, string[]> = {
  'stade toulousain': ['toulouse'],
  'elan bearnais': ['pau', 'orthez'],
  'elan bearnais pau lacq orthez': ['pau', 'orthez'],
  'lyon villeurbanne': ['asvel', 'villeurbanne'],
  'ldlc asvel villeurbanne': ['asvel', 'lyon'],
  'bordeaux begles': ['ubb', 'bordeaux'],
  'union bordeaux begles': ['ubb', 'bordeaux'],
  'racing 92': ['racing'],
  'clermont auvergne': ['clermont', 'asm'],
  'asm clermont auvergne': ['clermont', 'asm'],
  'gravelines dunkerque': ['gravelines', 'bcm'],
  'paris basketball': ['paris'],
  'chorale roanne basket': ['roanne'],
  'sluc nancy basket': ['nancy'],
  'jda dijon': ['dijon'],
  'boulazac basket dordogne': ['boulazac'],
  'saint quentin basket ball': ['quentin'],
  'as monaco': ['monaco'],
};

export function teamKeys(name: string): string[] {
  const n = normalize(name);
  const keys = n.split(' ').filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
  return [...new Set([...keys, ...(ALIASES[n] ?? [])])];
}

function sportOf(text: string): Sport | undefined {
  if (/rugby|top 14|pro d2|six nations|champions cup/.test(text)) return 'rugby';
  if (/basket|nba|wnba|euroligue|euroleague|eurocup|betclic|ncaa/.test(text)) return 'basketball';
  if (/league of legends|\blol\b|\blec\b|\blfl\b/.test(text)) return 'lol';
  return undefined;
}

const hasKey = (text: string, keys: string[]) => keys.some((k) => new RegExp(`\\b${k}\\b`).test(text));

/** Flux secondaires (Canal+ Live, beIN MAX) après les chaînes principales. */
const rank = (ch: string) => (/Live \d+$|MAX \d+$/.test(ch) ? 1 : 0);

/** Diffuseurs habituels, quand aucune source précise n'existe (uniquement les cas sûrs). */
const USUAL: Partial<Record<Sport, string>> = { lol: 'Twitch' };

const BEFORE_MS = 20 * 60_000;
const AFTER_MS = 45 * 60_000;

export function attachTv(matches: Match[], programmes: TvProgramme[]): Match[] {
  const progs = programmes.map((p) => ({ ...p, t: Date.parse(p.start), n: normalize(p.text) }));
  return matches.map((m) => {
    const start = Date.parse(m.start);
    const home = teamKeys(m.home.name);
    const away = teamKeys(m.away.name);
    const found = progs
      .filter((p) => p.t >= start - BEFORE_MS && p.t <= start + AFTER_MS)
      .filter((p) => {
        const s = sportOf(p.n);
        return (!s || s === m.sport) && hasKey(p.n, home) && hasKey(p.n, away);
      })
      .sort((a, b) => rank(a.channel) - rank(b.channel));
    const names = [...new Set(found.map((p) => p.channel))];
    if (names.length) return { ...m, tv: names.map((name) => ({ name, exact: true })) };
    if (m.tv?.length) return m;
    const usual = USUAL[m.sport];
    return usual ? { ...m, tv: [{ name: usual, exact: false }] } : m;
  });
}

/** Programmes sportifs préparés par le robot (public/data/tv.json). */
export async function fetchTvGuide(): Promise<TvProgramme[]> {
  try {
    const { data } = await cached('tv:guide', 60 * 60_000, async () => {
      const json = obj(await getJson('./data/tv.json'));
      return Array.isArray(json.programmes) ? (json.programmes as TvProgramme[]) : [];
    });
    return data;
  } catch {
    return [];
  }
}
