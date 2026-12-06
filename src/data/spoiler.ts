import { create } from 'zustand';
import type { Match } from '../types';

/** Score masqué : mode sans spoiler actif, match commencé, carte pas encore dévoilée. */
export const scoreHidden = (m: Match, hideScores: boolean, revealed: ReadonlySet<string>) =>
  hideScores && (m.status === 'live' || m.status === 'final') && !revealed.has(m.id);

/** Matchs dévoilés d'un toucher, le temps de la session (rien n'est gardé après fermeture). */
export const useRevealed = create<{ ids: Set<string>; reveal: (id: string) => void }>()((set) => ({
  ids: new Set(),
  reveal: (id) => set((s) => ({ ids: new Set(s.ids).add(id) })),
}));
