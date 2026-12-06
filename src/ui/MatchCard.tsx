import { memo } from 'react';
import type { Match, Team } from '../types';
import { usePrefs } from '../store/prefs';
import { TeamLogo } from './TeamLogo';
import { EyeIcon, StarIcon } from './icons';
import { scoreHidden, useRevealed } from '../data/spoiler';
import { haptic } from './sport';

const time = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

function Row({ team, score, win, fav, dim }: { team: Team; score?: number; win: boolean; fav: boolean; dim: boolean }) {
  return (
    <div className="flex min-h-9 items-center gap-3">
      <TeamLogo team={team} />
      <span className={`min-w-0 flex-1 truncate text-[16px] ${win ? 'font-semibold' : ''} ${dim ? 'opacity-55' : ''}`}>
        {team.name}
      </span>
      {fav && <StarIcon filled width={14} height={14} className="shrink-0 text-amber-400" />}
      {score !== undefined && (
        <span className={`w-8 text-right text-[17px] tabular-nums ${win ? 'font-bold' : 'opacity-55'}`}>{score}</span>
      )}
    </div>
  );
}

function TvLine({ tv }: { tv: NonNullable<Match['tv']> }) {
  const shown = tv.slice(0, 2);
  const more = tv.length - shown.length;
  const exact = tv.some((t) => t.exact);
  return (
    <p className={`mt-1 flex items-center gap-1.5 border-t border-[var(--sep)] pt-1.5 text-[12px] ${exact ? 'font-medium' : 'text-[var(--muted)]'}`}>
      <span aria-hidden>📺</span>
      <span className="truncate">
        {shown.map((t) => t.name).join(' · ')}
        {more > 0 && ` +${more}`}
        {!exact && ' (habituel)'}
      </span>
    </p>
  );
}

export const MatchCard = memo(function MatchCard({ match }: { match: Match }) {
  const favorites = usePrefs((s) => s.favorites);
  const hideScores = usePrefs((s) => s.hideScores);
  const { ids, reveal } = useRevealed();
  const hidden = scoreHidden(match, hideScores, ids);
  const { home, away, status } = match;
  const homeScore = hidden ? undefined : match.homeScore;
  const awayScore = hidden ? undefined : match.awayScore;
  const done = status === 'final' && homeScore !== undefined && awayScore !== undefined;
  const homeWin = done && homeScore! > awayScore!;
  const awayWin = done && awayScore! > homeScore!;
  return (
    <div className="rounded-2xl bg-[var(--card)] px-4 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
    <div className="flex items-stretch gap-3">
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <Row team={home} score={homeScore} win={homeWin} fav={!!favorites[home.id]} dim={awayWin} />
        <Row team={away} score={awayScore} win={awayWin} fav={!!favorites[away.id]} dim={homeWin} />
      </div>
      {hidden && (
        <button onClick={() => { haptic(); reveal(match.id); }} aria-label="Voir le score"
          className="flex shrink-0 flex-col items-center justify-center gap-0.5 self-center rounded-xl bg-[var(--card-2)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--muted)] active:opacity-60">
          <EyeIcon width={18} height={18} />
          Score
        </button>
      )}
      <div className="flex w-[76px] shrink-0 flex-col items-end justify-center border-l border-[var(--sep)] pl-3 text-right">
        {status === 'live' ? (
          <>
            <span className="flex items-center gap-1.5 text-[12px] font-bold tracking-wide text-red-500">
              <span className="live-dot h-2 w-2 rounded-full bg-red-500" /> DIRECT
            </span>
            {match.statusLabel && <span className="mt-0.5 text-[12px] text-[var(--muted)]">{match.statusLabel}</span>}
          </>
        ) : status === 'final' ? (
          <span className="text-[13px] font-medium text-[var(--muted)]">Terminé</span>
        ) : status === 'postponed' ? (
          <span className="text-[13px] font-medium text-orange-500">Reporté</span>
        ) : (
          <>
            <span className="text-[17px] font-semibold tabular-nums">{time(match.start)}</span>
            {match.statusLabel?.startsWith('BO') && (
              <span className="text-[12px] text-[var(--muted)]">{match.statusLabel}</span>
            )}
          </>
        )}
      </div>
    </div>
    {match.tv?.length ? <TvLine tv={match.tv} /> : null}
    </div>
  );
});
