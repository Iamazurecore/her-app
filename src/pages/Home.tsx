import { motion } from 'framer-motion';
import { CalendarCheck, ChevronRight, Gift, Plus, Target } from 'lucide-react';
import { useMemo } from 'react';
import { Avatar, Flame, FlowerSprig, Sparkle } from '../components/decor';
import { useSheets } from '../components/forms';
import { TaskRow } from '../components/TaskRow';
import { Bar, Button, Card, Empty, ProgressRing, SectionTitle } from '../components/ui';
import { saveTask } from '../lib/actions';
import { useData } from '../lib/data';
import { fmtLong, fmtShort, partOfDay } from '../lib/dates';
import {
  MILESTONES, challengeProgress, dayResult, evaluateReward, overallStreak, rewardStatus, streakFor, taskCompletion, totalCompleted, type DayItem,
} from '../lib/engine';
import { STARTERS } from '../lib/icons';
import { greeting, messageFor } from '../lib/messages';
import { go } from '../lib/router';
import { useSettings } from '../lib/settings';
import type { Task } from '../lib/types';

export function useTodayItems() {
  const { live, idx, today, rewards } = useData();
  return useMemo(() => {
    const day = dayResult(today, live, idx, today);
    const recurring = day.items.filter((i) => i.task.type !== 'task');
    const todos: DayItem[] = live
      .filter((t) => t.type === 'task' && t.status === 'active')
      .map((t) => {
        const c = taskCompletion(t, idx);
        return { t, c };
      })
      .filter(({ t, c }) => (c ? c.date === today : t.startDate <= today))
      .map(({ t, c }) => ({ task: t, state: c ? 'completed' : 'pending', checkin: c }));
    const all = [...recurring, ...todos].filter((i) => i.state !== 'skipped');
    const done = all.filter((i) => i.state === 'completed').length;
    const byTime = (a: DayItem, b: DayItem) => (a.task.time ?? '99') < (b.task.time ?? '99') ? -1 : (a.task.time ?? '99') > (b.task.time ?? '99') ? 1 : a.task.order - b.task.order;
    const rewardLinked = new Set(rewards.filter((r) => !r.claimedAt).flatMap((r) => r.linkedIds));
    return { recurring: recurring.sort(byTime), todos: todos.sort(byTime), due: all.length, done, rewardLinked };
  }, [live, idx, today, rewards]);
}

export function Home() {
  const { profile, live, tasks, idx, today, checkins, entries, rewards } = useData();
  const s = useSettings();
  const open = useSheets();
  const { recurring, todos, due, done, rewardLinked } = useTodayItems();
  const g = greeting(partOfDay(), profile.displayName);
  const pct = due ? done / due : 0;

  const streak = useMemo(() => overallStreak(tasks, idx, today), [tasks, idx, today]);
  const streaks = useMemo(() => new Map(live.filter((t) => t.trackStreak && t.type !== 'task').map((t) => [t.id, streakFor(t, idx, today)])), [live, idx, today]);
  const bestHabit = [...streaks.entries()].sort((a, b) => b[1].current - a[1].current)[0];
  const challenges = live.filter((t) => t.type === 'challenge').map((t) => ({ t, p: challengeProgress(t, idx, entries, today) })).filter((x) => x.p.state === 'active' || x.p.state === 'upcoming');
  const nextReward = rewards
    .map((r) => ({ r, ev: evaluateReward(r, tasks, idx, entries, rewards, today) }))
    .map((x) => ({ ...x, st: rewardStatus(x.r, x.ev, today) }))
    .filter((x) => x.st !== 'claimed')
    .sort((a, b) => (a.st === 'unlocked' ? -1 : b.st === 'unlocked' ? 1 : b.ev.progress - a.ev.progress))[0];

  const flameState = streak.current === 0 ? 'inactive' : MILESTONES.includes(streak.current) ? 'milestone' : 'active';
  const addStarter = (x: (typeof STARTERS)[number]) => saveTask({
    type: 'habit', title: x.title, icon: x.icon, category: x.category, time: x.time, startDate: today, trackStreak: true, recurrence: { kind: 'daily' }, color: '#FF69B4',
  } as Parameters<typeof saveTask>[0]);

  return (
    <div>
      <FlowerSprig className="absolute right-0 top-0 w-40 text-accent/70 pointer-events-none" />
      <header className="relative pt-safe flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] uppercase tracking-[0.18em] text-mute mb-2 mt-2">{fmtLong(today)}</p>
          <h1 className="text-[32px] leading-[1.08] font-medium">
            {g.lead}<br />
            <span className="italic text-accentink">{g.name}</span>
          </h1>
        </div>
        <button onClick={() => go('/profile')} aria-label="Profile" className="tap mt-1"><Avatar imageId={profile.avatarId} name={profile.displayName} frame={profile.framesEnabled ? profile.frame : 'none'} size={64} /></button>
      </header>

      {s.layout.showStreak && (
        <Card className="relative mt-6 p-5 overflow-hidden">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/10 blur-2xl" aria-hidden />
          <div className="relative flex items-center gap-4">
            <Flame size={72} state={flameState} />
            <div className="flex-1 min-w-0">
              <p className="text-[12px] uppercase tracking-[0.16em] text-mute">Your streak</p>
              <p className="font-display text-[40px] leading-none mt-1">{streak.current}<span className="text-[17px] text-mute"> day{streak.current === 1 ? '' : 's'}</span></p>
              <p className="text-[13px] text-mute mt-1">{streak.current ? 'in a row you’ve showed up ♡' : 'Complete one habit today to light your flame'}</p>
            </div>
          </div>
          <div className="relative grid grid-cols-3 gap-2 mt-4 text-center">
            <Stat label="Longest" value={streak.longest} />
            <Stat label="Check-ins" value={totalCompleted(checkins)} />
            <Stat label={bestHabit ? 'Top habit' : 'Habits'} value={bestHabit ? bestHabit[1].current : live.filter((t) => t.type === 'habit').length} sub={bestHabit ? truncate(live.find((t) => t.id === bestHabit[0])?.title) : undefined} />
          </div>
        </Card>
      )}

      <Card className={`relative ${s.layout.showStreak ? 'mt-3' : 'mt-6'} p-5 flex items-center gap-5 overflow-hidden`}>
        <Sparkle className="decor absolute right-5 top-4 text-accent/30" size={14} />
        <ProgressRing value={pct} size={108}>
          <div><div className="font-display text-[28px] leading-none">{Math.round(pct * 100)}<span className="text-[15px]">%</span></div><div className="text-[11px] text-mute mt-1">today</div></div>
        </ProgressRing>
        <div className="flex-1 min-w-0">
          <p className="text-[12px] uppercase tracking-[0.16em] text-mute">Today’s progress</p>
          <p className="font-display text-[24px] leading-tight mt-1">{done} <span className="text-mute text-[18px]">/ {due} completed</span></p>
          <p className="text-[13px] text-mute">{due === 0 ? 'Nothing scheduled — a free day.' : due - done === 0 ? 'All done. So proud of you.' : `${due - done} remaining`}</p>
          <Button size="sm" variant="soft" className="mt-3" onClick={() => go('/day')}><CalendarCheck size={15} /> Review my day</Button>
        </div>
      </Card>

      {s.layout.showMessage && s.messages.enabled && (
        <p className="mt-5 px-2 font-display italic text-[16.5px] leading-snug text-ink/80 text-center">{quote(messageFor(today, s.messages.tone))}</p>
      )}

      <SectionTitle action={<button className="tap text-[13px] text-accentink font-medium" onClick={() => go('/habits')}>Manage</button>}>Today’s habits</SectionTitle>
      {recurring.length === 0 && todos.length === 0 && live.length === 0 ? (
        <Empty icon={<Sparkle size={22} />} title="Let’s plant your first habit" text="Tap one to start, or create your own." action={
          <div className="flex flex-col gap-3 items-center">
            <div className="flex flex-wrap justify-center gap-2">
              {STARTERS.map((x) => <button key={x.title} onClick={() => addStarter(x)} className="tap rounded-full border border-line bg-surface px-3 py-2 text-[13px]">+ {x.title}</button>)}
            </div>
            <Button onClick={() => open({ kind: 'task', type: 'habit' })}><Plus size={17} /> Create my own</Button>
          </div>
        } />
      ) : recurring.length === 0 ? (
        <Card className="p-4 text-[14px] text-mute text-center">No habits scheduled today. Enjoy the breathing room.</Card>
      ) : (
        <div className="flex flex-col gap-2.5">
          {recurring.map((i) => <TaskRow key={i.task.id} task={i.task} date={today} state={i.state} streak={streaks.get(i.task.id)?.current} hasReward={rewardLinked.has(i.task.id)} compact={s.layout.compact} />)}
        </div>
      )}

      {live.length > 0 && live.filter((t) => t.type === 'habit').length < 3 && (
        <div className="mt-4">
          <p className="text-[12px] uppercase tracking-[0.16em] text-mute mb-2">Ideas to add</p>
          <div className="flex flex-wrap gap-2">
            {STARTERS.filter((x) => !live.some((t) => t.title === x.title)).map((x) => (
              <button key={x.title} onClick={() => addStarter(x)} className="tap rounded-full border border-line bg-surface px-3 py-2 text-[13px]">+ {x.title}</button>
            ))}
          </div>
        </div>
      )}

      {todos.length > 0 && (
        <>
          <SectionTitle>To-dos</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {todos.map((i) => <TaskRow key={i.task.id} task={i.task} date={today} state={i.state} hasReward={rewardLinked.has(i.task.id)} compact={s.layout.compact} />)}
          </div>
        </>
      )}

      {s.layout.showGoals && challenges.length > 0 && (
        <>
          <SectionTitle action={<button className="tap text-[13px] text-accentink font-medium" onClick={() => go('/goals')}>All goals</button>}>Active goals</SectionTitle>
          <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1 snap-x">
            {challenges.map(({ t, p }) => <GoalMini key={t.id} t={t} pct={p.pct} label={`${p.value} / ${p.target}${t.tracking === 'amount' && t.unit ? ` ${t.unit}` : t.tracking === 'daily' ? ' days' : ''}`} sub={p.state === 'upcoming' ? `Starts ${fmtShort(t.startDate)}` : `${p.daysLeft} days left`} />)}
          </div>
        </>
      )}

      {s.layout.showRewards && nextReward && (
        <>
          <SectionTitle>Working towards</SectionTitle>
          <button onClick={() => go('/rewards')} className="tap w-full text-left card p-4 flex items-center gap-4 hover-lift">
            <span className="h-12 w-12 rounded-2xl bg-blush text-accent grid place-items-center shrink-0"><Gift size={22} /></span>
            <span className="flex-1 min-w-0">
              <span className="block font-medium truncate">{nextReward.r.title}</span>
              <span className="block text-[12.5px] text-mute mb-2 truncate">{nextReward.st === 'unlocked' ? 'Unlocked — ready to claim!' : nextReward.ev.label}</span>
              <Bar value={nextReward.ev.progress} thin />
            </span>
            <ChevronRight size={18} className="text-mute" />
          </button>
        </>
      )}

      <motion.button
        whileTap={{ scale: 0.92 }} onClick={() => open({ kind: 'task', type: 'habit' })} aria-label="Add habit or task"
        className="fixed right-5 lg:right-10 z-30 h-14 w-14 rounded-full bg-accent text-onaccent grid place-items-center glow"
        style={{ bottom: 'calc(var(--nav-h) + var(--safe-bottom) + 16px)' }}
      ><Plus size={26} /></motion.button>
    </div>
  );
}

const quote = (m: string) => (m.startsWith('“') ? m : `“${m}”`);
const truncate = (s?: string) => (s && s.length > 14 ? `${s.slice(0, 13)}…` : s);

export function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="rounded-card-sm bg-bg2/80 py-3 px-1">
      <p className="font-display text-[22px] leading-none">{value}</p>
      <p className="text-[11px] text-mute mt-1">{label}</p>
      {sub && <p className="text-[10.5px] text-accentink truncate px-1">{sub}</p>}
    </div>
  );
}

function GoalMini({ t, pct, label, sub }: { t: Task; pct: number; label: string; sub: string }) {
  return (
    <button onClick={() => go(`/task/${encodeURIComponent(t.id)}`)} className="tap snap-start card p-4 w-[220px] shrink-0 text-left hover-lift">
      <span className="flex items-center gap-2 text-accentink text-[12px] font-medium mb-2"><Target size={14} /> Challenge</span>
      <span className="block font-medium leading-snug line-clamp-2 min-h-[2.6em]">{t.title}</span>
      <Bar value={pct} thin className="my-3" />
      <span className="flex justify-between text-[12px] text-mute"><span>{label}</span><span>{sub}</span></span>
    </button>
  );
}
