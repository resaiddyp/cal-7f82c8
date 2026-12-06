# Betclic Élite + chaînes TV — Design

Date : 2026-12-06 · Statut : approuvé par l'utilisateur (« Oui, on y va ») · Complète `2026-12-06-calendrier-sport-design.md`

## Intention

1. Ajouter la Betclic Élite (Pro A française) au calendrier.
2. Afficher sur chaque match la chaîne française ou la plateforme qui le diffuse.

Contraintes inchangées : gratuit, sans clé privée, rien de sensible dans le dépôt public.

## Sources (vérifiées le 2026-12-06)

| Besoin | Source | Remarques |
|---|---|---|
| Betclic Élite, calendrier | TheSportsDB, clé publique de test `123`, `eventsround.php?id=4423&r=N&s=2026-2027` | 8 matchs par journée, `strTimestamp` en UTC, scores, statut (`NS`, `FT`…), logos. CORS `*`. `eventsseason` est limité à 15 matchs avec cette clé, d'où l'interrogation journée par journée. |
| Chaînes TV (tous sports) | Guide xmltvfr.fr, `xmltv/xmltv.zip` (17 Mo, ~134 Mo décompressé, mis à jour chaque nuit, environ 8 jours d'avance) | Contient Canal+ (et Live 1–19), beIN SPORTS 1–3 et MAX, DAZN 1–5, La Chaîne L'Équipe, France 2/3, TF1, Eurosport, RMC Sport… robots.txt : `use=reference`. |
| Chaînes EuroLeague/EuroCup | Flux EuroLeague déjà utilisé, champ `broadcasters` (`countryCode: FR`) | Exact, match par match. |

Approches écartées :
- l'API officielle LNB : clé privée exigée ;
- la page calendrier de lnb.fr : rendue côté navigateur, aucune donnée dans le HTML ;
- `cdn.nba.com` : renvoie 403 aux clients automatiques ;
- les diffuseurs fournis par ESPN : américains uniquement.

## Architecture

**Robot** : GitHub Actions, dans le workflow de déploiement existant, avec en plus un déclenchement planifié toutes les 3 heures.
- Script `scripts/fetch-data.mjs` (Node, sans dépendance). Il produit `public/data/lnb.json` et `public/data/tv.json` avant `vite build`. Rien n'est commité : les données sont reconstruites à chaque déploiement.
- `lnb.json` : tous les matchs de la saison, journées 1 à N (arrêt après deux journées vides), 2,1 s entre deux requêtes (limite gratuite de TheSportsDB).
- `tv.json` : programmes du guide limités aux **chaînes françaises en liste blanche** et aux **mots-clés sportifs**, sans les magazines ni les émissions d'avant-match ou de débrief. Champs : `start` (ISO UTC), `channel`, `text` (titre et sous-titre).
- Si le robot échoue, il écrit des fichiers vides valides et le déploiement continue.
- **Maintien en vie** : GitHub suspend les tâches planifiées d'un dépôt public sans activité depuis 60 jours. Le premier de chaque mois, le robot pousse donc un commit vide sur une branche `keepalive`.

**App** :
- Nouveau fournisseur `tsdb` pour la Betclic Élite :
  - il lit `./data/lnb.json` (même origine, cache de 30 min) ;
  - pour aujourd'hui, si un match du jour n'est pas terminé, il relit en direct la journée concernée sur TheSportsDB (cache de 10 min), ce qui donne les scores du jour.
- Chaînes TV : `Match.tv?: { name: string; exact: boolean }[]`.
  - Valeur **exacte** si elle vient du flux EuroLeague ou si un programme du guide correspond au match. Correspondance : écart de début compris entre −20 et +45 min, mot du sport ou de la compétition présent, au moins une équipe reconnue (texte normalisé, plus une table d'alias : Élan Béarnais/Pau, Stade Toulousain/Toulouse, Lyon-Villeurbanne/ASVEL…). Plusieurs chaînes possibles, la principale en premier ; les flux « Canal+ Live N » sont étiquetés comme tels.
  - Valeur **habituelle** (`exact: false`) sinon, uniquement là où c'est sûr : LoL → Twitch.
- Affichage : une ligne « 📺 beIN SPORTS 1 » sous l'heure, en gris pour une valeur habituelle.
- CSP : ajouter `https://www.thesportsdb.com` dans `connect-src`.

## Non-objectifs

- Plateformes de streaming match par match (Prime Video, NBA League Pass, DAZN app) quand le guide ne les mentionne pas.
- Matchs de Betclic Élite au-delà de la saison régulière si TheSportsDB les numérote autrement (playoffs).

## Laissé au développeur

- Liste blanche exacte des chaînes, mots-clés d'exclusion, ordre de priorité des chaînes.
- Seuils de la correspondance, sous réserve des tests.
