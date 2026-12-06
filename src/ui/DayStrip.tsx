import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import type { DayKey } from '../types';
import { dayRange, fromDayKey, today } from '../lib/dates';
import { haptic } from './sport';

const WD = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

export function DayStrip({ day, onChange }: { day: DayKey; onChange: (d: DayKey) => void }) {
  const t = today();
  // fenêtre centrée sur le jour choisi, toujours assez large pour défiler
  const days = dayRange(day < t ? day : t, 14, 45).filter((d, i, a) => a.indexOf(d) === i);
  if (!days.includes(day)) days.push(day);
  const ref = useRef<HTMLDivElement>(null);

  const first = useRef(true);
  useEffect(() => {
    const box = ref.current;
    const el = box?.querySelector<HTMLElement>(`[data-day="${day}"]`);
    if (!box || !el) return;
    // centre le jour choisi sans faire défiler la page entière
    box.scrollTo({
      left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2,
      behavior: first.current ? 'instant' : 'smooth',
    });
    first.current = false;
  }, [day]);

  return (
    <div ref={ref} className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto px-4 py-2">
      {days.map((d) => {
        const date = fromDayKey(d);
        const sel = d === day;
        const isToday = d === t;
        return (
          <button
            key={d}
            data-day={d}
            onClick={() => {
              haptic();
              onChange(d);
            }}
            className="relative flex h-[60px] w-[46px] shrink-0 snap-center flex-col items-center justify-center rounded-2xl"
          >
            {sel && (
              <motion.span
                layoutId="day-pill"
                className="absolute inset-0 rounded-2xl bg-[var(--text)]"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className={`relative text-[11px] font-medium uppercase ${sel ? 'text-[var(--bg)] opacity-80' : 'text-[var(--muted)]'}`}>
              {isToday ? 'auj.' : WD[date.getDay()]}
            </span>
            <span className={`relative text-[19px] font-semibold tabular-nums ${sel ? 'text-[var(--bg)]' : isToday ? 'text-[var(--color-accent)]' : ''}`}>
              {date.getDate()}
            </span>
          </button>
        );
      })}
    </div>
  );
}
