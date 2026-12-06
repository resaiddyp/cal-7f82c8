# Betclic Élite + chaînes TV — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal :** Betclic Élite au calendrier, et une chaîne TV française par match.
**Architecture :** robot de données dans GitHub Actions (`scripts/fetch-data.mjs` → `public/data/*.json`) ; dans l'app, un fournisseur `tsdb` et un module `tv` de correspondance.
**Tech Stack :** inchangée ; robot en Node 26 sans dépendance (`unzip` du runner Ubuntu).
**Spec :** `docs/superpowers/specs/2026-12-06-betclic-tv-design.md`

## Global Constraints
- Aucune clé privée ; TheSportsDB uniquement avec la clé publique `123`.
- Le robot ne doit jamais faire échouer le déploiement.
- Données externes rendues comme du texte.
- CSP : `connect-src` ajoute `https://www.thesportsdb.com`.

## Review Focus
1. **Rediffusion** (par ex. « Toulon / Bordeaux-Bègles » sur Canal+ Sport le lendemain) : ne doit pas être attribuée au match. Test en Task 3 (fenêtre horaire).
2. **Noms d'équipes différents** entre source et guide (Élan Béarnais / Pau-Orthez, Stade Toulousain / Toulouse) : la correspondance doit passer par les alias. Test en Task 3.
3. **Deux matchs à la même heure dans la même compétition** (multiplex Top 14) : chaque match reçoit sa propre chaîne Live, jamais celle de l'autre. Test en Task 3.
4. **`lnb.json` absent ou vide** (premier déploiement, robot en échec) : la Betclic Élite s'affiche dans le bandeau « indisponible », sans faire planter l'app. Test en Task 2.
5. **Fuseau horaire du guide** (`20261206210500 +0100`) : conversion correcte en UTC. Test en Task 1.

---

### Task 1 : Robot de données
**Files :** Create `scripts/fetch-data.mjs`, `scripts/xmltv.mjs` (fonctions pures), `tests/xmltv.test.ts` · Modify `.github/workflows/deploy.yml`, `package.json` (script `data`)

**Produces :**
```ts
// scripts/xmltv.mjs
parseXmltvDate(s: string): string                                   // '20261206210500 +0100' → '2026-12-06T20:05:00.000Z'
extractProgrammes(xmlChunk: string, channels: Map<string,string>): TvProgramme[]  // blocs <programme> complets du morceau
isSportLive(text: string): boolean                                   // mots-clés sport, sans Avant-match/Débrief/Mag/Action/Extra/Top Plays/On Fire
TvProgramme = { start: string; channel: string; text: string }
FR_CHANNELS: string[]  // liste blanche des noms affichés
```
- [ ] Tests : conversion de date (+0100 et +0200) ; `extractProgrammes` sur un extrait réel : garde « Toulon / Bordeaux-Bègles » sur Canal+, ignore Canal+ Suisse et RDS2 ; `isSportLive('Avant-match Top 14 …') === false` ; `isSportLive('Basket-ball : NBA Miami Heat / Washington Wizards') === true`.
- [ ] Rouge → implémentation → vert.
- [ ] `fetch-data.mjs` : (a) LNB : journées 1→N via `eventsround`, 2,1 s d'écart, arrêt après deux journées vides, sortie `public/data/lnb.json` = `{ updated, events: [...] }` (événements bruts de TheSportsDB, champs utiles seulement) ; (b) TV : lecture en flux de `xmltv.xml` (chemin en argument), `tv.json` = `{ updated, programmes }` limité à J-1…J+8. Toute erreur → fichier vide valide, code de sortie 0.
- [ ] Workflow : `schedule: '23 */3 * * *'` ; étapes `curl xmltv.zip | unzip` puis `node scripts/fetch-data.mjs` avant le build ; job `keepalive` le premier du mois (commit vide sur la branche `keepalive`, `permissions: contents: write` sur ce job seulement).
- [ ] Vérification locale : `node scripts/fetch-data.mjs <xmltv.xml>` produit deux fichiers non vides. Commit.

### Task 2 : Fournisseur Betclic Élite
**Files :** Create `src/providers/tsdb.ts`, `tests/tsdb.test.ts`, `tests/fixtures/tsdb-round10.json` · Modify `src/config/competitions.ts` (ajout `betclic`, provider `tsdb`, `params.league='4423'`), `src/providers/index.ts`, `index.html` (CSP)

**Produces :**
```ts
parseTsdbEvents(json: unknown, comp: Competition): Match[]  // throw si events n'est pas un tableau ; ids 'tsdb:<idEvent>', équipes 'tsdb:<idHomeTeam>'
fetchTsdbDay(comp, day): Promise<Match[]>                   // ./data/lnb.json (TTL 30 min) + relecture en direct de la journée du jour
fetchTsdbTeams(comp): Promise<Team[]>
```
Statut : `FT`/`AOT` → final ; `NS`/`TBD` → scheduled (ou live si l'heure de début est passée de moins de 2 h 30) ; `PST`/`CANC` → postponed ; autre (Q1…) → live.
- [ ] Tests : fixture journée 10 → Élan Béarnais–Paris Basketball à `2026-12-06T18:00:00.000Z`, scheduled ; Saint-Quentin 77–113 Nanterre, final ; payload `{}` → throw (Review Focus 4).
- [ ] Rouge → implémentation → vert. Commit.

### Task 3 : Correspondance TV
**Files :** Create `src/data/tv.ts`, `tests/tv.test.ts` · Modify `src/types.ts` (`Match.tv`), `src/providers/euroleague.ts` (diffuseurs FR), `src/data/useDayMatches.ts` (enrichissement)

**Produces :**
```ts
normalize(s: string): string                                      // minuscules, sans accents ni ponctuation
teamKeys(name: string): string[]                                  // mots distinctifs + alias
attachTv(matches: Match[], programmes: TvProgramme[]): Match[]    // ajoute tv exact ; défauts habituels (LoL → Twitch)
fetchTvGuide(): Promise<TvProgramme[]>                            // ./data/tv.json, TTL 1 h, [] si absent
```
- [ ] Tests : Toulon–Bordeaux Begles (ESPN) ↔ « Toulon / Bordeaux-Bègles » Canal+ 20:05Z → `[{name:'Canal+', exact:true}, …]` ; rediffusion du lendemain ignorée (RF1) ; Élan Béarnais ↔ « Pau-Orthez / Paris Basketball » (RF2) ; deux matchs Top 14 à 15:30Z reçoivent chacun leur Canal+ Live (RF3) ; match LoL sans programme → `[{name:'Twitch', exact:false}]` ; EuroLeague avec diffuseur FR → exact.
- [ ] Rouge → implémentation → vert. Commit.

### Task 4 : Affichage + vérification + publication
**Files :** Modify `src/ui/MatchCard.tsx`, `README.md`
- [ ] Ligne « 📺 chaîne » sous l'heure (2 chaînes maximum, puis « +n »), en gris si `exact` est faux.
- [ ] `npm test`, `npm run build`, vérification en navigateur avec des `lnb.json`/`tv.json` générés localement, puis `git push` et contrôle du déploiement.
