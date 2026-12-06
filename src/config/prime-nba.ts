/**
 * Matchs NBA annoncés sur Prime Video en France, saison 2026-2027
 * (sources : annonces Prime Video relayées par Inside Basket et Megazap, octobre 2026).
 * La liste complète d'Amazon n'est publiée qu'en image : on ne garde que les matchs nommés.
 * Les phases finales de la NBA Cup sont reconnues automatiquement (src/providers/espn.ts).
 * La date est approximative (date française ou américaine) : on tolère un jour d'écart.
 */
export const PRIME_NBA: { date: string; teams: [string, string] }[] = [
  { date: '2026-10-24', teams: ['New York Knicks', 'Boston Celtics'] },
  { date: '2026-10-24', teams: ['Houston Rockets', 'San Antonio Spurs'] },
  { date: '2026-10-25', teams: ['Los Angeles Lakers', 'Utah Jazz'] },
  { date: '2026-10-31', teams: ['New York Knicks', 'Philadelphia 76ers'] },
  { date: '2026-10-31', teams: ['Los Angeles Lakers', 'Golden State Warriors'] },
  { date: '2026-11-28', teams: ['Miami Heat', 'New York Knicks'] },
  { date: '2026-11-28', teams: ['Los Angeles Lakers', 'San Antonio Spurs'] },
  { date: '2027-01-14', teams: ['San Antonio Spurs', 'New Orleans Pelicans'] }, // NBA Paris Game, gratuit
  { date: '2027-01-17', teams: ['San Antonio Spurs', 'New Orleans Pelicans'] }, // Manchester, gratuit
  { date: '2027-02-11', teams: ['San Antonio Spurs', 'Oklahoma City Thunder'] },
  { date: '2027-02-13', teams: ['Philadelphia 76ers', 'Oklahoma City Thunder'] },
  { date: '2027-02-27', teams: ['Washington Wizards', 'Utah Jazz'] },
];
