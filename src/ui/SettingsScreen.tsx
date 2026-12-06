import { COMPETITIONS, SPORTS } from '../config/competitions';
import { isEnabled } from '../data/filters';
import { usePrefs, type Theme } from '../store/prefs';
import { clearCache } from '../lib/cache';
import { Segmented } from './Segmented';
import { haptic, sportColor } from './sport';

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => { haptic(); onChange(!on); }}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${on ? 'bg-[#34c759]' : 'bg-[var(--sep)]'}`}>
      <span className={`absolute left-0 top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[22px]' : 'translate-x-[2px]'}`} />
    </button>
  );
}

export function SettingsScreen() {
  const { enabled, setEnabled, theme, setTheme, hideScores, setHideScores } = usePrefs();
  return (
    <div className="min-h-full pb-28">
      <header className="glass pt-safe sticky top-0 z-20 border-b border-[var(--sep)] px-4 pb-3">
        <h1 className="pt-3 text-[28px] font-bold tracking-tight">Réglages</h1>
      </header>
      <div className="space-y-6 px-4 pt-4">
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">Apparence</h2>
          <Segmented<Theme> id="theme" value={theme} onChange={setTheme}
            options={[{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Clair' }, { value: 'dark', label: 'Sombre' }]} />
        </section>
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">Scores</h2>
          <div className="flex min-h-12 items-center gap-3 rounded-2xl bg-[var(--card)] px-4 py-2.5">
            <span className="flex-1">
              <span className="block text-[16px]">Mode sans spoiler</span>
              <span className="block text-[12px] leading-snug text-[var(--muted)]">
                Masque les scores et les classements. Touche « Score » sur un match pour le voir.
              </span>
            </span>
            <Toggle on={hideScores} onChange={setHideScores} />
          </div>
        </section>
        {SPORTS.map((s) => (
          <section key={s.id}>
            <h2 className="mb-2 flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: sportColor[s.id] }} />{s.emoji} {s.label}
            </h2>
            <div className="overflow-hidden rounded-2xl bg-[var(--card)]">
              {COMPETITIONS.filter((c) => c.sport === s.id).map((c, i) => (
                <div key={c.id} className={`flex min-h-12 items-center gap-3 px-4 py-1.5 ${i ? 'border-t border-[var(--sep)]' : ''}`}>
                  <span className="flex-1 text-[16px]">
                    {c.name}
                    {c.national && <span className="ml-2 text-[12px] text-[var(--muted)]">Sélections</span>}
                  </span>
                  <Toggle on={isEnabled(c, enabled)} onChange={(v) => setEnabled(c.id, v)} />
                </div>
              ))}
            </div>
          </section>
        ))}
        <section className="overflow-hidden rounded-2xl bg-[var(--card)]">
          <button onClick={() => { clearCache(); location.reload(); }}
            className="w-full px-4 py-3 text-left text-[16px] text-red-500 active:bg-[var(--card-2)]">Vider le cache et recharger</button>
        </section>
        <p className="px-1 pb-4 text-center text-[12px] leading-relaxed text-[var(--muted)]">
          Calendrier Sport · v{__APP_VERSION__}<br />Données : ESPN, EuroLeague, Leaguepedia (CC BY-SA)
        </p>
      </div>
    </div>
  );
}
