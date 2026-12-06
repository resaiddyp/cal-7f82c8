import { useDeferredValue, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Sport, Team } from '../types';
import { SPORTS } from '../config/competitions';
import { usePrefs } from '../store/prefs';
import { useTeams } from '../data/useTeams';
import { TeamLogo } from './TeamLogo';
import { Chip } from './Segmented';
import { SearchIcon, StarIcon } from './icons';
import { haptic, sportColor } from './sport';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function TeamRow({ team }: { team: Team }) {
  const fav = usePrefs((s) => !!s.favorites[team.id]);
  const toggle = usePrefs((s) => s.toggleFavorite);
  return (
    <button onClick={() => { haptic(); toggle(team); }}
      className="flex w-full items-center gap-3 px-4 py-2.5 text-left active:bg-[var(--card-2)]">
      <TeamLogo team={team} size={32} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px]">{team.name}</span>
        <span className="text-[12px] text-[var(--muted)]">
          {SPORTS.find((s) => s.id === team.sport)?.label}{team.isNational ? ' · Sélection' : ''}
        </span>
      </span>
      <motion.span key={String(fav)} initial={{ scale: 0.6 }} animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 600, damping: 15 }}
        className={fav ? 'text-amber-400' : 'text-[var(--muted)] opacity-50'}>
        <StarIcon filled={fav} width={24} height={24} />
      </motion.span>
    </button>
  );
}

function List({ teams }: { teams: Team[] }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-[var(--card)]">
      {teams.map((t, i) => (
        <div key={t.id} className={i ? 'border-t border-[var(--sep)] ml-[60px] -mr-0' : ''}>
          <div className={i ? '-ml-[60px]' : ''}><TeamRow team={t} /></div>
        </div>
      ))}
    </div>
  );
}

export function TeamsScreen() {
  const { teams, loading } = useTeams();
  const favorites = usePrefs((s) => s.favorites);
  const [q, setQ] = useState('');
  const [sport, setSport] = useState<Sport | null>(null);
  const [national, setNational] = useState(false);
  const query = useDeferredValue(q);

  const favList = useMemo(() => Object.values(favorites).sort((a, b) => a.name.localeCompare(b.name, 'fr')), [favorites]);
  const results = useMemo(() => {
    const n = norm(query.trim());
    return teams
      .filter((t) => (!sport || t.sport === sport) && (!national || t.isNational) && (!n || norm(t.name).includes(n)))
      .slice(0, 200);
  }, [teams, query, sport, national]);

  return (
    <div className="min-h-full pb-28">
      <header className="glass pt-safe sticky top-0 z-20 border-b border-[var(--sep)] px-4 pb-3">
        <h1 className="pt-3 text-[28px] font-bold tracking-tight">Mes équipes</h1>
        <label className="mt-2 flex h-10 items-center gap-2 rounded-xl bg-[var(--sep)] px-3 text-[var(--muted)]">
          <SearchIcon width={18} height={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une équipe, un pays…"
            className="w-full bg-transparent text-[16px] text-[var(--text)] outline-none placeholder:text-[var(--muted)]" />
        </label>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {SPORTS.map((s) => (
            <Chip key={s.id} active={sport === s.id} color={sportColor[s.id]} onClick={() => setSport(sport === s.id ? null : s.id)}>
              {s.emoji} {s.label}
            </Chip>
          ))}
          <Chip active={national} onClick={() => setNational(!national)}>🌍 Sélections</Chip>
        </div>
      </header>

      <div className="space-y-6 px-4 pt-4">
        <AnimatePresence initial={false}>
          {favList.length > 0 && !q && (
            <motion.section initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">Favoris ({favList.length})</h2>
              <List teams={favList} />
            </motion.section>
          )}
        </AnimatePresence>
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">
            {q ? 'Résultats' : 'Toutes les équipes'}
          </h2>
          {loading && !teams.length ? (
            <div className="space-y-2">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-14 rounded-2xl" />)}</div>
          ) : results.length ? (
            <List teams={results} />
          ) : (
            <p className="px-1 text-[15px] text-[var(--muted)]">Aucune équipe trouvée.</p>
          )}
        </section>
      </div>
    </div>
  );
}
