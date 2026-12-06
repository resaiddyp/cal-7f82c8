# Calendrier Sport — Design

Date : 2026-12-06 · Statut : en attente de validation · Dossier du projet : `D:\CLAUDE\Travail\CalendrierSport`

## Intention

Une app perso, pour iPhone, qui rassemble sur un seul calendrier les matchs de basket (tous championnats), de rugby et de League of Legends, clubs **et** équipes nationales. On peut marquer des équipes favorites et filtrer dessus. D'autres sports s'ajouteront plus tard.

Usage strictement personnel : pas d'App Store, pas de comptes utilisateurs.

## Contraintes (posées par l'utilisateur)

- Aucun coût : pas de compte Apple Developer, pas de Mac, pas d'API payante.
- Testable sur le PC Windows.
- Installable sur l'iPhone (icône sur l'écran d'accueil, plein écran).
- Le plus simple possible, et le plus joli possible.

## Approches envisagées

| Approche | Pour | Contre | Verdict |
|---|---|---|---|
| **Web app installable (PWA)** | Gratuite, testable sur PC, s'installe sur iPhone via « Sur l'écran d'accueil », pas de PC allumé ensuite | Rendu un peu moins natif (compensé par un design soigné style iOS) | **Retenue** |
| Expo / React Native | Rendu natif | Installation durable impossible sans compte Apple payant ; Expo Go exige le PC allumé | Écartée (contrainte coût) |
| Swift / SwiftUI | Qualité maximale | Impossible sans Mac | Écartée |

## Sources de données (vérifiées le 2026-12-06, toutes gratuites, sans clé payante, CORS ouvert)

| Source | Couverture | Remarques |
|---|---|---|
| ESPN `site.api.espn.com/apis/site/v2/sports/{sport}/{ligue}/scoreboard?dates=AAAAMMJJ` | **Basket** : NBA, WNBA, NCAA, NBL, Coupe du monde FIBA (sélections). **Rugby** : Top 14 (270559), Premiership (267979), URC (270557), Champions Cup (271937), Six Nations (180659), Rugby Championship (244293), Coupe du monde (164205), Test matchs internationaux (289234) | Une requête **par jour** et par ligue (les plages de dates renvoient 400). API non officielle. |
| Euroleague `api-live.euroleague.net/v2/competitions/{E\|U}/seasons/{E2026}/games` | EuroLeague, EuroCup | API officielle publique |
| LoL Esports `esports-api.lolesports.com/persisted/gw/getSchedule` (clé publique du site) | LEC, LFL, LCK, LPL, LTA, Worlds, MSI… | API non officielle, pagination par jetons |

TheSportsDB a été écarté : la clé gratuite renvoie 1 match « à venir » par ligue.

**Trou connu** : Betclic Élite (Pro A française) n'est sur aucune source gratuite trouvée. Ce sera un ajout ultérieur si une source apparaît.

## Ce qui est construit

### Écrans (barre d'onglets en bas, style iOS)

1. **Calendrier** — bandeau de jours qui défile horizontalement (aujourd'hui sélectionné), en dessous la liste des matchs du jour groupés par compétition. Chaque carte : logos et noms des deux équipes, heure locale (Europe/Paris), ou score + état (« En direct », « Terminé »). Interrupteur en haut **Tous / Mes équipes**, puis pastilles de filtre par sport (Basket, Rugby, LoL).
2. **Mes équipes** — recherche d'équipes, étoile pour ajouter/retirer des favoris, liste des favoris avec leur prochain match.
3. **Réglages** — compétitions affichées (cocher/décocher par sport), thème clair/sombre/auto, vider le cache.

```
┌─────────────────────────────┐
│ Calendrier     [Tous|Mes ★] │
│ (Basket)(Rugby)(LoL)        │
│ Ven Sam [Dim] Lun Mar Mer   │
│  5   6   7    8   9   10    │
├─────────────────────────────┤
│ 🏀 NBA                      │
│ ┌─────────────────────────┐ │
│ │ ◉ Celtics    01:30  ★   │ │
│ │ ◉ Pistons               │ │
│ └─────────────────────────┘ │
│ 🏉 Top 14                   │
│ ┌─────────────────────────┐ │
│ │ ◉ Toulouse   21 – 14 FT │ │
│ │ ◉ Racing 92             │ │
│ └─────────────────────────┘ │
├─────────────────────────────┤
│  📅 Calendrier  ★ Équipes  ⚙ │
└─────────────────────────────┘
```

### Architecture

- **Pile technique (mon choix, accepté par l'utilisateur, qui installe Node.js LTS)** : Vite + React + TypeScript, Tailwind CSS, Framer Motion (transitions, glissement entre les jours, retours tactiles), `vite-plugin-pwa` (manifest, icônes, service worker). Tests avec Vitest. Déploiement automatique sur GitHub Pages par GitHub Actions (gratuit).
- **Sécurité** : données externes toujours rendues comme du texte (pas de `dangerouslySetInnerHTML`) ; CSP limitant les connexions à ESPN, Euroleague et LoL Esports ; aucune donnée envoyée nulle part ; double authentification recommandée sur le compte GitHub.
- **Modèle commun** : `Match { id, sport, competition, start, status, home, away, score?, venue? }`, `Team { id, name, logo, sport, isNational }`.
- **Un fournisseur par source** (`providers/espn.ts`, `providers/euroleague.ts`, `providers/lolesports.ts`) qui traduit la réponse brute vers le modèle commun.
- **Registre des sports et compétitions** (`config/sports.ts`) : chaque compétition déclare son sport, son fournisseur et ses paramètres. **Ajouter un sport = ajouter des entrées au registre** (plus un fournisseur si la source est nouvelle). Le football ou le hand, par exemple, existent déjà chez ESPN.
- **Cache** : réponses gardées en IndexedDB/localStorage avec une durée de vie (≈ 10 min pour aujourd'hui, 6 h pour les jours futurs, permanent pour les jours passés terminés). On ne charge que le jour affiché, plus le préchargement des voisins.
- **Favoris et réglages** : stockés en local sur l'appareil (`localStorage`). Pas de synchronisation PC ↔ iPhone (non demandée).
- **Équipes nationales** : traitées comme des équipes ordinaires, avec un drapeau « sélection » qui permet de les retrouver dans la recherche.

### Tester et installer

- **Sur le PC** : `npm run dev`, puis http://localhost:5173 dans le navigateur (vue mobile). Test possible sur l'iPhone via le Wi-Fi local avec `npm run dev -- --host`.
- **Sur l'iPhone** : hébergement statique gratuit (GitHub Pages, avec un compte GitHub gratuit, adresse discrète). Dans Safari, *Partager → Sur l'écran d'accueil*. Un guide pas à pas sera fourni dans le README.

## Objectifs / non-objectifs / anti-objectifs

- **Objectifs** : calendrier multi-sports fiable, filtre par favoris, beau sur iPhone (respect des zones sûres, mode sombre), sports ajoutables facilement.
- **Non-objectifs** : notifications push, comptes, synchronisation, statistiques détaillées, diffusion TV.
- **Anti-objectifs** : toute dépendance payante ; une app lente à l'ouverture (le cache doit afficher quelque chose immédiatement).

## Laissé à l'appréciation du développeur

- Détail visuel (couleurs, typographie système `-apple-system`, animations légères).
- Stratégie exacte de pagination LoL et de mappage des IDs de saison Euroleague.
- Gestion d'erreur par source : si une source tombe, les autres s'affichent quand même, avec un petit bandeau discret.
