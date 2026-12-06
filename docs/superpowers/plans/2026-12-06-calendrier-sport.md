# Calendrier Sport — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** PWA perso installable sur iPhone affichant un calendrier unifié basket / rugby / LoL (clubs et sélections), filtrable par équipes favorites.

**Architecture :** SPA React statique. Un fournisseur par source traduit les réponses brutes vers un modèle `Match` commun ; un registre déclare les compétitions (ajouter un sport = ajouter des entrées). Cache local à durée de vie, préférences persistées en `localStorage`. Aucun backend.

**Tech Stack :** Node 26, Vite, React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), `motion` (Framer Motion), `zustand` (+ `persist`), `vite-plugin-pwa`, Vitest.

**Spec :** `docs/superpowers/specs/2026-12-06-calendrier-sport-design.md`

## Global Constraints

- Aucune dépendance ou API payante ; aucune clé d'API dans le code.
- Données externes rendues uniquement comme texte (jamais `dangerouslySetInnerHTML`).
- CSP `connect-src 'self' https://site.api.espn.com https://api-live.euroleague.net https://lol.fandom.com` ; `img-src 'self' data: https:`.
- Heures affichées dans le fuseau de l'appareil (Europe/Paris attendu), format 24 h, interface en français.
- Une source en échec n'empêche jamais l'affichage des autres.
- Node est à `C:\Program Files\nodejs` (non présent dans le PATH de la session : préfixer `export PATH="/c/Program Files/nodejs:$PATH"` en Bash).

### Changement de source vs spec

LoL Esports (`esports-api.lolesports.com`) exige une clé non officielle : **remplacée par Leaguepedia** (`lol.fandom.com/api.php`, Cargo, sans clé, CORS `*`, vérifié le 2026-12-06).

## Review Focus

1. **Match NBA à 01:30 heure de Paris** : il appartient au jour ESPN précédent (heure US). Pour le jour local D, interroger ESPN pour D-1 et D puis filtrer par date locale. Test dans Task 3.
2. **Une source renvoie une erreur ou du JSON inattendu** : les autres compétitions s'affichent, un bandeau discret nomme la source en panne. Test dans Task 5.
3. **Hors-ligne / ouverture à froid** : le cache (même périmé) s'affiche immédiatement, puis rafraîchissement. Test dans Task 2.
4. **Équipe favorite présente dans deux compétitions** (ex. France en Six Nations et Test matchs) : l'ID de favori est par source (`espn:rugby:25922`), et ESPN réutilise le même ID d'équipe entre ligues du même sport. Test dans Task 3.
5. **Jour sans aucun match** ou mode « Mes équipes » sans favori : écran vide explicite, pas de liste blanche. Couvert visuellement en Task 7.

## Structure des fichiers

```
CalendrierSport/
  index.html, vite.config.ts, tsconfig.json, package.json
  public/icon.svg (+ PNG générés), 
  src/
    main.tsx, App.tsx, index.css
    types.ts                    modèle commun
    config/competitions.ts      registre
    lib/dates.ts                clés de jour, plages
    lib/cache.ts                cache localStorage à TTL
    providers/espn.ts           ESPN (basket, rugby)
    providers/euroleague.ts     EuroLeague / EuroCup
    providers/leaguepedia.ts    LoL
    providers/index.ts          aiguillage par provider
    data/filters.ts             filtres
    data/useDayMatches.ts       hook : matchs d'un jour
    data/useTeams.ts            hook : équipes recherchables
    store/prefs.ts              favoris, compétitions actives, thème
    ui/…                        écrans et composants
  tests/ (fixtures + *.test.ts)
  .github/workflows/deploy.yml
```

---

### Task 1 : Squelette Vite + PWA + Tailwind

**Files :** Create : `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `public/icon.svg`, `.gitignore`.

- [ ] Créer le projet (`npm create vite@latest . -- --template react-ts`), installer `tailwindcss @tailwindcss/vite motion zustand vite-plugin-pwa` et en dev `vitest`.
- [ ] `vite.config.ts` : `base: './'`, plugins react, tailwind, `VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Calendrier Sport', short_name: 'Calendrier', display: 'standalone', background_color: '#0b0b0f', theme_color: '#0b0b0f', lang: 'fr', icons: [...] } })`, test `environment: 'node'`.
- [ ] `index.html` : `lang="fr"`, `viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style=black-translucent`, `apple-touch-icon`, balise CSP (Global Constraints).
- [ ] Icône : `public/icon.svg` (calendrier stylisé), PNG 192/512/180 générés avec `npx @vite-pwa/assets-generator --preset minimal-2023 public/icon.svg`.
- [ ] Vérifier : `npm run build` réussit et `dist/manifest.webmanifest` existe.
- [ ] `git init` + commit `chore: squelette PWA`.

### Task 2 : Modèle, dates, cache

**Files :** Create : `src/types.ts`, `src/lib/dates.ts`, `src/lib/cache.ts` · Test : `tests/dates.test.ts`, `tests/cache.test.ts`

**Interfaces — Produces :**
```ts
type Sport = 'basketball' | 'rugby' | 'lol';
type MatchStatus = 'scheduled' | 'live' | 'final' | 'postponed';
interface Team { id: string; name: string; shortName: string; logo?: string; sport: Sport; isNational: boolean }
interface Match { id: string; sport: Sport; competitionId: string; start: string /* ISO UTC */; status: MatchStatus;
  statusLabel?: string; home: Team; away: Team; homeScore?: number; awayScore?: number }
type DayKey = string; // 'YYYY-MM-DD' local
toDayKey(d: Date): DayKey; addDays(k: DayKey, n: number): DayKey; dayRange(center: DayKey, before: number, after: number): DayKey[]
localDayOf(isoUtc: string): DayKey
ttlFor(day: DayKey, today: DayKey): number  // ms : jour passé = Infinity, aujourd'hui = 10 min, futur = 6 h
cached<T>(key: string, ttlMs: number, load: () => Promise<T>, storage?: Storage): Promise<{ data: T; stale: boolean }>
peekCache<T>(key: string, storage?: Storage): T | undefined
```
- [ ] Tests : `localDayOf('2026-12-06T00:30Z') === '2026-12-06'` sous `TZ=Europe/Paris` (01:30) ; `addDays('2026-12-31',1) === '2027-01-01'` ; `ttlFor` sur les trois cas ; `cached` n'appelle pas `load` si entrée fraîche ; si `load` rejette et qu'une entrée périmée existe, renvoie `{data: ancienne, stale: true}` (Review Focus 3) ; sinon rejette. Storage factice en mémoire.
- [ ] Lancer `npx vitest run` → échec, implémenter, relancer → succès. Script `test` = `TZ=Europe/Paris vitest run` (via `cross-env`).
- [ ] Commit `feat: modèle, dates, cache`.

### Task 3 : Registre + fournisseur ESPN

**Files :** Create : `src/config/competitions.ts`, `src/providers/espn.ts` · Test : `tests/espn.test.ts`, `tests/fixtures/espn-top14.json`, `tests/fixtures/espn-nba.json` (réponses réelles réduites à 2–3 événements)

**Interfaces — Produces :**
```ts
type ProviderId = 'espn' | 'euroleague' | 'leaguepedia';
interface Competition { id: string; name: string; shortName: string; sport: Sport; provider: ProviderId;
  params: Record<string,string>; national: boolean; defaultEnabled: boolean }
COMPETITIONS: Competition[]
parseEspnScoreboard(json: unknown, comp: Competition): Match[]
fetchEspnDay(comp: Competition, day: DayKey): Promise<Match[]>   // interroge day-1 et day, filtre localDayOf === day
fetchEspnTeams(comp: Competition): Promise<Team[]>               // /sports/{path}/teams
```
Registre (params `path` = segment ESPN) :
- Basket : `nba` (basketball/nba), `wnba`, `ncaam` (basketball/mens-college-basketball, défaut off), `nbl`, `fiba-wc` (basketball/fiba, national) ; `euroleague` (E), `eurocup` (U) → provider euroleague.
- Rugby : `top14` (rugby/270559), `prem` (267979), `urc` (270557), `champions-cup` (271937), `six-nations` (180659, national), `rugby-championship` (244293, national), `rwc` (164205, national), `tests` (289234, national).
- LoL : `lec` (League « LoL EMEA Championship »), `lfl` (« La Ligue Française »), `lck` (« LoL Champions Korea »), `lpl` (« Tencent LoL Pro League »), `lcp`, `lta`/`lcs` (« League of Legends Championship Series »), `msi` (« Mid-Season Invitational »), `worlds` (« World Championship »), `first-stand` → provider leaguepedia, `params.league` = nom exact.

Mappage ESPN : `status.type.state` `pre`→scheduled, `in`→live, `post`→final (`STATUS_POSTPONED`/`CANCELED` → postponed) ; `statusLabel` = `status.type.shortDetail` ; équipe id = `espn:${sport}:${team.id}`, logo = `team.logo`, `isNational = comp.national`.
- [ ] Tests : fixture Top 14 → `Stade Toulousain` domicile, `homeScore 29`, `awayScore 12`, `status 'final'` ; ID d'équipe identique pour un même `team.id` vu dans deux compétitions rugby (Review Focus 4) ; `fetchEspnDay` avec `fetch` simulé : appelle `dates=20261205` et `dates=20261206` pour `'2026-12-06'`, et garde l'événement `2026-12-06T00:30Z` mais rejette `2026-12-05T18:00Z` (Review Focus 1).
- [ ] Échec → implémentation → succès. Commit `feat: fournisseur ESPN et registre`.

### Task 4 : Fournisseurs Euroleague et Leaguepedia

**Files :** Create : `src/providers/euroleague.ts`, `src/providers/leaguepedia.ts`, `src/providers/index.ts` · Test : `tests/euroleague.test.ts`, `tests/leaguepedia.test.ts` (+ fixtures réduites)

**Interfaces — Produces :**
```ts
seasonCode(comp: Competition, now: Date): string            // 'E2026' si mois >= juillet 2026, sinon 'E2025'
parseEuroleagueGames(json: unknown, comp: Competition): Match[]   // data[] : utcDate, local/road.club.{code,name,images.crest}, score, played
fetchEuroleagueDay(comp, day): Promise<Match[]>              // charge la saison entière (cache 6 h, clé 'el:{code}'), filtre par jour
parseLeaguepedia(json: unknown, leagueToComp: Map<string, Competition>): Match[]
fetchLeaguepediaRange(comps: Competition[], from: DayKey, to: DayKey): Promise<Match[]>  // une requête cargoquery jointe MatchSchedule=MS,Tournaments=T sur OverviewPage, filtre T.League IN (...), DateTime_UTC entre bornes, limit 500
fetchDay(comps: Competition[], day: DayKey): Promise<{ matches: Match[]; failed: string[] }>  // index.ts, Promise.allSettled, failed = ids de compétitions
fetchTeams(comp: Competition): Promise<Team[]>
```
Euroleague : `played` → final, sinon scheduled (live si `now` ∈ [start, start+2h30] et non joué) ; IDs `el:${club.code}`. Leaguepedia : `DateTime UTC` (« 2026-12-01 15:00:00 », UTC) → ISO ; `Winner` renseigné → final ; IDs `lol:${slug(nom)}` ; logo `https://lol.fandom.com/wiki/Special:Redirect/file/${nom} logo square.png` (repli sur initiales côté UI) ; LoL : semaine entière mise en cache (clé `lp:{lundi}`).
- [ ] Tests : `seasonCode` (juin 2027 → E2026, sept 2026 → E2026) ; parse Euroleague : Barcelona vs Partizan, `start '2027-04-16T18:30:00Z'`, scheduled ; parse Leaguepedia : score 3–2, final ; `fetchDay` avec un fournisseur qui rejette → `failed` contient son id et les autres matchs sont présents (Review Focus 2).
- [ ] Échec → implémentation → succès. Commit `feat: Euroleague, Leaguepedia, agrégation`.

### Task 5 : Préférences et filtres

**Files :** Create : `src/store/prefs.ts`, `src/data/filters.ts` · Test : `tests/filters.test.ts`

**Interfaces — Produces :**
```ts
usePrefs: zustand persist 'cal-prefs' { favorites: Record<string, Team>; enabled: Record<string, boolean>; theme: 'auto'|'light'|'dark';
  sports: Sport[]; favoritesOnly: boolean; toggleFavorite(t: Team); setEnabled(id, on); setTheme; toggleSport(s); setFavoritesOnly(b) }
isEnabled(comp: Competition, enabled: Record<string,boolean>): boolean   // défaut = comp.defaultEnabled
filterMatches(ms: Match[], o: { sports: Sport[]; favoritesOnly: boolean; favorites: Record<string,Team> }): Match[]  // trié par start
groupByCompetition(ms: Match[]): { competition: Competition; matches: Match[] }[]   // ordre du registre
```
- [ ] Tests : favoritesOnly garde un match si domicile **ou** extérieur est favori ; filtre par sport ; tri chronologique ; groupement dans l'ordre du registre.
- [ ] Échec → implémentation → succès. Commit `feat: préférences et filtres`.

### Task 6 : Hooks de données

**Files :** Create : `src/data/useDayMatches.ts`, `src/data/useTeams.ts`

**Interfaces — Produces :**
```ts
useDayMatches(day: DayKey): { matches: Match[]; loading: boolean; failed: Competition[]; refresh(): void }
  // affiche d'abord peekCache, puis fetchDay ; précharge day±1 ; rafraîchit toutes les 60 s si un match est live
useTeams(): { teams: Team[]; loading: boolean }   // fetchTeams des compétitions actives, dédoublonné par id, trié par nom
```
- [ ] Vérification par `npx tsc --noEmit` (logique couverte en Tasks 2–5). Commit `feat: hooks de données`.

### Task 7 : Interface (style iOS, animations)

**Files :** Create : `src/ui/TabBar.tsx`, `src/ui/CalendarScreen.tsx`, `src/ui/DayStrip.tsx`, `src/ui/MatchCard.tsx`, `src/ui/TeamLogo.tsx`, `src/ui/TeamsScreen.tsx`, `src/ui/SettingsScreen.tsx`, `src/ui/EmptyState.tsx` ; Modify : `src/App.tsx`, `src/index.css`

Exigences visuelles (spec) : police système `-apple-system`, fonds `#f2f2f7` / `#000` (sombre), cartes arrondies 16 px, flou « verre » sur barre d'onglets et en-tête, zones sûres `env(safe-area-inset-*)`, cibles tactiles ≥ 44 px, accent par sport (basket orange `#ff7a1a`, rugby vert `#2bb673`, LoL bleu `#4f7cff`).
- `DayStrip` : 7 jours visibles, défilement horizontal, « Auj. » marqué, glisser gauche/droite sur la liste change de jour (`motion` drag + `AnimatePresence`).
- `CalendarScreen` : segment **Tous / Mes équipes**, pastilles sport, sections par compétition, bandeau discret si `failed` non vide, `EmptyState` (« Aucun match ce jour » / « Ajoute des équipes favorites dans l'onglet Équipes »).
- `MatchCard` : logos (`TeamLogo` avec repli initiales sur `onError`), heure `HH:mm` ou score + badge « EN DIRECT » pulsant / `statusLabel` ; étoile sur l'équipe favorite.
- `TeamsScreen` : champ de recherche, filtres sport et « Sélections », étoile animée ; favoris en tête. (Choix : le « prochain match » par favori de la spec est reporté — il exigerait d'interroger des semaines entières de chaque source ; le mode « Mes équipes » du calendrier couvre le besoin.)
- `SettingsScreen` : compétitions groupées par sport avec interrupteurs, thème, « Vider le cache », version.
- [ ] Vérifier `npm run build` sans erreur. Commit `feat: interface`.

### Task 8 : Vérification navigateur + déploiement

**Files :** Create : `.github/workflows/deploy.yml`, `README.md`
- [ ] `npm run dev`, ouvrir http://localhost:5173 en viewport mobile 390×844 : jour courant affiché avec de vrais matchs, changement de jour, filtre favoris, onglets, mode sombre, aucune erreur console.
- [ ] `npm run build && npm run preview` : service worker enregistré, manifest valide.
- [ ] Workflow GitHub Pages (`actions/configure-pages`, `upload-pages-artifact` sur `dist`, `deploy-pages`), déclenché sur `push` vers `main`.
- [ ] README en français : lancer en local, tester sur l'iPhone en Wi-Fi (`npm run dev -- --host`), créer le dépôt GitHub (nom discret), activer Pages (source « GitHub Actions »), installer via Safari → Partager → « Sur l'écran d'accueil », activer la 2FA GitHub, ajouter un sport (entrées dans `competitions.ts`).
- [ ] Commit `chore: déploiement et README`.
