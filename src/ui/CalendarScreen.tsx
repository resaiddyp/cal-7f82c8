import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import type { DayKey } from '../types';
import { SPORTS } from '../config/competitions';
import { useActiveCompetitions } from '../data/useDayMatches';
import { addDays, fromDayKey, today } from '../lib/dates';
import { usePrefs } from '../store/prefs';
import { useDayMatches } from '../data/useDayMatches';
import { filterMatches, groupByCompetition } from '../data/filters';
import { DayStrip } from './DayStrip';
import { MatchCard } from './MatchCard';
import { EmptyState } from './EmptyState';
import { Chip, Segmented } from './Segmented';
import { CalendarIcon, RefreshIcon } from './icons';
import { haptic, sportColor } from './sport';
import { QuickToggles } from './QuickToggles';

const title = (d: DayKey) => {
  const date = fromDayKey(d);
  let s = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  // titres longs (« mercredi 30 septembre ») : jour abrégé pour tenir sur une ligne
  if (s.length > 19) s = date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export function CalendarScreen({ onOpenTeams }: { onOpenTeams: () => void }) {
  const [day, setDay] = useState<DayKey>(today());
  const [dir, setDir] = useState(0);
  const { sports, competitions, favoritesOnly, favorites, toggleSport, toggleCompetition, setFavoritesOnly } = usePrefs();
  const active = useActiveCompetitions();
  // championnats proposés : ceux des sports sélectionnés, parmi les compétitions affichées
  const compChoices = active.filter((c) => sports.includes(c.sport));
  const { matches, loading, failed, refresh } = useDayMatches(day);
  const dateInput = useRef<HTMLInputElement>(null);

  // app rouverte le lendemain (iOS garde la PWA en mémoire) : on suit le nouveau jour
  const opened = useRef(today());
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const t = today();
      if (t !== opened.current) {
        if (day === opened.current) setDay(t);
        opened.current = t;
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [day]);

  const groups = useMemo(
    () => groupByCompetition(filterMatches(matches, { sports, competitions, favoritesOnly, favorites })),
    [matches, sports, competitions, favoritesOnly, favorites],
  );

  const go = (d: DayKey) => {
    setDir(d > day ? 1 : -1);
    setDay(d);
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 70 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return;
    haptic();
    go(addDays(day, info.offset.x < 0 ? 1 : -1));
  };
  const noFav = favoritesOnly && Object.keys(favorites).length === 0;

  return (
    <div className="flex h-full flex-col">
      <header className="glass pt-safe sticky top-0 z-20 border-b border-[var(--sep)]">
        <div className="flex items-center justify-between gap-2 px-4 pt-3">
          <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">
            {day === today() ? "Aujourd'hui" : fromDayKey(day).getFullYear()}
          </p>
          <QuickToggles />
        </div>
        <div className="flex items-end justify-between px-4">
          <div className="min-w-0">
            <h1 className="truncate text-[26px] font-bold leading-tight tracking-tight">{title(day)}</h1>
          </div>
          <div className="flex gap-1 pb-1">
            {day !== today() && (
              <button onClick={() => go(today())} className="h-9 rounded-full px-3 text-[15px] font-semibold text-[var(--color-accent)]">
                Auj.
              </button>
            )}
            <button aria-label="Choisir une date" className="relative grid h-9 w-9 place-items-center rounded-full text-[var(--color-accent)]"
              onClick={() => dateInput.current?.showPicker?.()}>
              <CalendarIcon width={22} height={22} />
              <input ref={dateInput} type="date" value={day} onChange={(e) => e.target.value && go(e.target.value)}
                className="absolute inset-0 opacity-0" aria-hidden tabIndex={-1} />
            </button>
            <button aria-label="Actualiser" onClick={() => { haptic(); refresh(); }}
              className="grid h-9 w-9 place-items-center rounded-full text-[var(--color-accent)]">
              <RefreshIcon width={20} height={20} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
        <div className="px-4 pt-3">
          <Segmented id="fav" value={favoritesOnly ? 'fav' : 'all'} onChange={(v) => setFavoritesOnly(v === 'fav')}
            options={[{ value: 'all', label: 'Tous les matchs' }, { value: 'fav', label: 'Mes équipes' }]} />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pt-3">
          {SPORTS.map((s) => (
            <Chip key={s.id} active={sports.includes(s.id)} color={sportColor[s.id]} onClick={() => toggleSport(s.id)}>
              <span>{s.emoji}</span>{s.label}
            </Chip>
          ))}
        </div>
        <AnimatePresence initial={false}>
          {compChoices.length > 0 && (
            <motion.div key="comps" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
              <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pt-2">
                {compChoices.map((c) => (
                  <button key={c.id} onClick={() => { haptic(); toggleCompetition(c.id); }}
                    className="flex h-7 shrink-0 items-center rounded-full border px-3 text-[13px] font-semibold transition-colors"
                    style={competitions.includes(c.id)
                      ? { background: sportColor[c.sport], borderColor: sportColor[c.sport], color: '#fff' }
                      : { borderColor: 'var(--sep)', color: 'var(--text)' }}>
                    {c.shortName}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <DayStrip day={day} onChange={go} />
      </header>

      <motion.main className="flex-1 touch-pan-y px-4 pb-28 pt-3" drag="x" dragDirectionLock dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18} onDragEnd={onDragEnd}>
        {failed.length > 0 && (
          <p className="mb-3 rounded-xl bg-orange-500/12 px-3 py-2 text-[13px] text-orange-600 dark:text-orange-400">
            Indisponible pour l'instant : {[...new Set(failed.map((c) => (c.sport === 'lol' ? 'League of Legends' : c.shortName)))].join(', ')}
          </p>
        )}
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div key={day + (favoritesOnly ? 'f' : '') + sports.join() + competitions.join()} custom={dir}
            initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -40 }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}>
            {groups.length === 0 ? (
              loading && !matches.length ? (
                <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[92px] rounded-2xl" />)}</div>
              ) : noFav ? (
                <EmptyState icon="⭐" title="Aucune équipe favorite" text="Ajoute tes équipes pour ne voir que leurs matchs."
                  action={<button onClick={onOpenTeams} className="rounded-full bg-[var(--color-accent)] px-5 py-2.5 text-[15px] font-semibold text-white">Choisir mes équipes</button>} />
              ) : (
                <EmptyState icon="🗓️" title="Aucun match ce jour"
                  text={favoritesOnly ? 'Pas de match pour tes équipes ce jour-là.' : 'Glisse vers la gauche pour voir le jour suivant.'} />
              )
            ) : (
              groups.map(({ competition, matches }) => (
                <section key={competition.id} className="mb-5">
                  <h2 className="mb-2 flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: sportColor[competition.sport] }} />
                    {competition.name}
                  </h2>
                  <div className="space-y-2">{matches.map((m) => <MatchCard key={m.id} match={m} />)}</div>
                </section>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      </motion.main>
    </div>
  );
}
