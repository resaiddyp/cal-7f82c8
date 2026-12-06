import { motion } from 'motion/react';
import { CalendarIcon, GearIcon, StarIcon, TrophyIcon } from './icons';
import { haptic } from './sport';

export type Tab = 'calendar' | 'standings' | 'teams' | 'settings';
const TABS: { id: Tab; label: string; Icon: typeof CalendarIcon }[] = [
  { id: 'calendar', label: 'Calendrier', Icon: CalendarIcon },
  { id: 'standings', label: 'Classements', Icon: TrophyIcon },
  { id: 'teams', label: 'Équipes', Icon: StarIcon },
  { id: 'settings', label: 'Réglages', Icon: GearIcon },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="glass pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--sep)]">
      <div className="mx-auto flex max-w-xl">
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button key={id} onClick={() => { haptic(); onChange(id); }}
              className={`flex h-[54px] flex-1 flex-col items-center justify-center gap-0.5 ${active ? 'text-[var(--color-accent)]' : 'text-[var(--muted)]'}`}>
              <motion.span animate={{ scale: active ? 1.08 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
                <Icon width={25} height={25} strokeWidth={active ? 2.2 : 1.8} />
              </motion.span>
              <span className="text-[10.5px] font-medium">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
