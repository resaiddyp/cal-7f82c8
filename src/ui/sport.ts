import type { Sport } from '../types';

export const sportColor: Record<Sport, string> = {
  basketball: 'var(--color-basketball)',
  rugby: 'var(--color-rugby)',
  lol: 'var(--color-lol)',
};

export const haptic = () => {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* iOS : pas de vibration web, sans conséquence */
  }
};
