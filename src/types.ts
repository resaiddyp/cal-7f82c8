export type Sport = 'basketball' | 'rugby' | 'lol';
export type MatchStatus = 'scheduled' | 'live' | 'final' | 'postponed';

export interface Team {
  id: string;
  name: string;
  shortName: string;
  logo?: string;
  sport: Sport;
  isNational: boolean;
}

export interface Match {
  id: string;
  sport: Sport;
  competitionId: string;
  /** ISO 8601, UTC */
  start: string;
  status: MatchStatus;
  statusLabel?: string;
  home: Team;
  away: Team;
  homeScore?: number;
  awayScore?: number;
  /** diffusion en France ; exact = confirmé (source ou guide TV), sinon diffuseur habituel */
  tv?: { name: string; exact: boolean }[];
}

/** 'YYYY-MM-DD' dans le fuseau de l'appareil */
export type DayKey = string;
