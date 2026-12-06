import { useEffect, useState } from 'react';
import { COMPETITIONS } from '../config/competitions';
import { usePrefs } from '../store/prefs';
import { isEnabled } from './filters';
import { fetchTeams } from '../providers';
import type { Team } from '../types';

/**
 * Compétitions basket/rugby toutes chargées (on peut suivre une équipe d'une compétition masquée) ;
 * LoL : seulement les ligues affichées, pour ménager la limite de requêtes de Leaguepedia.
 */
export function useTeams() {
  const enabled = usePrefs((s) => s.enabled);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    fetchTeams(COMPETITIONS.filter((c) => c.provider !== 'leaguepedia' || isEnabled(c, enabled)))
      .then((t) => alive && setTeams(t))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return { teams, loading };
}
