/**
 * The derived-data engine. Nothing here is stored: streaks, day results,
 * challenge progress, monthly analytics and reward unlocks are all computed
 * from tasks + check-ins + progress entries, so editing a past check-in
 * can never leave stale numbers behind.
 */
import {
  addDays, daysInMonth, diffDays, eachDay, maxDate, minDate, monthEnd, monthOf, monthStart, weekday,
} from './dates';
import type {
  CheckIn, ISODate, MonthKey, ProgressEntry, Reward, RewardStatus, Task,
} from './types';

export const MILESTONES = [3, 7, 14, 30, 60, 100];

export type CheckIndex = Map<string, Map<ISODate, CheckIn>>;

export function indexCheckins(checkins: CheckIn[]): CheckIndex {
  const idx: CheckIndex = new Map();
  for (const c of checkins) {
    let m = idx.get(c.taskId);
    if (!m) idx.set(c.taskId, (m = new Map()));
    m.set(c.date, c);
  }
  return idx;
}

// ───────────────────────── Scheduling ─────────────────────────

function isPaused(task: Task, date: ISODate): boolean {
  return task.pauses.some((p) => date >= p.from && (!p.to || date < p.to));
}

/** True when the recurring item expects a check-in on `date`. */
export function isScheduled(task: Task, date: ISODate): boolean {
  if (task.type === 'task') return false;
  if (task.type === 'challenge' && task.tracking !== 'daily') return false;
  if (date < task.startDate) return false;
  if (task.endDate && date > task.endDate) return false;
  if (task.archivedAt && date >= task.archivedAt) return false;
  if (isPaused(task, date)) return false;

  const r = task.recurrence ?? { kind: 'daily' };
  switch (r.kind) {
    case 'daily':
      return true;
    case 'weekdays':
      return (r.weekdays ?? []).includes(weekday(date));
    case 'weekly':
      return weekday(date) === (r.weekday ?? weekday(task.startDate));
    case 'monthly': {
      const want = r.monthDay ?? Number(task.startDate.slice(8, 10));
      const last = daysInMonth(monthOf(date));
      return Number(date.slice(8, 10)) === Math.min(want, last);
    }
    case 'interval': {
      const n = Math.max(1, r.interval ?? 1);
      return diffDays(task.startDate, date) % n === 0;
    }
  }
}

export function scheduledDates(task: Task, from: ISODate, to: ISODate): ISODate[] {
  const start = maxDate(from, task.startDate);
  const end = task.endDate ? minDate(to, task.endDate) : to;
  return eachDay(start, end).filter((d) => isScheduled(task, d));
}

/** Completion state of a one-time task (any completed check-in). */
export function taskCompletion(task: Task, idx: CheckIndex): CheckIn | undefined {
  const m = idx.get(task.id);
  if (!m) return undefined;
  for (const c of m.values()) if (c.status === 'completed') return c;
  return undefined;
}

// ───────────────────────── Streaks ─────────────────────────

export interface StreakInfo {
  current: number;
  longest: number;
  total: number;
  /** Scheduled occurrences up to today (today counted only once resolved). */
  scheduled: number;
  lastCompleted?: ISODate;
}

/**
 * Walk the item's own schedule. A completed occurrence extends the streak;
 * a skipped one is excused (neither extends nor breaks); a missed or
 * unrecorded past occurrence breaks it. Today is still "open": an
 * unrecorded today does not break the streak.
 */
export function streakFor(task: Task, idx: CheckIndex, todayD: ISODate): StreakInfo {
  const m = idx.get(task.id);
  const dates = scheduledDates(task, task.startDate, todayD);
  let run = 0, longest = 0, total = 0, scheduled = 0;
  let lastCompleted: ISODate | undefined;
  for (const d of dates) {
    const c = m?.get(d);
    if (c?.status === 'completed') {
      run++; total++; scheduled++;
      lastCompleted = d;
      longest = Math.max(longest, run);
    } else if (c?.status === 'skipped') {
      // excused
    } else if (d === todayD && !c) {
      // still open today
    } else {
      run = 0; scheduled++;
    }
  }
  return { current: run, longest, total, scheduled, lastCompleted };
}

// ───────────────────────── Days ─────────────────────────

export type ItemState = 'completed' | 'skipped' | 'missed' | 'pending';
export interface DayItem { task: Task; state: ItemState; checkin?: CheckIn }
export type DayState = 'none' | 'complete' | 'partial' | 'missed' | 'open' | 'future';

export interface DayResult {
  date: ISODate;
  items: DayItem[];
  /** Occurrences that count (skips excluded). */
  due: number;
  done: number;
  missed: number;
  state: DayState;
}

/**
 * Everything that counts on a day: recurring occurrences, plus one-time tasks
 * completed that day. Open one-time tasks are listed on Home but don't count
 * against past days (they have no schedule to miss).
 */
export function dayResult(date: ISODate, tasks: Task[], idx: CheckIndex, todayD: ISODate): DayResult {
  const items: DayItem[] = [];
  for (const t of tasks) {
    if (t.type === 'task') {
      const c = idx.get(t.id)?.get(date);
      if (c?.status === 'completed') items.push({ task: t, state: 'completed', checkin: c });
      continue;
    }
    if (!isScheduled(t, date)) continue;
    const c = idx.get(t.id)?.get(date);
    let state: ItemState;
    if (c) state = c.status === 'completed' ? 'completed' : c.status === 'skipped' ? 'skipped' : 'missed';
    else state = date < todayD ? 'missed' : 'pending';
    items.push({ task: t, state, checkin: c });
  }
  const counted = items.filter((i) => i.state !== 'skipped');
  const due = counted.length;
  const done = counted.filter((i) => i.state === 'completed').length;
  const missed = counted.filter((i) => i.state === 'missed').length;
  let state: DayState;
  if (date > todayD) state = 'future';
  else if (due === 0) state = 'none';
  else if (done === due) state = 'complete';
  else if (date === todayD) state = 'open';
  else if (done === 0) state = 'missed';
  else state = 'partial';
  return { date, items, due, done, missed, state };
}

/**
 * "Days you showed up": consecutive days with at least one completed check-in.
 * Days with nothing scheduled and nothing done are neutral; today stays open.
 */
export function overallStreak(tasks: Task[], idx: CheckIndex, todayD: ISODate) {
  const firstDay = tasks.reduce<ISODate | undefined>((a, t) => (!a || t.startDate < a ? t.startDate : a), undefined);
  let current = 0, longest = 0;
  if (!firstDay) return { current, longest };
  for (const d of eachDay(minDate(firstDay, todayD), todayD)) {
    const r = dayResult(d, tasks, idx, todayD);
    if (r.done > 0) { current++; longest = Math.max(longest, current); }
    else if (r.due === 0 || d === todayD) { /* neutral / open */ }
    else current = 0;
  }
  return { current, longest };
}

export function totalCompleted(checkins: CheckIn[]): number {
  return checkins.filter((c) => c.status === 'completed').length;
}

// ───────────────────────── Challenges ─────────────────────────

export type ChallengeState = 'upcoming' | 'active' | 'achieved' | 'failed';
export interface ChallengeProgress {
  value: number;
  target: number;
  pct: number;
  state: ChallengeState;
  achievedOn?: ISODate;
  daysLeft: number;
}

export function challengeProgress(
  task: Task, idx: CheckIndex, entries: ProgressEntry[], todayD: ISODate,
): ChallengeProgress {
  const end = task.endDate ?? todayD;
  const daysLeft = Math.max(0, diffDays(todayD, end));
  let value = 0;
  let achievedOn: ISODate | undefined;
  let target = Math.max(1, task.target ?? 1);

  if (task.tracking === 'daily') {
    const all = scheduledDates(task, task.startDate, task.endDate ?? addDays(task.startDate, 29));
    target = Math.max(1, Math.min(task.target ?? all.length, all.length || 1));
    const m = idx.get(task.id);
    let stillPossible = 0;
    for (const d of all) {
      const c = m?.get(d);
      if (d <= todayD && c?.status === 'completed') {
        value++;
        if (value === target && !achievedOn) achievedOn = d;
      } else if (d > todayD || (d === todayD && !c)) {
        stillPossible++;
      }
    }
    const state: ChallengeState = todayD < task.startDate ? 'upcoming'
      : value >= target ? 'achieved'
      : value + stillPossible < target ? 'failed'
      : 'active';
    return { value, target, pct: Math.min(1, value / target), state, achievedOn, daysLeft };
  }

  if (task.tracking === 'habits') {
    // Every completed check-in of a linked habit inside the challenge window counts.
    const end = minDate(task.endDate ?? todayD, todayD);
    const dates: ISODate[] = [];
    for (const hid of task.linkedHabitIds ?? []) {
      const m = idx.get(hid);
      if (!m) continue;
      for (const c of m.values()) if (c.status === 'completed' && c.date >= task.startDate && c.date <= end) dates.push(c.date);
    }
    dates.sort();
    value = dates.length;
    if (value >= target) achievedOn = dates[target - 1];
    const state: ChallengeState = todayD < task.startDate ? 'upcoming'
      : value >= target ? 'achieved'
      : task.endDate && todayD > task.endDate ? 'failed'
      : 'active';
    return { value, target, pct: Math.min(1, value / target), state, achievedOn, daysLeft };
  }

  const mine = entries.filter((e) => e.taskId === task.id).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
  for (const e of mine) {
    value += e.amount;
    if (value >= target && !achievedOn) achievedOn = e.date;
  }
  const state: ChallengeState = todayD < task.startDate ? 'upcoming'
    : value >= target ? 'achieved'
    : task.endDate && todayD > task.endDate ? 'failed'
    : 'active';
  return { value, target, pct: Math.max(0, Math.min(1, value / target)), state, achievedOn, daysLeft };
}

// ───────────────────────── Months ─────────────────────────

export interface HabitMonth {
  task: Task;
  due: number;
  done: number;
  rate: number;
  bestRun: number;
}

export interface MonthStats {
  month: MonthKey;
  days: DayResult[];
  due: number;
  done: number;
  missed: number;
  skipped: number;
  rate: number;
  habits: HabitMonth[];
  bestHabit?: HabitMonth;
  longestRun: { task?: Task; days: number };
  goalsAchieved: Task[];
  rewardsUnlocked: Reward[];
  tasksCompleted: number;
  weeks: { label: string; rate: number; due: number; done: number }[];
  hasData: boolean;
}

export function monthStats(
  month: MonthKey, tasks: Task[], idx: CheckIndex, entries: ProgressEntry[], rewards: Reward[], todayD: ISODate,
): MonthStats {
  const from = monthStart(month);
  const to = minDate(monthEnd(month), todayD);
  const days = from <= todayD ? eachDay(from, to).map((d) => dayResult(d, tasks, idx, todayD)) : [];
  let due = 0, done = 0, missed = 0, skipped = 0;
  for (const d of days) {
    // today's open items aren't "due" yet unless resolved
    const counted = d.date === todayD ? d.items.filter((i) => i.state !== 'pending' && i.state !== 'skipped') : d.items.filter((i) => i.state !== 'skipped');
    due += counted.length;
    done += counted.filter((i) => i.state === 'completed').length;
    missed += counted.filter((i) => i.state === 'missed').length;
    skipped += d.items.filter((i) => i.state === 'skipped').length;
  }

  const habits: HabitMonth[] = tasks
    .filter((t) => t.type !== 'task' && (t.type === 'habit' || t.tracking === 'daily'))
    .map((t) => {
      const m = idx.get(t.id);
      let hd = 0, hn = 0, run = 0, best = 0;
      for (const d of scheduledDates(t, from, to)) {
        const c = m?.get(d);
        if (c?.status === 'skipped') continue;
        if (d === todayD && !c) continue;
        hd++;
        if (c?.status === 'completed') { hn++; run++; best = Math.max(best, run); } else run = 0;
      }
      return { task: t, due: hd, done: hn, rate: hd ? hn / hd : 0, bestRun: best };
    })
    .filter((h) => h.due > 0);

  const bestHabit = [...habits].sort((a, b) => b.rate - a.rate || b.done - a.done)[0];
  const longest = habits.reduce<{ task?: Task; days: number }>((a, h) => (h.bestRun > a.days ? { task: h.task, days: h.bestRun } : a), { days: 0 });

  const goalsAchieved = tasks.filter((t) => {
    if (t.type !== 'challenge') return false;
    const p = challengeProgress(t, idx, entries, todayD);
    return p.state === 'achieved' && p.achievedOn && monthOf(p.achievedOn) === month;
  });
  const rewardsUnlocked = rewards.filter((r) => r.unlockedAt && monthOf(toLocalISO(r.unlockedAt)) === month);
  const tasksCompleted = days.reduce((n, d) => n + d.items.filter((i) => i.task.type === 'task' && i.state === 'completed').length, 0);

  // Weeks: chunks of 7 days from the 1st.
  const weeks: MonthStats['weeks'] = [];
  for (let i = 0; i < days.length; i += 7) {
    const chunk = days.slice(i, i + 7);
    let wd = 0, wn = 0;
    for (const d of chunk) {
      const c = d.items.filter((x) => x.state !== 'skipped' && x.state !== 'pending');
      wd += c.length; wn += c.filter((x) => x.state === 'completed').length;
    }
    weeks.push({ label: `Wk ${i / 7 + 1}`, rate: wd ? wn / wd : 0, due: wd, done: wn });
  }

  return {
    month, days, due, done, missed, skipped, rate: due ? done / due : 0, habits, bestHabit,
    longestRun: longest, goalsAchieved, rewardsUnlocked, tasksCompleted, weeks,
    hasData: due > 0 || tasksCompleted > 0,
  };
}

function toLocalISO(ms: number): ISODate {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ───────────────────────── Rewards ─────────────────────────

export interface RewardEval {
  met: boolean;
  progress: number; // 0..1
  label: string; // human progress e.g. "12 / 20 check-ins"
  linkedNames: string[];
}

export function evaluateReward(
  r: Reward, tasks: Task[], idx: CheckIndex, entries: ProgressEntry[], rewards: Reward[], todayD: ISODate,
): RewardEval {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const linked = r.linkedIds.map((id) => byId.get(id)).filter(Boolean) as Task[];
  const linkedNames = linked.map((t) => t.title);

  switch (r.link) {
    case 'task': {
      const t = linked[0];
      if (!t) return { met: false, progress: 0, label: 'Linked task was deleted', linkedNames };
      const done = !!taskCompletion(t, idx);
      return { met: done, progress: done ? 1 : 0, label: done ? 'Task completed' : 'Waiting on task', linkedNames };
    }
    case 'challenge': {
      const t = linked[0];
      if (!t) return { met: false, progress: 0, label: 'Linked challenge was deleted', linkedNames };
      const p = challengeProgress(t, idx, entries, todayD);
      const unit = challengeUnit(t);
      return {
        met: p.state === 'achieved',
        progress: p.pct,
        label: p.state === 'failed' ? 'Challenge ended — try again soon' : `${fmtNum(p.value)} / ${fmtNum(p.target)} ${unit}`.trim(),
        linkedNames,
      };
    }
    case 'habits': {
      if (!linked.length) return { met: false, progress: 0, label: 'No habits linked', linkedNames };
      const need = Math.max(1, r.threshold ?? 1);
      if (r.habitMode === 'streak') {
        const cur = linked.map((t) => streakFor(t, idx, todayD).current);
        const worst = Math.min(...cur);
        const progress = cur.reduce((a, c) => a + Math.min(1, c / need), 0) / cur.length;
        return { met: worst >= need, progress, label: `Every habit at a ${need}-day streak (lowest: ${worst})`, linkedNames };
      }
      const end = r.targetDate ? minDate(r.targetDate, todayD) : todayD;
      let n = 0;
      for (const t of linked) {
        const m = idx.get(t.id);
        if (!m) continue;
        for (const c of m.values()) if (c.status === 'completed' && c.date >= r.startDate && c.date <= end) n++;
      }
      return { met: n >= need, progress: Math.min(1, n / need), label: `${n} / ${need} check-ins`, linkedNames };
    }
    case 'month': {
      const month = r.month ?? monthOf(todayD);
      const need = Math.max(1, Math.min(100, r.threshold ?? 80)) / 100;
      const s = monthStats(month, tasks, idx, entries, rewards, todayD);
      const over = todayD > monthEnd(month);
      const met = over && s.due > 0 && s.rate >= need;
      return {
        met,
        progress: s.due ? Math.min(1, s.rate / need) : 0,
        label: `${Math.round(s.rate * 100)}% of ${Math.round(need * 100)}% goal${over ? '' : ' · unlocks when the month ends'}`,
        linkedNames: [],
      };
    }
  }
}

export function rewardStatus(r: Reward, ev: RewardEval, todayD: ISODate): RewardStatus {
  if (r.claimedAt) return 'claimed';
  if (ev.met) return 'unlocked';
  if (todayD < r.startDate || ev.progress === 0) return 'locked';
  return 'in-progress';
}

export const fmtNum = (n: number) =>
  Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 2 });

/** Label for a challenge's progress number. */
export function challengeUnit(t: Task): string {
  if (t.tracking === 'daily') return 'days';
  if (t.tracking === 'habits') return t.unit || 'check-ins';
  return t.unit ?? '';
}

/** Active challenges that a habit's check-ins count toward. */
export function challengesFedBy(habitId: string, tasks: Task[]): Task[] {
  return tasks.filter((t) => t.type === 'challenge' && t.status !== 'archived' && t.tracking === 'habits' && (t.linkedHabitIds ?? []).includes(habitId));
}
