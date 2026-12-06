import { competitionById, competitionOrder, type Competition } from '../config/competitions';
import type { Match, Sport, Team } from '../types';

export function isEnabled(comp: Competition, enabled: Record<string, boolean>): boolean {
  return enabled[comp.id] ?? comp.defaultEnabled;
}

export interface FilterOptions {
  /** vide = tous les sports */
  sports: Sport[];
  /** championnats cochés ; s'appliquent sport par sport, et seulement aux sports sélectionnés */
  competitions: string[];
  favoritesOnly: boolean;
  favorites: Record<string, Team>;
}

export function filterMatches(ms: Match[], o: FilterOptions): Match[] {
  // pour chaque sport sélectionné : les championnats cochés de ce sport (vide = tous)
  const picked = new Map<Sport, Set<string>>();
  for (const id of o.competitions) {
    const c = competitionById(id);
    if (!c || !o.sports.includes(c.sport)) continue;
    picked.set(c.sport, (picked.get(c.sport) ?? new Set()).add(id));
  }
  return ms
    .filter((m) => !o.sports.length || o.sports.includes(m.sport))
    .filter((m) => !picked.has(m.sport) || picked.get(m.sport)!.has(m.competitionId))
    .filter((m) => !o.favoritesOnly || !!o.favorites[m.home.id] || !!o.favorites[m.away.id])
    .sort((a, b) => a.start.localeCompare(b.start));
}

export function groupByCompetition(ms: Match[]): { competition: Competition; matches: Match[] }[] {
  const groups = new Map<string, Match[]>();
  for (const m of ms) groups.set(m.competitionId, [...(groups.get(m.competitionId) ?? []), m]);
  return [...groups.entries()]
    .map(([id, matches]) => ({ competition: competitionById(id)!, matches }))
    .filter((g) => g.competition)
    .sort((a, b) => competitionOrder.get(a.competition.id)! - competitionOrder.get(b.competition.id)!);
}
