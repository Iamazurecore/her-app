import { Archive, ArchiveRestore, ArrowLeft, Check, Gift, Minus, Pause, Pencil, Play, Plus, Target, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Calendar, Legend, MonthNav, type CalTone } from '../components/Calendar';
import { Flame } from '../components/decor';
import { useSheets } from '../components/forms';
import { CheckButton } from '../components/TaskRow';
import { Bar, Button, Card, IconButton, Pill, ProgressRing, SectionTitle, Sheet, useConfirm } from '../components/ui';
import { archiveTask, deleteTask, pauseTask, resumeTask, saveNote, setCheckin } from '../lib/actions';
import { useData } from '../lib/data';
import { fmtLong, fmtShort, fmtShortYear, monthOf, toISO } from '../lib/dates';
import { describeSchedule } from '../lib/describe';
import { MILESTONES, challengeProgress, challengeUnit, challengesFedBy, evaluateReward, fmtNum, isScheduled, rewardStatus, streakFor, taskCompletion } from '../lib/engine';
import { iconFor } from '../lib/icons';
import { back, go } from '../lib/router';
import type { CheckInStatus } from '../lib/types';
import { Stat } from './Home';

export function TaskDetail({ id }: { id: string }) {
  const { tasks, idx, today, entries, rewards } = useData();
  const t = tasks.find((x) => x.id === id);
  const open = useSheets();
  const confirm = useConfirm();
  const [month, setMonth] = useState(monthOf(today));
  const [editDay, setEditDay] = useState<string>();
  const [note, setNote] = useState('');

  const streak = useMemo(() => (t && t.type !== 'task' ? streakFor(t, idx, today) : undefined), [t, idx, today]);
  const challenge = useMemo(() => (t?.type === 'challenge' ? challengeProgress(t, idx, entries, today) : undefined), [t, idx, entries, today]);
  const linkedRewards = useMemo(() => rewards.filter((r) => t && r.linkedIds.includes(t.id)), [rewards, t]);

  if (!t) {
    return (
      <div className="pt-safe">
        <IconButton label="Back" onClick={() => go('/habits')}><ArrowLeft size={20} /></IconButton>
        <Card className="p-6 mt-4 text-center text-mute">This item no longer exists.</Card>
      </div>
    );
  }

  const Icon = iconFor(t.icon);
  const m = idx.get(t.id);
  const done = t.type === 'task' ? taskCompletion(t, idx) : undefined;
  const todayC = m?.get(today);
  const todayState = todayC ? (todayC.status === 'completed' ? 'completed' : todayC.status === 'skipped' ? 'skipped' : 'missed') : 'pending';
  const scheduledToday = t.type !== 'task' && isScheduled(t, today);

  const tone = (d: string): CalTone => {
    if (d > today) return t.type !== 'task' && isScheduled(t, d) ? 'future' : 'off';
    const c = m?.get(d);
    if (t.type === 'task') return c?.status === 'completed' ? 'complete' : 'off';
    if (!isScheduled(t, d)) return c?.status === 'completed' ? 'complete' : 'off';
    if (!c) return d === today ? 'open' : 'missed';
    return c.status === 'completed' ? 'complete' : c.status === 'skipped' ? 'skipped' : 'missed';
  };

  const pickDay = (d: string) => { setNote(m?.get(d)?.notes ?? ''); setEditDay(d); };
  const setDay = async (s: CheckInStatus | null) => {
    if (!editDay) return;
    await setCheckin(t.id, editDay, s, s ? note.trim() || undefined : undefined);
    setEditDay(undefined);
  };

  const onDelete = async () => {
    if (await confirm({ title: `Delete “${t.title}”?`, text: 'Its check-ins and history will be removed for good. Archive instead if you want to keep your progress.', confirm: 'Delete', danger: true })) {
      await deleteTask(t.id); go('/habits');
    }
  };
  const flame = !streak?.current ? 'inactive' : MILESTONES.includes(streak.current) ? 'milestone' : 'active';

  return (
    <div>
      <div className="pt-safe flex items-center justify-between">
        <IconButton label="Back" onClick={() => back('/habits')}><ArrowLeft size={20} /></IconButton>
        <div className="flex gap-1">
          <IconButton label="Edit" onClick={() => open({ kind: 'task', task: t })}><Pencil size={18} /></IconButton>
          <IconButton label="Delete" onClick={onDelete}><Trash2 size={18} /></IconButton>
        </div>
      </div>

      <div className="flex items-start gap-4 mt-3">
        <span className="grid place-items-center h-14 w-14 shrink-0 rounded-[20px]" style={{ background: `${t.color ?? '#FF69B4'}22`, color: t.color ?? 'rgb(var(--accent))' }}><Icon size={26} /></span>
        <div className="min-w-0">
          <h1 className="text-[27px] leading-tight font-medium">{t.title}</h1>
          <p className="text-[13px] text-mute mt-1">{t.category} · {describeSchedule(t)}{t.time ? ` · ${t.time}` : ''}</p>
          <div className="flex gap-1.5 mt-2">
            {t.status === 'paused' && <Pill>Paused</Pill>}
            {t.status === 'archived' && <Pill>Archived</Pill>}
          </div>
        </div>
      </div>
      {t.description && <p className="mt-4 text-[14.5px] text-ink/80">{t.description}</p>}
      {t.type === 'habit' && challengesFedBy(t.id, tasks).length > 0 && (
        <button onClick={() => go('/goals')} className="tap mt-4 w-full card px-4 py-3 flex items-center gap-2 text-left text-[13.5px]">
          <Target size={16} className="text-accent shrink-0" />
          <span>Each check-in also counts toward <b className="font-semibold">{challengesFedBy(t.id, tasks).map((c) => c.title).join(', ')}</b></span>
        </button>
      )}

      {/* Today */}
      {t.status === 'active' && (scheduledToday || (t.type === 'task' && (!done || done.date === today)) ) && (
        <Card className="mt-5 p-4 flex items-center justify-between gap-3">
          <div><p className="font-medium">Today</p><p className="text-[12.5px] text-mute">{fmtLong(today)}</p></div>
          <CheckButton state={t.type === 'task' ? (done ? 'completed' : 'pending') : todayState} onClick={() => setCheckin(t.id, today, (t.type === 'task' ? done : todayC?.status === 'completed') ? null : 'completed')} label="Toggle today" />
        </Card>
      )}
      {t.type === 'task' && done && done.date !== today && (
        <Card className="mt-5 p-4 flex items-center justify-between">
          <p>Completed on {fmtShortYear(done.date)} ♡</p>
          <Button size="sm" variant="soft" onClick={() => setCheckin(t.id, done.date, null)}>Undo</Button>
        </Card>
      )}

      {/* Challenge progress */}
      {challenge && (
        <Card className="mt-5 p-5">
          <div className="flex items-center gap-5">
            <ProgressRing value={challenge.pct} size={104}><span className="font-display text-[24px]">{Math.round(challenge.pct * 100)}%</span></ProgressRing>
            <div className="flex-1">
              <p className="font-display text-[22px] leading-tight">{fmtNum(challenge.value)} <span className="text-mute text-[16px]">/ {fmtNum(challenge.target)} {challengeUnit(t)}</span></p>
              <p className="text-[13px] text-mute mt-1">{t.successCriteria}</p>
              {t.tracking === 'habits' && (
                <p className="text-[12.5px] mt-1.5 text-ink/80">Counts check-ins from: {(t.linkedHabitIds ?? []).map((id) => tasks.find((x) => x.id === id)?.title).filter(Boolean).join(', ') || '—'}</p>
              )}
              <p className="text-[12.5px] mt-2 font-medium text-accentink">
                {challenge.state === 'achieved' ? `Achieved ${challenge.achievedOn ? fmtShort(challenge.achievedOn) : ''} ♡` : challenge.state === 'failed' ? 'This round has ended — every attempt counts.' : challenge.state === 'upcoming' ? `Starts ${fmtShort(t.startDate)}` : `${challenge.daysLeft} days left`}
              </p>
            </div>
          </div>
          {t.tracking === 'amount' && <Button className="w-full mt-4" onClick={() => open({ kind: 'entry', task: t })}><Plus size={17} /> Log progress</Button>}
        </Card>
      )}

      {/* Streak */}
      {streak && t.trackStreak && (
        <>
          <SectionTitle>Streak</SectionTitle>
          <Card className="p-5">
            <div className="flex items-center gap-4 mb-4">
              <Flame size={56} state={flame} />
              <div><p className="font-display text-[30px] leading-none">{streak.current}</p><p className="text-[12.5px] text-mute">current streak</p></div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat label="Longest" value={streak.longest} />
              <Stat label="Completed" value={streak.total} />
              <Stat label="Success" value={`${streak.scheduled ? Math.round((streak.total / streak.scheduled) * 100) : 0}%`} />
            </div>
            <div className="flex gap-1.5 mt-4 flex-wrap">
              {MILESTONES.map((n) => <span key={n} className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium ${streak.longest >= n ? 'bg-accent text-onaccent' : 'bg-bg2 text-mute'}`}>{n}d</span>)}
            </div>
          </Card>
        </>
      )}

      {/* Calendar */}
      {t.type !== 'task' && (
        <>
          <SectionTitle>History</SectionTitle>
          <Card className="p-4">
            <MonthNav month={month} onChange={setMonth} max={monthOf(today)} />
            <div className="mt-3">
              <Calendar month={month} today={today} tone={tone} onPick={pickDay} label={(d) => `${fmtShort(d)}: ${tone(d)}`} />
            </div>
            <Legend items={[['complete', 'Done'], ['missed', 'Missed'], ['skipped', 'Skipped'], ['open', 'Today']]} />
            <p className="text-[12px] text-mute mt-3">Tap a past day to fix a check-in.</p>
          </Card>
        </>
      )}

      {/* Rewards */}
      <SectionTitle action={<button className="tap text-[13px] text-accentink font-medium" onClick={() => open({ kind: 'reward', linkTo: { link: t.type === 'habit' ? 'habits' : t.type, id: t.id } })}>+ Add reward</button>}>Rewards</SectionTitle>
      {linkedRewards.length ? (
        <div className="flex flex-col gap-2.5">
          {linkedRewards.map((r) => {
            const ev = evaluateReward(r, tasks, idx, entries, rewards, today);
            const st = rewardStatus(r, ev, today);
            return (
              <button key={r.id} onClick={() => go('/rewards')} className="tap card p-4 flex items-center gap-3 text-left">
                <Gift size={20} className="text-accent shrink-0" />
                <span className="flex-1 min-w-0"><span className="block font-medium truncate">{r.title}</span><span className="block text-[12px] text-mute mb-1.5">{ev.label}</span><Bar value={ev.progress} thin /></span>
                <Pill>{st === 'in-progress' ? 'In progress' : st[0].toUpperCase() + st.slice(1)}</Pill>
              </button>
            );
          })}
        </div>
      ) : <p className="text-[13.5px] text-mute">No reward linked yet. Give yourself something to look forward to.</p>}

      {/* Lifecycle */}
      <div className="flex flex-wrap gap-2 mt-8">
        {t.type !== 'task' && t.status === 'active' && <Button variant="outline" onClick={() => pauseTask(t.id)}><Pause size={16} /> Pause</Button>}
        {t.status === 'paused' && <Button variant="outline" onClick={() => resumeTask(t.id)}><Play size={16} /> Resume</Button>}
        {t.status !== 'archived'
          ? <Button variant="outline" onClick={async () => { if (await confirm({ title: 'Archive this?', text: 'It disappears from your days but its history stays in your progress.', confirm: 'Archive' })) archiveTask(t.id, true); }}><Archive size={16} /> Archive</Button>
          : <Button variant="outline" onClick={() => archiveTask(t.id, false)}><ArchiveRestore size={16} /> Restore</Button>}
      </div>
      <p className="text-[12px] text-mute mt-4">Created {fmtShortYear(toISO(new Date(t.createdAt)))}</p>

      <Sheet open={!!editDay} onClose={() => setEditDay(undefined)} title={editDay ? fmtLong(editDay) : ''}>
        {editDay && t.type !== 'task' && !isScheduled(t, editDay) && <p className="text-[13px] text-mute mb-3">Not a scheduled day — a completion here is a bonus and won’t affect the streak.</p>}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <Button variant={m?.get(editDay ?? '')?.status === 'completed' ? 'primary' : 'outline'} onClick={() => setDay('completed')}><Check size={16} /> Done</Button>
          <Button variant={m?.get(editDay ?? '')?.status === 'skipped' ? 'primary' : 'outline'} onClick={() => setDay('skipped')}><Minus size={16} /> Skip</Button>
          <Button variant={m?.get(editDay ?? '')?.status === 'missed' ? 'primary' : 'outline'} onClick={() => setDay('missed')}><X size={16} /> Missed</Button>
        </div>
        <textarea className="field min-h-[70px] mb-3" placeholder="Add a note (optional)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => editDay && m?.get(editDay) && saveNote(t.id, editDay, note)} />
        {m?.get(editDay ?? '') && <Button variant="ghost" className="w-full" onClick={() => setDay(null)}>Clear check-in</Button>}
      </Sheet>
    </div>
  );
}
