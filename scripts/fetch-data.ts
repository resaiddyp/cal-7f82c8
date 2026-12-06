/**
 * Robot de données (GitHub Actions, toutes les 6 h) — produit dans public/data/ :
 *  - lnb.json : calendrier, résultats et classement officiel Betclic Élite (FFBB via ffbb-api.desimone.fr),
 *               complétés par TheSportsDB (clé publique de test « 123 ») pour les identifiants et logos
 *  - tv.json  : programmes sportifs des chaînes françaises (guide xmltvfr.fr)
 * Usage : node scripts/fetch-data.ts [chemin/vers/xmltv.xml]
 * N'échoue jamais : en cas de problème, écrit un fichier vide valide.
 */
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { channelMap, extractProgrammes, type TvProgramme } from './xmltv.ts';
import { betclicPouleId, FFBB_API, mergeFfbb, type StandingRow } from './ffbb.ts';

const OUT = new URL('../public/data/', import.meta.url);
const TSDB = 'https://www.thesportsdb.com/api/v1/json/123';
const LNB_LEAGUE = '4423';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function save(name: string, data: unknown) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL(name, OUT), JSON.stringify(data));
}

function season(now = new Date()): string {
  const y = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return `${y}-${y + 1}`;
}

const KEEP = ['idEvent', 'strTimestamp', 'intRound', 'idHomeTeam', 'idAwayTeam', 'strHomeTeam', 'strAwayTeam',
  'intHomeScore', 'intAwayScore', 'strStatus', 'strHomeTeamBadge', 'strAwayTeamBadge'] as const;

async function fetchLnb() {
  const s = season();
  const events: Record<string, unknown>[] = [];
  let empty = 0;
  for (let r = 1; r <= 60 && empty < 2; r++) {
    await sleep(2100); // limite gratuite TheSportsDB : 30 requêtes / minute
    let res = await fetch(`${TSDB}/eventsround.php?id=${LNB_LEAGUE}&r=${r}&s=${s}`);
    // trop de requêtes ou serveur indisponible : on patiente une minute, jusqu'à 3 fois
    for (let i = 0; (res.status === 429 || res.status >= 500) && i < 3; i++) {
      await sleep(61_000);
      res = await fetch(`${TSDB}/eventsround.php?id=${LNB_LEAGUE}&r=${r}&s=${s}`);
    }
    if (!res.ok) throw new Error(`TheSportsDB HTTP ${res.status} (journée ${r})`);
    const list = ((await res.json()) as { events?: Record<string, unknown>[] | null }).events ?? [];
    empty = list.length ? 0 : empty + 1;
    for (const e of list) events.push(Object.fromEntries(KEEP.map((k) => [k, e[k] ?? null])));
  }
  return { updated: new Date().toISOString(), season: s, events };
}

async function readTv(path: string) {
  const from = Date.now() - 86_400_000;
  const to = Date.now() + 9 * 86_400_000;
  const channels = new Map<string, string>();
  const seen = new Set<string>();
  const programmes: TvProgramme[] = [];
  let buf = '';
  const take = (chunk: string) => {
    for (const [id, name] of channelMap(chunk)) channels.set(id, name);
    for (const p of extractProgrammes(chunk, channels)) {
      const t = Date.parse(p.start);
      const key = `${p.channel}|${p.start}`;
      if (t < from || t > to || seen.has(key)) continue;
      seen.add(key);
      programmes.push(p);
    }
  };
  for await (const part of createReadStream(path, { encoding: 'utf-8', highWaterMark: 1 << 20 })) {
    buf += part;
    // on traite jusqu'au dernier élément complet, le reste attend le morceau suivant
    const cut = Math.max(buf.lastIndexOf('</programme>'), buf.lastIndexOf('</channel>'));
    if (cut < 0) continue;
    const end = buf.indexOf('>', cut) + 1;
    take(buf.slice(0, end));
    buf = buf.slice(end);
  }
  take(buf);
  programmes.sort((a, b) => a.start.localeCompare(b.start));
  return { updated: new Date().toISOString(), programmes };
}

/** Version déjà publiée (PAGES_URL), pour ne pas perdre le calendrier si TheSportsDB flanche. */
async function previousLnb() {
  const base = process.env.PAGES_URL;
  if (!base) return undefined;
  const res = await fetch(new URL('data/lnb.json', base.endsWith('/') ? base : `${base}/`));
  if (!res.ok) return undefined;
  const json = (await res.json()) as { events?: unknown[] };
  return Array.isArray(json.events) && json.events.length ? json : undefined;
}

/** Poule Betclic Élite FFBB : une recherche + une requête. */
async function fetchFfbb(): Promise<unknown> {
  const get = async (url: string) => {
    for (let i = 0; ; i++) {
      const res = await fetch(url);
      if (res.ok) return res.json();
      if (i >= 2 || (res.status !== 429 && res.status < 500)) throw new Error(`FFBB HTTP ${res.status}`);
      await sleep(30_000);
    }
  };
  const id = betclicPouleId(await get(`${FFBB_API}/search?query=Betclic`));
  if (!id) throw new Error('FFBB : championnat Betclic Élite introuvable');
  return get(`${FFBB_API}/poule/${id}`);
}

async function main() {
  const xmltv = process.argv[2];
  let lnb: { updated: string | null; season: string; events: Record<string, unknown>[]; standings?: StandingRow[] };
  try {
    lnb = await fetchLnb();
  } catch (e) {
    const prev = (await previousLnb().catch(() => undefined)) as typeof lnb | undefined;
    console.warn(`TheSportsDB : échec, ${prev ? 'version publiée reprise' : 'rien en réserve'} —`, e);
    lnb = { updated: prev?.updated ?? null, season: prev?.season ?? season(), events: prev?.events ?? [], standings: prev?.standings };
  }
  try {
    const { events, standings } = mergeFfbb(lnb.events, await fetchFfbb());
    if (!events.length) throw new Error('FFBB : aucune rencontre');
    lnb = { updated: new Date().toISOString(), season: lnb.season, events, standings: standings.length ? standings : lnb.standings };
    console.log(`FFBB : ${events.length} matchs, classement ${standings.length} équipes`);
  } catch (e) {
    console.warn('FFBB : échec, TheSportsDB seul —', e);
  }
  save('lnb.json', lnb);
  console.log(`lnb.json : ${lnb.events.length} matchs (${lnb.season})`);
  try {
    if (!xmltv) throw new Error('aucun guide TV fourni');
    const tv = await readTv(xmltv);
    save('tv.json', tv);
    console.log(`tv.json : ${tv.programmes.length} programmes`);
  } catch (e) {
    console.warn('tv.json : échec, fichier vide —', e);
    save('tv.json', { updated: null, programmes: [] });
  }
}

await main();
