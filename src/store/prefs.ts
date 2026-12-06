import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Sport, Team } from '../types';

export type Theme = 'auto' | 'light' | 'dark';

interface Prefs {
  favorites: Record<string, Team>;
  enabled: Record<string, boolean>;
  theme: Theme;
  sports: Sport[];
  favoritesOnly: boolean;
  toggleFavorite: (t: Team) => void;
  setEnabled: (id: string, on: boolean) => void;
  setTheme: (t: Theme) => void;
  toggleSport: (s: Sport) => void;
  setFavoritesOnly: (b: boolean) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      favorites: {},
      enabled: {},
      theme: 'auto',
      sports: [],
      favoritesOnly: false,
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
      setFavoritesOnly: (favoritesOnly) => set({ favoritesOnly }),
    }),
    { name: 'cal-prefs', version: 1 },
  ),
);
