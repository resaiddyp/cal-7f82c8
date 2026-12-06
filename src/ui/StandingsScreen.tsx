import { useEffect, useMemo, useState } from 'react';
import { COMPETITIONS } from '../config/competitions';
import { isEnabled } from '../data/filters';
import { fetchStandings, hasStandings, type Standings, type StandingGroup } from '../data/standings';
import { useRevealed } from '../data/spoiler';
import { usePrefs } from '../store/prefs';
import { Chip } from './Segmented';
import { EmptyState } from './EmptyState';
import { TeamLogo } from './TeamLogo';
import { EyeIcon, StarIcon } from './icons';
import { haptic, sportColor } from './sport';

const LAST = 'cal-standings';
/** largeur de colonne : serrée pour tenir sur un écran d'iPhone */
const W: Record<string, string> = { Diff: 'w-9', '%': 'w-10', Pts: 'w-7' };
const width = (c: string) => W[c] ?? 'w-5';

function Table({ group, kind, single }: { group: StandingGroup; kind: Standings['kind']; single: boolean }) {
  const favorites = usePrefs((s) => s.favorites);
  const rugby = kind === 'rugby';
  // basket classé aux points (FFBB : 2 par victoire, 1 par défaite) : les points remplacent le %
  const byPoints = !rugby && group.rows.some((r) => r.points !== undefined);
  const cols = rugby ? ['J', 'V', 'N', 'D', 'Diff', 'Pts'] : ['J', 'V', 'D', byPoints ? 'Pts' : '%'];
  return (
    <section>
      {!single && (
        <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">{group.name}</h2>
      )}
      <div className="overflow-hidden rounded-2xl bg-[var(--card)]">
        <div className="flex items-center gap-1 px-3 py-2 text-[11px] font-semibold uppercase text-[var(--muted)]">
          <span className="w-5 text-right">#</span>
          <span className="flex-1 pl-8">Équipe</span>
          {cols.map((c) => (
            <span key={c} className={`${width(c)} text-right`}>{c}</span>
          ))}
        </div>
        {group.rows.map((r) => {
          const fav = !!favorites[r.team.id];
          const vals = rugby
            ? [r.played, r.won, r.drawn ?? 0, r.lost, r.diff ?? '', r.points ?? '']
            : [r.played, r.won, r.lost, (byPoints ? r.points : r.pct) ?? ''];
          return (
            <div key={r.team.id}
              className={`flex min-h-11 items-center gap-1 border-t border-[var(--sep)] px-3 py-1.5 text-[13.5px] ${fav ? 'bg-amber-400/12' : ''}`}>
              <span className="w-5 text-right tabular-nums text-[var(--muted)]">{r.rank}</span>
              <span className="ml-1 mr-0.5 shrink-0"><TeamLogo team={r.team} size={22} /></span>
              <span className={`min-w-0 flex-1 truncate ${fav ? 'font-semibold' : ''}`}>
                {r.team.shortName || r.team.name}
              </span>
              {fav && <StarIcon filled width={12} height={12} className="shrink-0 text-amber-400" />}
              {vals.map((v, i) => {
                const c = cols[i];
                const strong = c === 'Pts' || (!rugby && c === 'V');
                return (
                  <span key={c} className={`${width(c)} shrink-0 text-right tabular-nums ${strong ? 'font-semibold' : 'text-[var(--muted)]'}`}>
                    {v}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function StandingsScreen() {
  const enabled = usePrefs((s) => s.enabled);
  const hideScores = usePrefs((s) => s.hideScores);
  const { ids: revealed, reveal } = useRevealed();
  const comps = useMemo(() => COMPETITIONS.filter((c) => hasStandings(c) && isEnabled(c, enabled)), [enabled]);
  const [id, setId] = useState(() => localStorage.getItem(LAST) ?? '');
  const comp = comps.find((c) => c.id === id) ?? comps[0];
  const [state, setState] = useState<{ id: string; data?: Standings; error?: boolean }>();

  useEffect(() => {
    if (!comp) return;
    localStorage.setItem(LAST, comp.id);
    let alive = true;
    setState({ id: comp.id });
    fetchStandings(comp).then(
      (data) => alive && setState({ id: comp.id, data }),
      () => alive && setState({ id: comp.id, error: true }),
    );
    return () => { alive = false; };
  }, [comp]);

  const ready = state?.id === comp?.id ? state : undefined;
  const masked = hideScores && comp && !revealed.has(`st:${comp.id}`);

  return (
    <div className="min-h-full pb-28">
      <header className="glass pt-safe sticky top-0 z-20 border-b border-[var(--sep)] pb-3">
        <h1 className="px-4 pt-3 text-[28px] font-bold tracking-tight">Classements</h1>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4">
          {comps.map((c) => (
            <Chip key={c.id} active={c.id === comp?.id} color={sportColor[c.sport]} onClick={() => setId(c.id)}>
              {c.shortName}
            </Chip>
          ))}
        </div>
      </header>
      <div className="space-y-6 px-4 pt-4">
        {!comp ? (
          <EmptyState icon="🏆" title="Aucun championnat" text="Active un championnat dans les Réglages pour voir son classement." />
        ) : masked ? (
          <EmptyState icon={<EyeIcon width={28} height={28} />} title="Classement masqué"
            text="Le mode sans spoiler est activé."
            action={
              <button onClick={() => { haptic(); reveal(`st:${comp.id}`); }}
                className="rounded-full bg-[var(--color-accent)] px-5 py-2.5 text-[15px] font-semibold text-white active:opacity-70">
                Afficher le classement
              </button>
            } />
        ) : ready?.error ? (
          <EmptyState icon="⚠️" title="Classement indisponible" text="La source ne répond pas pour l'instant. Réessaie plus tard." />
        ) : !ready?.data ? (
          <div className="space-y-2">{[...Array(8)].map((_, i) => <div key={i} className="skeleton h-11 rounded-xl" />)}</div>
        ) : !ready.data.groups.length ? (
          <EmptyState icon="🏆" title="Pas de classement" text="Aucun classement pour la saison en cours." />
        ) : (
          ready.data.groups.map((g) => (
            <Table key={g.name} group={g} kind={ready.data!.kind} single={ready.data!.groups.length === 1} />
          ))
        )}
        {comp?.id === 'betclic' && ready?.data && !masked && (
          <p className="px-1 text-center text-[12px] text-[var(--muted)]">
            {ready.data.computed
              ? "Calculé à partir des résultats (victoires, puis différence de points) : peut différer du classement officiel en cas d'égalité."
              : 'Classement officiel FFBB.'}
          </p>
        )}
      </div>
    </div>
  );
}
