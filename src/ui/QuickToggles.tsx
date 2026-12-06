import { motion } from 'motion/react';
import { usePrefs, type Theme } from '../store/prefs';
import { ContrastIcon, EyeIcon, EyeOffIcon, MoonIcon, SunIcon } from './icons';
import { haptic } from './sport';

const THEMES: { id: Theme; label: string; Icon: typeof SunIcon }[] = [
  { id: 'auto', label: 'Auto', Icon: ContrastIcon },
  { id: 'light', label: 'Clair', Icon: SunIcon },
  { id: 'dark', label: 'Sombre', Icon: MoonIcon },
];

const pill = 'flex h-7 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-semibold transition-colors';

/** Pastilles d'en-tête : mode sans spoiler et thème (auto → clair → sombre). */
export function QuickToggles() {
  const { hideScores, setHideScores, theme, setTheme } = usePrefs();
  const i = THEMES.findIndex((t) => t.id === theme);
  const { label, Icon } = THEMES[i < 0 ? 0 : i];
  return (
    <div className="flex shrink-0 gap-1.5">
      <motion.button whileTap={{ scale: 0.92 }} aria-pressed={hideScores}
        aria-label={hideScores ? 'Mode sans spoiler activé : afficher les scores' : 'Activer le mode sans spoiler'}
        onClick={() => { haptic(); setHideScores(!hideScores); }}
        className={pill}
        style={hideScores
          ? { background: 'var(--color-accent)', color: '#fff' }
          : { background: 'var(--card)', color: 'var(--muted)' }}>
        {hideScores ? <EyeOffIcon width={15} height={15} /> : <EyeIcon width={15} height={15} />}
        Sans spoiler
      </motion.button>
      <motion.button whileTap={{ scale: 0.92 }} aria-label={`Thème : ${label}, toucher pour changer`}
        onClick={() => { haptic(); setTheme(THEMES[(i + 1) % THEMES.length].id); }}
        className={pill} style={{ background: 'var(--card)', color: 'var(--text)' }}>
        <Icon width={15} height={15} />
        {label}
      </motion.button>
    </div>
  );
}
