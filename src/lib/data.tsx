import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_PROFILE, db } from './db';
import { today } from './dates';
import { indexCheckins, type CheckIndex } from './engine';
import type { CheckIn, Profile, ProgressEntry, Reward, Task } from './types';

export interface AppData {
  ready: boolean;
  error?: string;
  tasks: Task[]; // all, including archived
  live: Task[]; // not archived
  checkins: CheckIn[];
  entries: ProgressEntry[];
  rewards: Reward[];
  profile: Profile;
  idx: CheckIndex;
  today: string;
}

const Ctx = createContext<AppData | null>(null);

/** Re-render at local midnight (and when the app comes back to the foreground) so "today" is always right. */
function useToday() {
  const [d, setD] = useState(today());
  useEffect(() => {
    const tick = () => setD(today());
    const iv = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return d;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [error, setError] = useState<string>();
  const safe = <T,>(fn: () => Promise<T>) => async () => {
    try { return await fn(); } catch (e) { setError(String((e as Error)?.message ?? e)); throw e; }
  };
  const tasks = useLiveQuery(safe(() => db.tasks.orderBy('order').toArray()), []);
  const checkins = useLiveQuery(safe(() => db.checkins.toArray()), []);
  const entries = useLiveQuery(safe(() => db.entries.toArray()), []);
  const rewards = useLiveQuery(safe(() => db.rewards.toArray()), []);
  const profile = useLiveQuery(safe(async () => (await db.profile.get('me')) ?? null), []);
  const todayD = useToday();

  const value = useMemo<AppData>(() => {
    const t = tasks ?? [];
    const c = checkins ?? [];
    return {
      ready: !!(tasks && checkins && entries && rewards) && profile !== undefined,
      error,
      tasks: t,
      live: t.filter((x) => x.status !== 'archived'),
      checkins: c,
      entries: entries ?? [],
      rewards: (rewards ?? []).sort((a, b) => b.createdAt - a.createdAt),
      profile: { ...DEFAULT_PROFILE, ...(profile ?? {}) },
      idx: indexCheckins(c),
      today: todayD,
    };
  }, [tasks, checkins, entries, rewards, profile, todayD, error]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData outside DataProvider');
  return v;
}
