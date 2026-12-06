import type { Competition } from '../config/competitions';
import type { DayKey, Match, Team } from '../types';
import { fetchEspnDay, fetchEspnTeams } from './espn';
import { fetchEuroleagueDay, fetchEuroleagueTeams } from './euroleague';
import { fetchLeaguepediaDay, fetchLeaguepediaTeams } from './leaguepedia';

export interface DayResult {
  matches: Match[];
  /** ids des compétitions dont la source a échoué */
  failed: string[];
}

export async function fetchDay(comps: Competition[], day: DayKey): Promise<DayResult> {
  const lol = comps.filter((c) => c.provider === 'leaguepedia');
  const jobs: { ids: string[]; p: Promise<Match[]> }[] = comps
    .filter((c) => c.provider !== 'leaguepedia')
    .map((c) => ({ ids: [c.id], p: c.provider === 'espn' ? fetchEspnDay(c, day) : fetchEuroleagueDay(c, day) }));
  // Leaguepedia : une seule requête pour toutes les ligues LoL
  if (lol.length) jobs.push({ ids: lol.map((c) => c.id), p: fetchLeaguepediaDay(lol, day) });
  const res = await Promise.allSettled(jobs.map((j) => j.p));
  const matches: Match[] = [];
  const failed: string[] = [];
  res.forEach((r, i) => (r.status === 'fulfilled' ? matches.push(...r.value) : failed.push(...jobs[i].ids)));
  return { matches, failed };
}

export async function fetchTeams(comps: Competition[]): Promise<Team[]> {
  const lol = comps.filter((c) => c.provider === 'leaguepedia');
  const jobs = comps
    .filter((c) => c.provider !== 'leaguepedia')
    .map((c) => (c.provider === 'espn' ? fetchEspnTeams(c) : fetchEuroleagueTeams(c)));
  jobs.push(fetchLeaguepediaTeams(lol));
  const res = await Promise.allSettled(jobs);
  const teams = new Map<string, Team>();
  for (const r of res) if (r.status === 'fulfilled') for (const t of r.value) if (!teams.has(t.id)) teams.set(t.id, t);
  return [...teams.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}
