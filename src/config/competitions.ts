import type { Sport } from '../types';

export type ProviderId = 'espn' | 'euroleague' | 'leaguepedia' | 'tsdb';

export interface Competition {
  id: string;
  name: string;
  shortName: string;
  sport: Sport;
  provider: ProviderId;
  /** espn: path ; euroleague: code ; leaguepedia: league */
  params: Record<string, string>;
  national: boolean;
  defaultEnabled: boolean;
}

type Def = Omit<Competition, 'sport' | 'provider' | 'national' | 'defaultEnabled'> &
  Partial<Pick<Competition, 'national' | 'defaultEnabled'>>;

const make = (sport: Sport, provider: ProviderId) => (d: Def): Competition => ({
  national: false,
  defaultEnabled: true,
  ...d,
  sport,
  provider,
});

const espnBasket = make('basketball', 'espn');
const elBasket = make('basketball', 'euroleague');
const espnRugby = make('rugby', 'espn');
const lol = make('lol', 'leaguepedia');

/**
 * Registre des compétitions. Pour ajouter un sport : ajouter son nom dans `Sport`
 * (types.ts) + SPORTS ci-dessous, puis déclarer ses compétitions ici.
 * Exemple football ESPN : make('football','espn')({ id:'ligue1', name:'Ligue 1', shortName:'L1', params:{ path:'soccer/fra.1' } })
 */
export const COMPETITIONS: Competition[] = [
  // Basket
  espnBasket({ id: 'nba', name: 'NBA', shortName: 'NBA', params: { path: 'basketball/nba' } }),
  make('basketball', 'tsdb')({ id: 'betclic', name: 'Betclic Élite', shortName: 'Betclic Élite', params: { league: '4423' } }),
  elBasket({ id: 'euroleague', name: 'EuroLeague', shortName: 'EuroLeague', params: { code: 'E' } }),
  elBasket({ id: 'eurocup', name: 'EuroCup', shortName: 'EuroCup', params: { code: 'U' } }),
  espnBasket({ id: 'fiba-wc', name: 'Coupe du monde FIBA', shortName: 'Mondial FIBA', params: { path: 'basketball/fiba' }, national: true }),
  espnBasket({ id: 'wnba', name: 'WNBA', shortName: 'WNBA', params: { path: 'basketball/wnba' } }),
  espnBasket({ id: 'nbl', name: 'NBL (Australie)', shortName: 'NBL', params: { path: 'basketball/nbl' }, defaultEnabled: false }),
  espnBasket({ id: 'ncaam', name: 'NCAA (universitaire US)', shortName: 'NCAA', params: { path: 'basketball/mens-college-basketball' }, defaultEnabled: false }),
  // Rugby
  espnRugby({ id: 'top14', name: 'Top 14', shortName: 'Top 14', params: { path: 'rugby/270559' } }),
  espnRugby({ id: 'champions-cup', name: 'Champions Cup', shortName: 'Champions Cup', params: { path: 'rugby/271937' } }),
  espnRugby({ id: 'six-nations', name: 'Tournoi des Six Nations', shortName: '6 Nations', params: { path: 'rugby/180659' }, national: true }),
  espnRugby({ id: 'tests', name: 'Test-matchs internationaux', shortName: 'Tests', params: { path: 'rugby/289234' }, national: true }),
  espnRugby({ id: 'rwc', name: 'Coupe du monde de rugby', shortName: 'Mondial', params: { path: 'rugby/164205' }, national: true }),
  espnRugby({ id: 'rugby-championship', name: 'Rugby Championship', shortName: 'Rugby Champ.', params: { path: 'rugby/244293' }, national: true }),
  espnRugby({ id: 'prem', name: 'Premiership (Angleterre)', shortName: 'Prem', params: { path: 'rugby/267979' } }),
  espnRugby({ id: 'urc', name: 'United Rugby Championship', shortName: 'URC', params: { path: 'rugby/270557' } }),
  // League of Legends
  lol({ id: 'lec', name: 'LEC', shortName: 'LEC', params: { league: 'LoL EMEA Championship' } }),
  lol({ id: 'lfl', name: 'LFL', shortName: 'LFL', params: { league: 'La Ligue Française' } }),
  lol({ id: 'worlds', name: 'Worlds', shortName: 'Worlds', params: { league: 'World Championship' } }),
  lol({ id: 'msi', name: 'MSI', shortName: 'MSI', params: { league: 'Mid-Season Invitational' } }),
  lol({ id: 'first-stand', name: 'First Stand', shortName: 'First Stand', params: { league: 'First Stand' } }),
  lol({ id: 'ewc', name: 'Esports World Cup', shortName: 'EWC', params: { league: 'Esports World Cup' } }),
  lol({ id: 'lck', name: 'LCK (Corée)', shortName: 'LCK', params: { league: 'LoL Champions Korea' } }),
  lol({ id: 'lpl', name: 'LPL (Chine)', shortName: 'LPL', params: { league: 'Tencent LoL Pro League' }, defaultEnabled: false }),
  lol({ id: 'lcp', name: 'LCP (Pacifique)', shortName: 'LCP', params: { league: 'League of Legends Championship Pacific' }, defaultEnabled: false }),
  lol({ id: 'lcs', name: 'LCS (Amérique du Nord)', shortName: 'LCS', params: { league: 'League of Legends Championship Series' }, defaultEnabled: false }),
  lol({ id: 'cblol', name: 'CBLOL (Brésil)', shortName: 'CBLOL', params: { league: 'Circuit Brazilian League of Legends' }, defaultEnabled: false }),
];

export const SPORTS: { id: Sport; label: string; emoji: string }[] = [
  { id: 'basketball', label: 'Basket', emoji: '🏀' },
  { id: 'rugby', label: 'Rugby', emoji: '🏉' },
  { id: 'lol', label: 'LoL', emoji: '🎮' },
];

const byId = new Map(COMPETITIONS.map((c) => [c.id, c]));
export const competitionById = (id: string) => byId.get(id);
export const competitionOrder = new Map(COMPETITIONS.map((c, i) => [c.id, i]));
