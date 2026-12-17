import { describe, expect, it } from 'vitest';
import { challengeProgress, dayResult, evaluateReward, indexCheckins, isScheduled, monthStats, overallStreak, rewardStatus, streakFor } from '../src/lib/engine';
import type { CheckIn, CheckInStatus, Reward, Task } from '../src/lib/types';

const T = (p: Partial<Task>): Task => ({
  id: 't', type: 'habit', title: 'Water', category: 'Health', icon: 'droplet', startDate: '2026-12-01',
  trackStreak: true, status: 'active', pauses: [], createdAt: 0, updatedAt: 0, order: 0,
  recurrence: { kind: 'daily' }, ...p,
});
const C = (taskId: string, date: string, status: CheckInStatus = 'completed'): CheckIn => ({ id: `${taskId}|${date}`, taskId, date, status });

describe('schedule', () => {
  it('weekdays: Mon/Wed/Fri only', () => {
    const t = T({ recurrence: { kind: 'weekdays', weekdays: [1, 3, 5] } });
    expect(isScheduled(t, '2026-12-07')).toBe(true); // Mon
    expect(isScheduled(t, '2026-12-08')).toBe(false); // Tue
  });
  it('monthly 31st clamps to month end', () => {
    const t = T({ startDate: '2026-01-31', recurrence: { kind: 'monthly', monthDay: 31 } });
    expect(isScheduled(t, '2026-02-28')).toBe(true);
    expect(isScheduled(t, '2026-04-30')).toBe(true);
  });
  it('pause and archive hide occurrences', () => {
    const t = T({ pauses: [{ from: '2026-12-05', to: '2026-12-08' }], archivedAt: '2026-12-20' });
    expect(isScheduled(t, '2026-12-06')).toBe(false);
    expect(isScheduled(t, '2026-12-08')).toBe(true);
    expect(isScheduled(t, '2026-12-20')).toBe(false);
  });
});

describe('streaks', () => {
  it('daily: 3 done then a miss resets', () => {
    const t = T({});
    const idx = indexCheckins([C('t', '2026-12-01'), C('t', '2026-12-02'), C('t', '2026-12-03'), C('t', '2026-12-04', 'missed'), C('t', '2026-12-05')]);
    const s = streakFor(t, idx, '2026-12-05');
    expect(s).toMatchObject({ current: 1, longest: 3, total: 4 });
  });
  it('unrecorded past day breaks; unrecorded today does not', () => {
    const t = T({});
    const idx = indexCheckins([C('t', '2026-12-01'), C('t', '2026-12-02')]);
    expect(streakFor(t, idx, '2026-12-03').current).toBe(2);
    expect(streakFor(t, idx, '2026-12-04').current).toBe(0);
  });
  it('M/W/F habit keeps streak across Tuesday', () => {
    const t = T({ recurrence: { kind: 'weekdays', weekdays: [1, 3, 5] } });
    const idx = indexCheckins([C('t', '2026-12-07'), C('t', '2026-12-09'), C('t', '2026-12-11')]);
    expect(streakFor(t, idx, '2026-12-13').current).toBe(3);
  });
  it('skip is excused', () => {
    const t = T({});
    const idx = indexCheckins([C('t', '2026-12-01'), C('t', '2026-12-02', 'skipped'), C('t', '2026-12-03')]);
    expect(streakFor(t, idx, '2026-12-03').current).toBe(2);
  });
  it('weekly habit evaluated per week', () => {
    const t = T({ recurrence: { kind: 'weekly', weekday: 0 } });
    const idx = indexCheckins([C('t', '2026-12-06'), C('t', '2026-12-13')]);
    expect(streakFor(t, idx, '2026-12-19').current).toBe(2);
    expect(streakFor(t, idx, '2026-12-21').current).toBe(0);
  });
  it('overall streak: showing up days', () => {
    const t = T({});
    const idx = indexCheckins([C('t', '2026-12-01'), C('t', '2026-12-02')]);
    expect(overallStreak([t], idx, '2026-12-03')).toEqual({ current: 2, longest: 2 });
  });
});

describe('days & months', () => {
  it('day states', () => {
    const a = T({ id: 'a' }), b = T({ id: 'b' });
    const idx = indexCheckins([C('a', '2026-12-01')]);
    expect(dayResult('2026-12-01', [a, b], idx, '2026-12-03').state).toBe('partial');
    expect(dayResult('2026-12-02', [a, b], idx, '2026-12-03').state).toBe('missed');
    expect(dayResult('2026-12-03', [a, b], idx, '2026-12-03').state).toBe('open');
  });
  it('month rate from real data', () => {
    const a = T({ id: 'a' });
    const idx = indexCheckins([C('a', '2026-12-01'), C('a', '2026-12-02')]);
    const s = monthStats('2026-12', [a], idx, [], [], '2026-12-04'); // 1,2,3 due; 4 open
    expect(s.due).toBe(3); expect(s.done).toBe(2); expect(s.missed).toBe(1);
  });
});

describe('challenges & rewards', () => {
  const ch = T({ id: 'c', type: 'challenge', tracking: 'daily', startDate: '2026-12-01', endDate: '2026-12-30', target: 30 });
  it('daily challenge fails when impossible', () => {
    const idx = indexCheckins([C('c', '2026-12-01'), C('c', '2026-12-02', 'missed')]);
    expect(challengeProgress(ch, idx, [], '2026-12-03').state).toBe('failed');
  });
  it('amount challenge', () => {
    const sv = T({ id: 's', type: 'challenge', tracking: 'amount', target: 200, unit: '£', endDate: '2026-12-31' });
    const p = challengeProgress(sv, indexCheckins([]), [{ id: '1', taskId: 's', date: '2026-12-02', amount: 150, createdAt: 1 }, { id: '2', taskId: 's', date: '2026-12-09', amount: 60, createdAt: 2 }], '2026-12-10');
    expect(p.state).toBe('achieved'); expect(p.achievedOn).toBe('2026-12-09');
  });
  it('reward stays locked until challenge achieved', () => {
    const r: Reward = { id: 'r', title: 'Takeaway', kind: 'Treat', link: 'challenge', linkedIds: ['c'], startDate: '2026-12-01', createdAt: 0 };
    const dates = Array.from({ length: 29 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    const idx = indexCheckins(dates.map((d) => C('c', d)));
    const ev = evaluateReward(r, [ch], idx, [], [], '2026-12-29');
    expect(ev.met).toBe(false); expect(rewardStatus(r, ev, '2026-12-29')).toBe('in-progress');
    const idx2 = indexCheckins([...dates, '2026-12-30'].map((d) => C('c', d)));
    expect(evaluateReward(r, [ch], idx2, [], [], '2026-12-30').met).toBe(true);
  });
  it('month reward only unlocks after month ends', () => {
    const a = T({ id: 'a' });
    const r: Reward = { id: 'r', title: 'Dress', kind: 'Shopping', link: 'month', linkedIds: [], month: '2026-12', threshold: 80, startDate: '2026-12-01', createdAt: 0 };
    const days = Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    const idx = indexCheckins(days.map((d) => C('a', d)));
    expect(evaluateReward(r, [a], idx, [], [], '2026-12-31').met).toBe(false);
    expect(evaluateReward(r, [a], idx, [], [], '2027-01-01').met).toBe(true);
  });
  it('habit-linked challenge counts habit check-ins in its window', () => {
    const gym = T({ id: 'g' });
    const ch = T({ id: 'x', type: 'challenge', tracking: 'habits', linkedHabitIds: ['g'], startDate: '2026-12-01', endDate: '2026-12-31', target: 3 });
    const idx = indexCheckins([C('g', '2026-11-30'), C('g', '2026-12-02'), C('g', '2026-12-05', 'skipped'), C('g', '2026-12-06'), C('g', '2026-12-09')]);
    const p = challengeProgress(ch, idx, [], '2026-12-10');
    expect(p.value).toBe(3); expect(p.state).toBe('achieved'); expect(p.achievedOn).toBe('2026-12-09');
    expect(challengeProgress(ch, indexCheckins([C('g', '2026-12-02')]), [], '2027-01-01').state).toBe('failed');
    expect(isScheduled(ch, '2026-12-03')).toBe(false); // no daily check-in of its own
  });
});
