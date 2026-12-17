import { motion } from 'framer-motion';
import { ChevronRight, ListChecks, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Flame } from '../components/decor';
import { useSheets } from '../components/forms';
import { Button, Empty, IconButton, PageHeader, Pill, Segmented } from '../components/ui';
import { useData } from '../lib/data';
import { describeSchedule } from '../lib/describe';
import { streakFor, taskCompletion } from '../lib/engine';
import { iconFor } from '../lib/icons';
import { go } from '../lib/router';
import type { Task } from '../lib/types';

type Tab = 'habits' | 'todos' | 'paused' | 'archived';

export function Habits() {
  const { tasks, idx, today } = useData();
  const open = useSheets();
  const [tab, setTab] = useState<Tab>('habits');
  const list = useMemo(() => tasks.filter((t) => {
    if (tab === 'archived') return t.status === 'archived';
    if (tab === 'paused') return t.status === 'paused';
    if (t.status !== 'active') return false;
    return tab === 'habits' ? t.type === 'habit' : t.type === 'task';
  }), [tasks, tab]);
  const counts = useMemo(() => ({
    habits: tasks.filter((t) => t.status === 'active' && t.type === 'habit').length,
    todos: tasks.filter((t) => t.status === 'active' && t.type === 'task' && !taskCompletion(t, idx)).length,
  }), [tasks, idx]);

  const todosOpen = tab === 'todos' ? list.filter((t) => !taskCompletion(t, idx)) : list;
  const todosDone = tab === 'todos' ? list.filter((t) => taskCompletion(t, idx)) : [];

  return (
    <div>
      <PageHeader kicker={`${counts.habits} habits · ${counts.todos} to-dos`} title={<>My <span className="italic text-accentink">habits</span></>}
        right={<IconButton label="New" className="bg-accent text-onaccent hover:bg-accent btn-3d" onClick={() => open({ kind: 'task', type: tab === 'todos' ? 'task' : 'habit' })}><Plus size={20} /></IconButton>} />
      <Segmented className="mt-4 mb-5" value={tab} onChange={setTab} options={[{ value: 'habits', label: 'Habits' }, { value: 'todos', label: 'To-dos' }, { value: 'paused', label: 'Paused' }, { value: 'archived', label: 'Archived' }]} />

      {list.length === 0 ? (
        <Empty icon={<ListChecks size={22} />}
          title={tab === 'habits' ? 'No habits yet' : tab === 'todos' ? 'No to-dos' : tab === 'paused' ? 'Nothing paused' : 'Nothing archived'}
          text={tab === 'habits' ? 'Small, repeatable promises to yourself live here.' : tab === 'todos' ? 'One-time things like “organise my wardrobe”.' : tab === 'paused' ? 'Pause a habit when life gets busy — streaks are protected while paused.' : 'Archived items keep their history for your progress page.'}
          action={tab === 'habits' || tab === 'todos' ? <Button onClick={() => open({ kind: 'task', type: tab === 'todos' ? 'task' : 'habit' })}><Plus size={17} /> {tab === 'todos' ? 'Add a to-do' : 'Add a habit'}</Button> : undefined} />
      ) : (
        <div className="flex flex-col gap-2.5">
          {todosOpen.map((t, i) => <Row key={t.id} t={t} i={i} streak={t.trackStreak && t.type !== 'task' ? streakFor(t, idx, today).current : 0} done={t.type === 'task' && !!taskCompletion(t, idx)} />)}
          {todosDone.length > 0 && <p className="text-[12px] uppercase tracking-[0.16em] text-mute mt-4 mb-1">Completed</p>}
          {todosDone.map((t, i) => <Row key={t.id} t={t} i={i} streak={0} done />)}
        </div>
      )}
    </div>
  );
}

function Row({ t, i, streak, done }: { t: Task; i: number; streak: number; done: boolean }) {
  const Icon = iconFor(t.icon);
  return (
    <motion.button initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.3) }}
      onClick={() => go(`/task/${encodeURIComponent(t.id)}`)} className="tap card w-full text-left flex items-center gap-3 px-3.5 py-3 hover-lift">
      <span className="grid place-items-center h-11 w-11 shrink-0 rounded-2xl" style={{ background: `${t.color ?? '#FF69B4'}22`, color: t.color ?? 'rgb(var(--accent))' }}><Icon size={20} /></span>
      <span className="flex-1 min-w-0">
        <span className={`block font-medium truncate ${done ? 'line-through text-mute' : ''}`}>{t.title}</span>
        <span className="block text-[12.5px] text-mute truncate">{describeSchedule(t)}</span>
      </span>
      {t.status === 'paused' && <Pill>Paused</Pill>}
      {t.type === 'challenge' && <Pill>Challenge</Pill>}
      {streak > 0 && <span className="flex items-center text-[13px] font-semibold text-accentink"><Flame size={20} />{streak}</span>}
      <ChevronRight size={18} className="text-mute shrink-0" />
    </motion.button>
  );
}

