# Architecture de Calendrier Sport

Rien ne tourne sur un serveur payant : un **robot GitHub** prépare les données lentes à récupérer, et **l'app sur l'iPhone** interroge elle-même les sources en temps réel.

```mermaid
flowchart LR
  subgraph Robot["Robot GitHub Actions (toutes les 3 h)"]
    R[scripts/fetch-data.ts]
  end
  TSDB1[TheSportsDB<br/>calendrier Betclic Élite] --> R
  XML[xmltvfr.fr<br/>programme télé FR] --> R
  R --> GP[GitHub Pages<br/>site + data/lnb.json + data/tv.json]
  GP --> APP[App iPhone PWA<br/>installée via Safari]
  subgraph Direct["Appels directs depuis le téléphone"]
    ESPN[ESPN<br/>NBA, rugby…]
    EL[EuroLeague<br/>Euroligue, Eurocup]
    LP[Leaguepedia<br/>League of Legends]
    TSDB2[TheSportsDB<br/>scores Betclic en direct]
  end
  APP --> ESPN & EL & LP & TSDB2
```

## Sources interrogées

| Source | Adresse | Appelée par | Fréquence | Ce qu'on y prend |
|---|---|---|---|---|
| ESPN | `site.api.espn.com` | l'iPhone | à l'ouverture, puis toutes les 60 s pendant un match en direct ; classements toutes les 30 min | NBA, WNBA, NCAA, Coupe du monde FIBA, tout le rugby (Top 14, Champions Cup, Six Nations, Premiership…), tours de la NBA Cup, classements (`/apis/v2/…/standings`) |
| EuroLeague (flux officiel) | `feeds.incrowdsports.com` | l'iPhone | idem | Euroligue, Eurocup, diffuseurs français officiels, classement EuroLeague (dernière journée jouée) |
| Leaguepedia | `lol.fandom.com` | l'iPhone | une requête par semaine affichée, espacée (limite de débit) | LEC, LFL, Worlds, MSI, LCK… |
| TheSportsDB | `www.thesportsdb.com` | le robot, et l'iPhone pour le direct | robot toutes les 3 h ; iPhone toutes les 10 min les jours de match | calendrier et scores Betclic Élite (clé publique de test `123`) |
| xmltvfr.fr | `xmltvfr.fr` | le robot uniquement | toutes les 3 h (le fichier source est mis à jour une fois par jour, vers 5 h) | programme télé français, filtré sur les chaînes sport |
| GitHub Pages | `resaiddyp.github.io/cal-7f82c8` | l'iPhone | à l'ouverture | l'app et les fichiers du robot (`lnb.json`, `tv.json`) |

## Fonctionnement dans l'app

1. **Matchs du jour** : récupérés auprès des sources ci-dessus, selon les compétitions activées (`src/config/competitions.ts`).
2. **Chaînes TV** (`src/data/tv.ts`) : un programme du guide est associé à un match si les deux équipes figurent dans son titre et s'il commence entre 20 min avant et 45 min après le coup d'envoi. Des alias gèrent les noms différents (Élan Béarnais = Pau-Orthez, Stade Toulousain = Toulouse…).
3. **Diffuseurs connus** ajoutés au guide : EuroLeague (flux officiel), Prime Video pour la phase finale de la NBA Cup (détectée via ESPN) et les matchs annoncés (`src/config/prime-nba.ts`), Twitch par défaut pour le LoL (affiché « habituel »).
4. **Filtres** : sports, championnats, équipes favorites ; préférences gardées sur le téléphone.
5. **Classements** (`src/data/standings.ts`) : ESPN (NBA, WNBA, NBL, rugby), EuroLeague officiel ; Betclic Élite calculé à partir des résultats du robot (victoires, puis différence de points). Pas de classement pour l'EuroCup, le LoL et les tournois à élimination.
6. **Mode sans spoiler** (`src/data/spoiler.ts`) : scores des matchs en cours ou terminés et classements masqués ; un toucher dévoile un match, le temps de la session.
7. **Cache local** : les données sont gardées sur le téléphone (passé : toujours ; aujourd'hui : 10 min ; à venir : jusqu'à 6 h), ce qui limite les appels et permet un affichage même avec un mauvais réseau.

## Robot (`.github/workflows/deploy.yml`)

- Se lance à chaque modification du code, toutes les 3 h, ou à la main.
- Télécharge le programme télé, interroge TheSportsDB journée par journée (2,1 s d'écart, attente en cas de limite ou d'erreur serveur), puis construit et publie le site.
- En cas d'échec de TheSportsDB, il garde la version déjà publiée de `lnb.json`.
- Un job `keepalive` pousse un commit vide le 1er du mois sur la branche `keepalive`, pour que GitHub ne suspende pas les tâches planifiées.

## Sécurité et limites

- Aucune clé secrète, aucun compte payant ; les sources ne reçoivent que des requêtes du type « matchs du 6 décembre ».
- Si une source tombe, seule la compétition concernée affiche « indisponible ».
- Programme télé : environ 8 jours d'avance, chaînes télé uniquement (pas les plateformes de streaming, sauf Prime Video NBA et Twitch pour le LoL).
- Prime Video NBA : seuls les matchs annoncés par nom sont connus, la liste complète d'Amazon n'étant publiée qu'en image.
