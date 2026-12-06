/**
 * Lecture du guide TV xmltvfr.fr (format XMLTV), sans dépendance.
 * Fonctions pures, testées dans tests/xmltv.test.ts.
 */

export interface TvProgramme {
  /** ISO 8601, UTC */
  start: string;
  /** nom de chaîne propre (liste blanche) */
  channel: string;
  /** titre + sous-titre */
  text: string;
}

/** Chaînes françaises retenues : identifiant du guide → nom affiché. */
const WHITELIST: Record<string, string> = {
  'CanalPlus.fr': 'Canal+',
  'CanalPlusSport.fr': 'Canal+ Sport',
  'CanalPlusSport360.fr': 'Canal+ Sport 360',
  'CanalPlusFoot.fr': 'Canal+ Foot',
  'beINSPORTS1.fr': 'beIN SPORTS 1',
  'beINSPORTS2.fr': 'beIN SPORTS 2',
  'beINSPORTS3.fr': 'beIN SPORTS 3',
  'DAZN.fr': 'DAZN 1',
  'DAZN2.fr': 'DAZN 2',
  'DAZN3.fr': 'DAZN 3',
  'DAZN4.fr': 'DAZN 4',
  'DAZN5.fr': 'DAZN 5',
  'LEquipe21.fr': "La Chaîne L'Équipe",
  'France2.fr': 'France 2',
  'France3.fr': 'France 3',
  'France4.fr': 'France 4',
  'France5.fr': 'France 5',
  'TF1.fr': 'TF1',
  'M6.fr': 'M6',
  'W9.fr': 'W9',
  'TMC.fr': 'TMC',
  'NT1.fr': 'TFX',
  '6ter.fr': '6ter',
  'Arte.fr': 'Arte',
  'Eurosport1.fr': 'Eurosport 1',
  'Eurosport2.fr': 'Eurosport 2',
  'RMCSport1.fr': 'RMC Sport 1',
  'RMCSport2.fr': 'RMC Sport 2',
  'RMCSport3.fr': 'RMC Sport 3',
  'SportEnFrance.fr': 'Sport en France',
};

function cleanName(id: string): string | undefined {
  if (WHITELIST[id]) return WHITELIST[id];
  let m = /^CanalPlusLive(\d+)\.fr$/.exec(id);
  if (m) return `Canal+ Live ${m[1]}`;
  m = /^beINSPORTSMAX(\d+)\.fr$/.exec(id);
  if (m) return `beIN SPORTS MAX ${m[1]}`;
  return undefined;
}

/** Identifiants de chaînes présents dans le guide et retenus → nom propre. */
export function channelMap(xml: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of xml.matchAll(/<channel id="([^"]+)"/g)) {
    const name = cleanName(m[1]);
    if (name) out.set(m[1], name);
  }
  return out;
}

export function parseXmltvDate(s: string): string | undefined {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-])(\d{2})(\d{2})$/.exec(s.trim());
  if (!m) return undefined;
  const [, y, mo, d, h, mi, se, sign, oh, om] = m;
  const utc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +se) - (sign === '+' ? 1 : -1) * (+oh * 60 + +om) * 60_000;
  return new Date(utc).toISOString();
}

const SPORT = /rugby|top 14|pro d2|basket|nba|wnba|betclic|euroleague|eurocup|six nations|tournoi des|champions cup|test-match|coupe du monde|fiba|league of legends|\blol\b|\blec\b|worlds/i;
const NOT_LIVE = /avant-match|d[ée]brief|\bextra\b|\baction\b|\bmag\b|magazine|on fire|top plays|best moments|r[ée]sum[ée]|[çc]a se passe|programmes|le club|canal rugby club|canal nba/i;

/** Programme de diffusion d'un match (une affiche « A / B » d'un sport suivi), hors magazines. */
export function isSportLive(text: string): boolean {
  return / \/ /.test(text) && SPORT.test(text) && !NOT_LIVE.test(text);
}

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, '&');

/** Extrait les programmes complets d'un morceau de XML (les blocs incomplets sont ignorés). */
export function extractProgrammes(chunk: string, channels: Map<string, string>): TvProgramme[] {
  const out: TvProgramme[] = [];
  for (const m of chunk.matchAll(/<programme ([^>]*)>([\s\S]*?)<\/programme>/g)) {
    const attrs = m[1];
    const channel = channels.get(/channel="([^"]+)"/.exec(attrs)?.[1] ?? '');
    if (!channel) continue;
    const start = parseXmltvDate(/start="([^"]+)"/.exec(attrs)?.[1] ?? '');
    if (!start) continue;
    const title = /<title[^>]*>([\s\S]*?)<\/title>/.exec(m[2])?.[1] ?? '';
    const sub = /<sub-title[^>]*>([\s\S]*?)<\/sub-title>/.exec(m[2])?.[1] ?? '';
    const text = decode(`${title} ${sub}`).replace(/\s+/g, ' ').trim();
    if (isSportLive(text)) out.push({ start, channel, text });
  }
  return out;
}
