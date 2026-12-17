import { BarChart3, CalendarHeart } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar as RBar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Calendar, Legend, MonthNav, type CalTone } from '../components/Calendar';
import { Flame, FlowerSprig } from '../components/decor';
import { Bar, Card, Empty, PageHeader, SectionTitle } from '../components/ui';
import { useData } from '../lib/data';
import { addDays, fmtMonthName, fmtShort, minDate, monthEnd, monthOf, monthStart } from '../lib/dates';
import { monthStats, scheduledDates, streakFor, type MonthStats } from '../lib/engine';
import { iconFor } from '../lib/icons';
import { go } from '../lib/router';
import { useSettings, isDark } from '../lib/settings';

export function Progress() {
  const { tasks, idx, entries, rewards, today } = useData();
  const settings = useSettings();
  const [month, setMonth] = useState(monthOf(today));
  const s = useMemo(() => monthStats(month, tasks, idx, entries, rewards, today), [month, tasks, idx, entries, rewards, today]);
  const dark = isDark(settings);
  const c = { accent: settings.accent, grid: dark ? '#2a282c' : '#f4e3eb', text: dark ? '#A1A1AA' : '#817781', tipBg: dark ? '#171717' : '#ffffff' };
  const isCurrent = month === monthOf(today);

  const tone = (d: string): CalTone => {
    const r = s.days.find((x) => x.date === d);
    if (!r) return d > today ? 'future' : 'none';
    return r.state === 'complete' ? 'complete' : r.state === 'partial' ? 'partial' : r.state === 'missed' ? 'missed' : r.state === 'open' ? 'open' : r.state === 'future' ? 'future' : 'none';
  };
  const daily = s.days.map((d) => {
    // today: open items count as not-done-yet, matching the Home ring
    const counted = d.items.filter((i) => i.state !== 'skipped' && (i.state !== 'pending' || d.date === today));
    return { day: Number(d.date.slice(8)), rate: counted.length ? Math.round((counted.filter((i) => i.state === 'completed').length / counted.length) * 100) : null };
  });
  const tip = { contentStyle: { background: c.tipBg, border: `1px solid ${c.grid}`, borderRadius: 14, fontSize: 13 }, labelStyle: { color: c.text } };

  return (
    <div>
      <PageHeader kicker="Your journey" title={<>Pro<span className="italic text-accentink">gress</span></>} />
      <div className="mt-3"><MonthNav month={month} onChange={setMonth} max={monthOf(today)} /></div>

      {!s.hasData ? (
        <div className="mt-4"><Empty icon={<BarChart3 size={22} />} title={month > monthOf(today) ? 'Not yet' : 'No check-ins this month'} text="Your monthly story appears here once you start checking in. Everything you see is calculated from what you actually logged." /></div>
      ) : (
        <>
          <Report s={s} isCurrent={isCurrent} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
            <Tile label="Completed" value={s.done} sub={`of ${s.due} scheduled`} />
            <Tile label="Completion" value={`${Math.round(s.rate * 100)}%`} sub={isCurrent ? 'so far' : 'for the month'} />
            <Tile label="Missed" value={s.missed} sub={`${s.skipped} skipped`} />
            <Tile label="Best run" value={s.longestRun.days} sub={s.longestRun.task?.title ?? '—'} />
            <Tile label="Goals achieved" value={s.goalsAchieved.length} />
            <Tile label="Rewards unlocked" value={s.rewardsUnlocked.length} />
            <Tile label="To-dos done" value={s.tasksCompleted} />
            <Tile label="Strongest" value={s.bestHabit ? `${Math.round(s.bestHabit.rate * 100)}%` : '—'} sub={s.bestHabit?.task.title} />
          </div>

          <SectionTitle>Calendar</SectionTitle>
          <Card className="p-4">
            <Calendar month={month} today={today} tone={tone} onPick={(d) => go(`/day/${d}`)} label={(d) => `${fmtShort(d)}: ${tone(d)}`} />
            <Legend items={[['complete', 'All done'], ['partial', 'Partly'], ['missed', 'Missed'], ['none', 'Nothing scheduled']]} />
            <p className="text-[12px] text-mute mt-2">Tap a day to see or fix its check-ins.</p>
          </Card>

          <SectionTitle>Daily completion</SectionTitle>
          <Card className="p-3 pt-4">
            <div className="h-48" role="img" aria-label="Daily completion rate chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.accent} stopOpacity={0.35} /><stop offset="1" stopColor={c.accent} stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid stroke={c.grid} vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: c.text, fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fill: c.text, fontSize: 11 }} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip {...tip} formatter={(v) => [v == null ? 'Nothing due' : `${v}%`, 'Completed']} labelFormatter={(l) => `${fmtMonthName(month)} ${l}`} />
                  <Area type="monotone" dataKey="rate" stroke={c.accent} strokeWidth={2.5} fill="url(#ar)" connectNulls dot={false} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <SectionTitle>Weekly consistency</SectionTitle>
          <Card className="p-3 pt-4">
            <div className="h-40" role="img" aria-label="Weekly consistency chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s.weeks.map((w) => ({ ...w, pct: Math.round(w.rate * 100) }))} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke={c.grid} vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: c.text, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fill: c.text, fontSize: 11 }} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip {...tip} cursor={{ fill: `${c.accent}14` }} formatter={(v, _n, p) => [`${v}% (${(p.payload as { done: number }).done}/${(p.payload as { due: number }).due})`, 'Completed']} />
                  <RBar dataKey="pct" radius={[10, 10, 4, 4]} maxBarSize={44}>
                    {s.weeks.map((w, i) => <Cell key={i} fill={c.accent} fillOpacity={0.35 + 0.65 * w.rate} />)}
                  </RBar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {s.habits.length > 1 && (
            <>
              <SectionTitle>Habit comparison</SectionTitle>
              <Card className="p-3 pt-4">
                <div style={{ height: 36 * s.habits.length + 20 }} role="img" aria-label="Habit comparison chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={[...s.habits].sort((a, b) => b.rate - a.rate).map((h) => ({ name: h.task.title.length > 16 ? `${h.task.title.slice(0, 15)}…` : h.task.title, pct: Math.round(h.rate * 100) }))} margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
                      <XAxis type="number" domain={[0, 100]} hide />
                      <YAxis type="category" dataKey="name" width={112} tick={{ fill: c.text, fontSize: 12 }} tickLine={false} axisLine={false} />
                      <Tooltip {...tip} cursor={{ fill: `${c.accent}14` }} formatter={(v) => [`${v}%`, 'Completion']} />
                      <RBar dataKey="pct" fill={c.accent} radius={[4, 10, 10, 4]} maxBarSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </>
          )}

          <SectionTitle>Habit performance</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {s.habits.map((h) => <HabitPerf key={h.task.id} h={h} month={month} />)}
          </div>
        </>
      )}
    </div>
  );
}

function HabitPerf({ h, month }: { h: MonthStats['habits'][number]; month: string }) {
  const { idx, today } = useData();
  const st = streakFor(h.task, idx, today);
  const Icon = iconFor(h.task.icon);
  // weekly performance: rate per 7-day chunk inside the month
  const weeks = useMemo(() => {
    const out: number[] = [];
    const end = minDate(monthEnd(month), today);
    for (let d = monthStart(month); d <= end; d = addDays(d, 7)) {
      const to = minDate(addDays(d, 6), end);
      const ds = scheduledDates(h.task, d, to).filter((x) => x !== today || idx.get(h.task.id)?.get(x));
      const m = idx.get(h.task.id);
      const counted = ds.filter((x) => m?.get(x)?.status !== 'skipped');
      out.push(counted.length ? counted.filter((x) => m?.get(x)?.status === 'completed').length / counted.length : -1);
    }
    return out;
  }, [h.task, month, today, idx]);
  return (
    <button onClick={() => go(`/task/${encodeURIComponent(h.task.id)}`)} className="tap card p-4 text-left">
      <div className="flex items-center gap-3">
        <span className="grid place-items-center h-9 w-9 shrink-0 rounded-xl" style={{ background: `${h.task.color ?? '#FF69B4'}22`, color: h.task.color ?? 'rgb(var(--accent))' }}><Icon size={17} /></span>
        <span className="flex-1 min-w-0 font-medium truncate">{h.task.title}</span>
        <span className="font-display text-[19px]">{Math.round(h.rate * 100)}%</span>
      </div>
      <Bar value={h.rate} thin className="mt-3" />
      <div className="flex items-center justify-between mt-3 text-[12px] text-mute">
        <span className="flex items-center gap-0.5"><Flame size={16} state={st.current ? 'active' : 'inactive'} />{st.current} now</span>
        <span>Best {st.longest}</span>
        <span>{h.done}/{h.due} this month</span>
        <span>{st.total} all-time</span>
      </div>
      <div className="flex gap-1 mt-3" aria-label="Weekly performance">
        {weeks.map((w, i) => (
          <span key={i} className="flex-1 h-1.5 rounded-full" title={`Week ${i + 1}: ${w < 0 ? 'nothing due' : `${Math.round(w * 100)}%`}`}
            style={{ background: w < 0 ? 'rgb(var(--line))' : `rgb(var(--accent) / ${0.2 + 0.8 * w})` }} />
        ))}
      </div>
    </button>
  );
}

function Tile({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <Card className="p-3.5">
      <p className="text-[11.5px] text-mute">{label}</p>
      <p className="font-display text-[25px] leading-tight mt-0.5">{value}</p>
      {sub && <p className="text-[11.5px] text-mute truncate">{sub}</p>}
    </Card>
  );
}

function Report({ s, isCurrent }: { s: MonthStats; isCurrent: boolean }) {
  const name = fmtMonthName(s.month);
  const lines: string[] = [];
  lines.push(`You completed ${Math.round(s.rate * 100)}% of your scheduled habits${isCurrent ? ' so far' : ''}.`);
  if (s.longestRun.task && s.longestRun.days > 1) lines.push(`You kept your ${s.longestRun.task.title.toLowerCase()} streak going for ${s.longestRun.days} in a row.`);
  if (s.goalsAchieved.length) lines.push(`You achieved ${s.goalsAchieved.length} personal goal${s.goalsAchieved.length > 1 ? 's' : ''}.`);
  if (s.rewardsUnlocked.length) lines.push(`You unlocked ${s.rewardsUnlocked.length} reward${s.rewardsUnlocked.length > 1 ? 's' : ''}.`);
  if (s.bestHabit && s.habits.length > 1) lines.push(`Your strongest habit was ${s.bestHabit.task.title.toLowerCase()}.`);
  if (s.tasksCompleted) lines.push(`You ticked off ${s.tasksCompleted} to-do${s.tasksCompleted > 1 ? 's' : ''}.`);
  return (
    <Card className="relative overflow-hidden mt-4 p-5">
      <FlowerSprig className="absolute -right-4 -bottom-6 w-36 text-accent/50" />
      <p className="text-[11.5px] uppercase tracking-[0.18em] text-accentink flex items-center gap-1.5"><CalendarHeart size={13} /> {isCurrent ? 'This month so far' : 'Monthly report'}</p>
      <h2 className="text-[26px] font-medium mt-1">My <span className="italic">{name}</span> progress</h2>
      <ul className="mt-3 space-y-1.5 relative">
        {lines.map((l) => <li key={l} className="text-[14.5px] flex gap-2"><span className="text-accent">♡</span><span>{l}</span></li>)}
      </ul>
    </Card>
  );
}
