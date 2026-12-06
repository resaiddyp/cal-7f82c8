# Calendrier Sport

Application web installable (PWA) pour iPhone : basket, rugby et League of Legends sur un seul calendrier, clubs et équipes nationales, avec filtre « Mes équipes ».

Tout est gratuit : pas de compte Apple, pas de Mac, pas d'API payante.

## Sources de données

| Sport | Compétitions | Source |
|---|---|---|
| Basket | NBA, WNBA, NBL, NCAA, Coupe du monde FIBA | ESPN |
| Basket | EuroLeague, EuroCup | flux officiel EuroLeague |
| Basket | Betclic Élite | FFBB via ffbb-api.desimone.fr (résultats et classement officiels) + TheSportsDB (logos, direct), préparé par le robot |
| Rugby | Top 14, Champions Cup, Six Nations, Test-matchs, Coupe du monde, Rugby Championship, Premiership, URC | ESPN |
| LoL | LEC, LFL, Worlds, MSI, First Stand, EWC, LCK, LPL, LCP, LCS, CBLOL | Leaguepedia (CC BY-SA) |

**Chaînes TV** : la ligne 📺 sous un match vient du guide TV français [xmltvfr.fr](https://xmltvfr.fr) (Canal+, beIN, DAZN, L'Équipe, France TV, Eurosport…), sur environ 8 jours, et des diffuseurs officiels pour l'EuroLeague. En gris avec « (habituel) » : diffuseur habituel, sans programme confirmé (LoL → Twitch). Pas de ligne : rien de trouvé (souvent le cas au-delà d'une semaine ou pour les plateformes de streaming).

**Robot de données** : toutes les 6 h, GitHub Actions télécharge le calendrier, les résultats et le classement officiels de la Betclic Élite et le guide TV, puis republie le site (gratuit pour un dépôt public ; personne d'autre ne peut le lancer). Pour le faire tourner en local : `node scripts/fetch-data.ts chemin/vers/xmltv.xml` (≈ 2 min).

Ces API sont publiques mais non garanties : si l'une change, le reste de l'app continue de marcher.

## Utilisation

- **Tous / Mes équipes** : tous les matchs, ou seulement ceux de tes favoris (onglet Équipes, étoile).
- **Pastilles de sport** : choisis un ou plusieurs sports, puis une rangée de **championnats** apparaît (ex. seulement Top 14, ou seulement NBA). Le choix se fait sport par sport : sans championnat coché, tout le sport s'affiche.
- Glisse la liste à gauche/droite pour changer de jour ; l'icône calendrier permet de sauter à une date.
- **Classements** (onglet trophée) : NBA, WNBA, Betclic Élite, EuroLeague, Top 14, Champions Cup, Premiership, URC, Six Nations… Tes équipes favorites sont surlignées. Le classement Betclic Élite est le classement officiel FFBB (calculé à partir des résultats si la FFBB ne répond pas).
- **Mode sans spoiler** (pastille « Sans spoiler » en haut du calendrier, ou Réglages → Scores) : les scores des matchs en cours ou terminés et les classements sont masqués ; touche « Score » sur un match pour le dévoiler.
- Thème : pastille en haut du calendrier (Auto → Clair → Sombre) ou Réglages.
- Réglages : compétitions affichées.

## Tester sur le PC

```powershell
npm install
npm run dev
```

Ouvre http://localhost:5173. Pour une vue téléphone : F12 → icône mobile.

Tests automatiques : `npm test`.

## Tester sur l'iPhone sans rien publier

PC et iPhone sur le même Wi-Fi :

```powershell
npm run dev -- --host
```

Ouvre dans Safari l'adresse « Network » affichée (ex. `http://192.168.1.20:5173`). L'installation hors-ligne ne fonctionne pas dans ce mode (il faut le HTTPS de l'étape suivante).

## Installer sur l'iPhone (gratuit, une seule fois)

1. Crée un compte sur https://github.com (gratuit) et **active la double authentification** (Settings → Password and authentication).
2. Crée un dépôt **public** avec un nom discret, par ex. `cal-x7k2` (New repository, sans README).
3. Dans ce dossier :
   ```powershell
   git remote add origin https://github.com/TON-PSEUDO/cal-x7k2.git
   git push -u origin main
   ```
4. Sur GitHub : dépôt → Settings → Pages → Source : **GitHub Actions**. Attends 1–2 min (onglet Actions, coche verte).
5. Sur l'iPhone, ouvre **dans Safari** `https://TON-PSEUDO.github.io/cal-x7k2/`.
6. Bouton Partager → **Sur l'écran d'accueil** → Ajouter.

L'app s'ouvre en plein écran et se met à jour automatiquement à chaque `git push`.

## Ajouter un sport ou une compétition

Tout se passe dans `src/config/competitions.ts` :

- **Nouvelle compétition d'un sport existant** : une ligne dans `COMPETITIONS` (ex. Pro D2 si ESPN la propose).
- **Nouveau sport** : l'ajouter au type `Sport` (`src/types.ts`), à `SPORTS` et à `sportColor` (`src/ui/sport.ts`), puis déclarer ses compétitions. ESPN couvre déjà football (`soccer/fra.1`), hand, hockey, etc. via le fournisseur `espn`.
- Source entièrement nouvelle : écrire un fournisseur dans `src/providers/` (modèle : `euroleague.ts`) et l'ajouter dans `src/providers/index.ts`, puis autoriser son domaine dans la CSP de `index.html`.

## Sécurité

- Les favoris et réglages restent sur l'appareil (`localStorage`), rien n'est envoyé nulle part.
- Les données reçues sont toujours affichées comme du texte (aucune injection HTML possible).
- Une CSP limite les connexions aux trois sources de données.
- Seul ton compte GitHub peut modifier l'app publiée : protège-le avec la double authentification.
