import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Sport, Team } from '../types';

export type Theme = 'auto' | 'light' | 'dark';

interface Prefs {
  favorites: Record<string, Team>;
  enabled: Record<string, boolean>;
  theme: Theme;
  sports: Sport[];
  competitions: string[];
  favoritesOnly: boolean;
  /** mode sans spoiler : scores masqués */
  hideScores: boolean;
  toggleFavorite: (t: Team) => void;
  setEnabled: (id: string, on: boolean) => void;
  setTheme: (t: Theme) => void;
  toggleSport: (s: Sport) => void;
  toggleCompetition: (id: string) => void;
  setFavoritesOnly: (b: boolean) => void;
  setHideScores: (b: boolean) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      favorites: {},
      enabled: {},
      theme: 'auto',
      sports: [],
      competitions: [],
      favoritesOnly: false,
      hideScores: false,
      toggleFavorite: (t) =>
        set((s) => {
          const favorites = { ...s.favorites };
          if (favorites[t.id]) delete favorites[t.id];
          else favorites[t.id] = t;
          return { favorites };
        }),
      setEnabled: (id, on) => set((s) => ({ enabled: { ...s.enabled, [id]: on } })),
      setTheme: (theme) => set({ theme }),
      toggleSport: (sp) =>
        set((s) => ({ sports: s.sports.includes(sp) ? s.sports.filter((x) => x !== sp) : [...s.sports, sp] })),
      toggleCompetition: (id) =>
        set((s) => ({
          competitions: s.competitions.includes(id) ? s.competitions.filter((x) => x !== id) : [...s.competitions, id],
        })),
      setFavoritesOnly: (favoritesOnly) => set({ favoritesOnly }),
      setHideScores: (hideScores) => set({ hideScores }),
    }),
    {
      name: 'cal-prefs',
      version: 3,
      // v1 → v2 : championnats filtrés ; v2 → v3 : mode sans spoiler
      migrate: (state) => ({ competitions: [], hideScores: false, ...(state as object) }) as unknown as Prefs,
    },
  ),
);
