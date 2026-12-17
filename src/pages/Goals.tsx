import { Check, Gift, Link2, Plus, Target } from 'lucide-react';
import { useMemo } from 'react';
import { useSheets } from '../components/forms';
import { Bar, Button, Card, IconButton, PageHeader, Pill, ProgressRing, SectionTitle } from '../components/ui';
import { setCheckin } from '../lib/actions';
import { useData } from '../lib/data';
import { addDays, fmtShort, monthEnd, monthOf } from '../lib/dates';
import { challengeProgress, challengeUnit, fmtNum, type ChallengeProgress } from '../lib/engine';
import { go } from '../lib/router';
import type { Task } from '../lib/types';

const EXAMPLES: Partial<Task>[] = [
  { title: 'No takeaway for 30 days', icon: 'utensils', category: 'Food', tracking: 'daily' },
  { title: 'Save £200 this month', icon: 'piggy', category: 'Money', tracking: 'amount', target: 200, unit: '£' },
  { title: 'Read 4 books this month', icon: 'book', category: 'Growth', tracking: 'amount', target: 4, unit: 'books' },
  { title: 'Exercise 15 times this month', icon: 'dumbbell', category: 'Fitness', tracking: 'habits', target: 15 },
  { title: 'Cook at home for 30 days', icon: 'salad', category: 'Food', tracking: 'daily' },
];

export function Goals() {
  const { live, tasks, idx, entries, today, rewards } = useData();
  const open = useSheets();
  const all = useMemo(() => tasks.filter((t) => t.type === 'challenge').map((t) => ({ t, p: challengeProgress(t, idx, entries, today) })), [tasks, idx, entries, today]);
  const active = all.filter((x) => x.t.status !== 'archived' && (x.p.state === 'active' || x.p.state === 'upcoming'));
  const achieved = all.filter((x) => x.p.state === 'achieved');
  const ended = all.filter((x) => x.p.state === 'failed' || (x.t.status === 'archived' && x.p.state !== 'achieved'));
  const rewardFor = (id: string) => rewards.find((r) => r.linkedIds.includes(id));
  const monthEndD = monthEnd(monthOf(today));

  const preset = (e: Partial<Task>) => open({
    kind: 'task', type: 'challenge',
    preset: { ...e, startDate: today, endDate: e.title?.includes('month') ? monthEndD : addDays(today, 29) },
  });

  return (
    <div>
      <PageHeader kicker={`${active.length} active · ${achieved.length} achieved`} title={<>Goals & <span className="italic text-accentink">challenges</span></>}
        right={<IconButton label="New challenge" className="bg-accent text-onaccent hover:bg-accent btn-3d" onClick={() => open({ kind: 'task', type: 'challenge' })}><Plus size={20} /></IconButton>} />

      {active.length === 0 && (
        <Card className="mt-5 p-5">
          <div className="flex items-center gap-3 mb-1"><span className="h-11 w-11 rounded-full bg-blush grid place-items-center text-accent"><Target size={20} /></span><h3 className="text-[19px] font-medium">Start a challenge</h3></div>
          <p className="text-[13.5px] text-mute mb-4">A clear target, a time frame, and a reward waiting at the end. Tap an idea to start from it.</p>
          <div className="flex flex-col gap-2">
            {EXAMPLES.map((e) => <button key={e.title} onClick={() => preset(e)} className="tap text-left rounded-card-sm border border-line px-3.5 py-3 text-[14px] hover:bg-bg2">{e.title}</button>)}
          </div>
          <Button className="w-full mt-4" onClick={() => open({ kind: 'task', type: 'challenge' })}><Plus size={17} /> Create my own</Button>
        </Card>
      )}

      {active.length > 0 && <SectionTitle>In progress</SectionTitle>}
      <div className="flex flex-col gap-3">
        {active.map(({ t, p }) => <GoalCard key={t.id} t={t} p={p} today={today} reward={rewardFor(t.id)?.title} doneToday={idx.get(t.id)?.get(today)?.status === 'completed'} live={live.includes(t)} />)}
      </div>

      {active.length > 0 && (
        <div className="mt-5">
          <p className="text-[12px] uppercase tracking-[0.16em] text-mute mb-2">More ideas</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.filter((e) => !tasks.some((t) => t.title === e.title)).map((e) => (
              <button key={e.title} onClick={() => preset(e)} className="tap rounded-full border border-line bg-surface px-3 py-2 text-[13px]">+ {e.title}</button>
            ))}
          </div>
        </div>
      )}

      {achieved.length > 0 && <SectionTitle>Achieved ♡</SectionTitle>}
      <div className="flex flex-col gap-3">
        {achieved.map(({ t, p }) => <GoalCard key={t.id} t={t} p={p} today={today} reward={rewardFor(t.id)?.title} />)}
      </div>

      {ended.length > 0 && <SectionTitle>Past rounds</SectionTitle>}
      <div className="flex flex-col gap-3">
        {ended.map(({ t, p }) => <GoalCard key={t.id} t={t} p={p} today={today} />)}
      </div>
    </div>
  );
}

function GoalCard({ t, p, today, reward, doneToday, live }: { t: Task; p: ChallengeProgress; today: string; reward?: string; doneToday?: boolean; live?: boolean }) {
  const open = useSheets();
  const unit = challengeUnit(t);
  const { tasks } = useData();
  const feeders = (t.linkedHabitIds ?? []).map((id) => tasks.find((x) => x.id === id)?.title).filter(Boolean);
  const canCheck = live && t.tracking === 'daily' && p.state === 'active' && t.status === 'active';
  return (
    <Card className="p-4 hover-lift">
      <button className="tap w-full text-left flex items-center gap-4" onClick={() => go(`/task/${encodeURIComponent(t.id)}`)}>
        <ProgressRing value={p.pct} size={72} stroke={7}><span className="text-[15px] font-semibold">{Math.round(p.pct * 100)}%</span></ProgressRing>
        <span className="flex-1 min-w-0">
          <span className="block font-medium text-[16px] leading-snug">{t.title}</span>
          <span className="block text-[12.5px] text-mute mt-0.5">{fmtNum(p.value)} / {fmtNum(p.target)} {unit} · {p.state === 'upcoming' ? `starts ${fmtShort(t.startDate)}` : p.state === 'active' ? `${p.daysLeft} days left` : p.state === 'achieved' ? `done ${p.achievedOn ? fmtShort(p.achievedOn) : ''}` : `ended ${t.endDate ? fmtShort(t.endDate) : ''}`}</span>
          {t.tracking === 'habits' && <span className="flex items-center gap-1 text-[12px] text-accentink mt-1"><Link2 size={12} /> Counts: {feeders.join(', ') || 'no habits linked'}</span>}
          {reward && <span className="mt-1.5 inline-flex"><Pill><Gift size={12} /> {reward}</Pill></span>}
        </span>
      </button>
      {p.state === 'active' && <Bar value={(p.target ? p.value / p.target : 0)} thin className="mt-3" />}
      {canCheck && (
        <Button size="sm" variant={doneToday ? 'soft' : 'primary'} className="w-full mt-3" onClick={() => setCheckin(t.id, today, doneToday ? null : 'completed')}>
          <Check size={15} /> {doneToday ? 'Checked in today · undo' : 'Check in for today'}
        </Button>
      )}
      {live && t.tracking === 'amount' && p.state === 'active' && (
        <Button size="sm" className="w-full mt-3" onClick={() => open({ kind: 'entry', task: t })}><Plus size={15} /> Log progress</Button>
      )}
    </Card>
  );
}
