import { useEffect, useState } from 'react';
import { COMPETITIONS } from '../config/competitions';
import { fetchTeams } from '../providers';
import type { Team } from '../types';

/** Toutes les compétitions (pas seulement celles affichées), pour pouvoir suivre n'importe quelle équipe. */
export function useTeams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    fetchTeams(COMPETITIONS.filter((c) => c.defaultEnabled || c.provider !== 'leaguepedia'))
      .then((t) => alive && setTeams(t))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);
  return { teams, loading };
}
