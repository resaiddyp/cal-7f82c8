import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COMPETITIONS, competitionById, type Competition } from '../config/competitions';
import { fetchDay } from '../providers';
import { peekCache, cached, invalidate } from '../lib/cache';
import { addDays } from '../lib/dates';
import { usePrefs } from '../store/prefs';
import { isEnabled } from './filters';
import { attachTv, fetchTvGuide } from './tv';
import type { DayKey, Match } from '../types';

export function useActiveCompetitions(): Competition[] {
  const enabled = usePrefs((s) => s.enabled);
  return useMemo(() => COMPETITIONS.filter((c) => isEnabled(c, enabled)), [enabled]);
}

const snapKey = (day: DayKey, comps: Competition[]) => `day:${day}:${comps.map((c) => c.id).join(',')}`;

async function load(day: DayKey, comps: Competition[]) {
  const [raw, guide] = await Promise.all([fetchDay(comps, day), fetchTvGuide()]);
  const r = { ...raw, matches: attachTv(raw.matches, guide) };
  // instantané du jour, pour un affichage immédiat à la prochaine ouverture (même hors-ligne)
  if (r.failed.length < comps.length) await cached(snapKey(day, comps), 0, async () => r.matches);
  return r;
}

/** Marque comme expirées les données d'un jour (toutes compétitions, ou seulement celles données). */
function invalidateDay(day: DayKey, only?: Set<string>) {
  const espnDays = [day, addDays(day, -1)];
  invalidate((k) => {
    const [kind, id, d] = k.split(':');
    if (kind === 'espn') return (!only || only.has(id)) && espnDays.includes(d);
    if (kind === 'el') return !only || [...only].some((c) => competitionById(c)?.provider === 'euroleague');
    if (kind === 'tsdb') return !only || only.has('betclic');
    if (kind === 'lp') return !only || [...only].some((c) => competitionById(c)?.provider === 'leaguepedia');
    return false;
  });
}

export function useDayMatches(day: DayKey) {
  const comps = useActiveCompetitions();
  const [matches, setMatches] = useState<Match[]>(() => peekCache<Match[]>(snapKey(day, comps)) ?? []);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<Competition[]>([]);
  const [tick, setTick] = useState(0);
  const req = useRef(0);
  const shown = useRef('');

  useEffect(() => {
    const id = ++req.current;
    const key = snapKey(day, comps);
    const snap = peekCache<Match[]>(key);
    // nouveau jour ou nouvelles compétitions : affichage immédiat de l'instantané (pas à chaque actualisation)
    if (shown.current !== key) {
      shown.current = key;
      setMatches(snap ?? []);
    }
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

  // rafraîchissement automatique des compétitions ayant un match en direct
  const live = useMemo(
    () => [...new Set(matches.filter((m) => m.status === 'live').map((m) => m.competitionId))].sort().join(','),
    [matches],
  );
  useEffect(() => {
    if (!live) return;
    const i = setInterval(() => {
      invalidateDay(day, new Set(live.split(',')));
      setTick((x) => x + 1);
    }, 60_000);
    return () => clearInterval(i);
  }, [live, day]);

  const refresh = useCallback(() => {
    invalidateDay(day);
    setTick((x) => x + 1);
  }, [day]);
  return { matches, loading, failed, refresh };
}
