import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { usePrefs } from './store/prefs';
import { TabBar, type Tab } from './ui/TabBar';
import { CalendarScreen } from './ui/CalendarScreen';
import { TeamsScreen } from './ui/TeamsScreen';
import { SettingsScreen } from './ui/SettingsScreen';
import { StandingsScreen } from './ui/StandingsScreen';

function useTheme() {
  const theme = usePrefs((s) => s.theme);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#000000' : '#f2f2f7'));
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

export default function App() {
  useTheme();
  const [tab, setTab] = useState<Tab>('calendar');
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);
  return (
    <div className="mx-auto min-h-full max-w-xl">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }} className="min-h-full">
          {tab === 'calendar' && <CalendarScreen onOpenTeams={() => setTab('teams')} />}
          {tab === 'standings' && <StandingsScreen />}
          {tab === 'teams' && <TeamsScreen />}
          {tab === 'settings' && <SettingsScreen />}
        </motion.div>
      </AnimatePresence>
      <TabBar tab={tab} onChange={setTab} />
    </div>
  );
}
