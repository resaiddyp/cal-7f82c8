import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COMPETITIONS, competitionById, type Competition } from '../config/competitions';
import { fetchDay } from '../providers';
import { peekCache, cached } from '../lib/cache';
import { addDays } from '../lib/dates';
import { usePrefs } from '../store/prefs';
import { isEnabled } from './filters';
import type { DayKey, Match } from '../types';

export function useActiveCompetitions(): Competition[] {
  const enabled = usePrefs((s) => s.enabled);
  return useMemo(() => COMPETITIONS.filter((c) => isEnabled(c, enabled)), [enabled]);
}

const snapKey = (day: DayKey, comps: Competition[]) => `day:${day}:${comps.map((c) => c.id).join(',')}`;

async function load(day: DayKey, comps: Competition[]) {
  const r = await fetchDay(comps, day);
  // instantané du jour, pour un affichage immédiat à la prochaine ouverture (même hors-ligne)
  if (r.failed.length < comps.length) await cached(snapKey(day, comps), 0, async () => r.matches);
  return r;
}

export function useDayMatches(day: DayKey) {
  const comps = useActiveCompetitions();
  const [matches, setMatches] = useState<Match[]>(() => peekCache<Match[]>(snapKey(day, comps)) ?? []);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<Competition[]>([]);
  const [tick, setTick] = useState(0);
  const req = useRef(0);

  useEffect(() => {
    const id = ++req.current;
    const snap = peekCache<Match[]>(snapKey(day, comps));
    setMatches(snap ?? []);
    setLoading(true);
    load(day, comps)
      .then((r) => {
        if (id !== req.current) return;
        // tout a échoué (hors-ligne sans cache) : on garde l'instantané plutôt qu'un écran vide
        if (r.failed.length < comps.length || !snap) setMatches(r.matches);
        setFailed(r.failed.map((f) => competitionById(f)!).filter(Boolean));
      })
      .finally(() => id === req.current && setLoading(false));
    // préchargement des jours voisins (silencieux)
    const t = setTimeout(() => {
      void load(addDays(day, 1), comps).catch(() => {});
      void load(addDays(day, -1), comps).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [day, comps, tick]);

  // rafraîchissement automatique pendant les matchs en direct
  const hasLive = matches.some((m) => m.status === 'live');
  useEffect(() => {
    if (!hasLive) return;
    const i = setInterval(() => setTick((x) => x + 1), 60_000);
    return () => clearInterval(i);
  }, [hasLive]);

  const refresh = useCallback(() => setTick((x) => x + 1), []);
  return { matches, loading, failed, refresh };
}
