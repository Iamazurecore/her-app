import { AnimatePresence, motion } from 'framer-motion';
import { ChartColumn, Gift, House, ListChecks, Target, UserRound } from 'lucide-react';
import { Suspense, lazy, useEffect, useRef } from 'react';
import { Toaster, Celebrations } from './components/overlays';
import { SheetsProvider } from './components/forms';
import { ConfirmProvider, cx } from './components/ui';
import { celebrations, quiet, toast } from './lib/bus';
import { useData } from './lib/data';
import { db } from './lib/db';
import { evaluateReward } from './lib/engine';
import { link, useRoute, type Route } from './lib/router';
import { Home } from './pages/Home';
import { Habits } from './pages/Habits';
import { Goals } from './pages/Goals';
import { Rewards } from './pages/Rewards';
import { Profile } from './pages/Profile';
import { Settings } from './pages/Settings';
import { DayReview } from './pages/DayReview';
import { TaskDetail } from './pages/TaskDetail';
import { Onboarding } from './pages/Onboarding';
import { fmtTime } from './lib/dates';
import { isScheduled } from './lib/engine';

// Charts are heavy; load the Progress page on demand.
const Progress = lazy(() => import('./pages/Progress').then((m) => ({ default: m.Progress })));

const NAV = [
  { to: '/', name: 'home', label: 'Home', Icon: House },
  { to: '/habits', name: 'habits', label: 'Habits', Icon: ListChecks },
  { to: '/goals', name: 'goals', label: 'Goals', Icon: Target },
  { to: '/rewards', name: 'rewards', label: 'Rewards', Icon: Gift },
  { to: '/progress', name: 'progress', label: 'Progress', Icon: ChartColumn },
  { to: '/profile', name: 'profile', label: 'Profile', Icon: UserRound },
] as const;

function activeTab(r: Route) {
  if (r.name === 'settings') return 'profile';
  if (r.name === 'day') return 'home';
  if (r.name === 'task') return 'habits';
  return r.name;
}

function Nav({ route }: { route: Route }) {
  const act = activeTab(route);
  return (
    <>
      {/* Mobile bottom bar */}
      <nav aria-label="Main" className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-line/70 bg-surface/90 backdrop-blur-xl" style={{ paddingBottom: 'var(--safe-bottom)' }}>
        <ul className="flex h-[var(--nav-h)] max-w-xl mx-auto px-1">
          {NAV.map(({ to, name, label, Icon }) => {
            const on = act === name;
            return (
              <li key={name} className="flex-1">
                <a href={`#${to}`} onClick={link(to)} aria-current={on ? 'page' : undefined} className="tap h-full flex flex-col items-center justify-center gap-1 relative">
                  {on && <motion.span layoutId="navpill" className="absolute top-2 h-8 w-12 rounded-full bg-blush" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
                  <Icon size={21} strokeWidth={on ? 2.3 : 1.8} className={cx('relative', on ? 'text-accentink' : 'text-mute')} />
                  <span className={cx('text-[10.5px] font-medium relative', on ? 'text-accentink' : 'text-mute')}>{label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      {/* Desktop sidebar */}
      <nav aria-label="Main" className="hidden lg:flex fixed left-0 top-0 bottom-0 w-60 flex-col border-r border-line/70 bg-surface/70 backdrop-blur-xl px-4 py-8 z-40">
        <a href="#/" onClick={link('/')} className="font-display text-[34px] italic text-accentink px-3 mb-8">her</a>
        {NAV.map(({ to, name, label, Icon }) => {
          const on = act === name;
          return (
            <a key={name} href={`#${to}`} onClick={link(to)} aria-current={on ? 'page' : undefined}
              className={cx('tap flex items-center gap-3 px-3 h-11 rounded-full mb-1 text-[14.5px] font-medium', on ? 'bg-blush text-accentink' : 'text-ink/70 hover:bg-bg2')}>
              <Icon size={19} /> {label}
            </a>
          );
        })}
      </nav>
    </>
  );
}

/** Keeps reward unlock state in sync with real progress and celebrates new unlocks. */
function useRewardSync() {
  const { ready, tasks, idx, entries, rewards, today } = useData();
  useEffect(() => {
    if (!ready) return;
    for (const r of rewards) {
      const ev = evaluateReward(r, tasks, idx, entries, rewards, today);
      if (ev.met && !r.unlockedAt) {
        db.rewards.update(r.id, { unlockedAt: Date.now() });
        if (!quiet.on) celebrations.emit({ kind: 'reward', title: r.title, subtitle: 'You earned this. Go enjoy it, guilt-free.' });
      } else if (!ev.met && r.unlockedAt && !r.claimedAt) {
        db.rewards.update(r.id, { unlockedAt: undefined });
      }
    }
  }, [ready, tasks, idx, entries, rewards, today]);
}

/** In-app reminders: while the app is open, nudge at each habit's chosen time. */
function useInAppReminders() {
  const { live, idx, today } = useData();
  const fired = useRef(new Set<string>());
  useEffect(() => {
    const check = () => {
      const now = new Date();
      const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      for (const t of live) {
        if (!t.reminder || !t.time || t.status !== 'active') continue;
        const due = t.type === 'task' ? t.startDate <= today : isScheduled(t, today);
        const key = `${t.id}|${today}`;
        if (due && hm >= t.time && !idx.get(t.id)?.get(today) && !fired.current.has(key)) {
          fired.current.add(key);
          // only nudge within an hour of the chosen time
          const [h, m] = t.time.split(':').map(Number);
          if (now.getHours() * 60 + now.getMinutes() - (h * 60 + m) <= 60) toast(`Gentle reminder · ${t.title} (${fmtTime(t.time)})`);
        }
      }
    };
    check();
    const iv = setInterval(check, 30_000);
    return () => clearInterval(iv);
  }, [live, idx, today]);
}

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'home': return <Home />;
    case 'habits': return <Habits />;
    case 'goals': return <Goals />;
    case 'rewards': return <Rewards />;
    case 'progress': return <Suspense fallback={<div className="pt-safe mt-10 text-center text-mute">Loading your progress…</div>}><Progress /></Suspense>;
    case 'profile': return <Profile />;
    case 'settings': return <Settings />;
    case 'day': return <DayReview date={route.date} />;
    case 'task': return <TaskDetail id={route.id} />;
  }
}

export default function App() {
  const route = useRoute();
  const data = useData();
  useRewardSync();
  useInAppReminders();
  useEffect(() => { window.scrollTo(0, 0); }, [route.name, (route as { id?: string }).id]);

  if (data.error) {
    return (
      <div className="min-h-dvh grid place-items-center p-8 text-center">
        <div className="max-w-sm">
          <h1 className="text-[26px] mb-2">Storage isn’t available</h1>
          <p className="text-mute">This browser blocked on-device storage (private browsing can do this). Open HER in normal Safari or from the Home Screen icon.</p>
          <p className="text-[12px] text-mute/70 mt-4">{data.error}</p>
        </div>
      </div>
    );
  }
  if (!data.ready) return <div className="min-h-dvh grid place-items-center"><span className="font-display italic text-[42px] text-accentink animate-pulse">her</span></div>;
  if (!data.profile.onboarded) return <ConfirmProvider><Onboarding /><Toaster /></ConfirmProvider>;

  const key = route.name + ((route as { id?: string }).id ?? '') + ((route as { date?: string }).date ?? '');
  return (
    <ConfirmProvider>
      <SheetsProvider>
        <div className="page-wash" aria-hidden />
        <Nav route={route} />
        <main className="relative z-10 lg:pl-60">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}
              className="mx-auto max-w-xl lg:max-w-3xl px-4 sm:px-6 pb-nav">
              <Page route={route} />
            </motion.div>
          </AnimatePresence>
        </main>
        <Celebrations />
        <Toaster />
      </SheetsProvider>
    </ConfirmProvider>
  );
}

