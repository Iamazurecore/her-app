import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, Gift, Minus, Target, X } from 'lucide-react';
import { setCheckin } from '../lib/actions';
import { fmtTime } from '../lib/dates';
import type { ItemState } from '../lib/engine';
import { iconFor } from '../lib/icons';
import { go } from '../lib/router';
import type { Task } from '../lib/types';
import { Flame } from './decor';
import { cx } from './ui';

export function CheckButton({ state, onClick, label }: { state: ItemState; onClick: () => void; label: string }) {
  const done = state === 'completed';
  return (
    <button
      onClick={onClick} aria-label={label} aria-pressed={done}
      className={cx('tap relative grid place-items-center h-9 w-9 shrink-0 rounded-full border-2 transition-colors',
        done ? 'bg-accent border-accent text-onaccent' : state === 'skipped' ? 'border-line bg-bg2 text-mute' : state === 'missed' ? 'border-red-300/70 text-red-400' : 'border-accent/45 hover:border-accent')}
    >
      <AnimatePresence initial={false}>
        {done && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
            <Check size={18} strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
      {state === 'skipped' && <Minus size={16} />}
      {state === 'missed' && <X size={16} />}
      {done && <motion.span className="absolute inset-0 rounded-full border-2 border-accent" initial={{ scale: 1, opacity: 0.7 }} animate={{ scale: 1.7, opacity: 0 }} transition={{ duration: 0.6 }} />}
    </button>
  );
}

const TYPE_LABEL = { task: 'Task', habit: 'Habit', challenge: 'Challenge' } as const;

export function TaskRow({ task, date, state, streak, hasReward, compact, feedsGoal }: {
  task: Task; date: string; state: ItemState; streak?: number; hasReward?: boolean; compact?: boolean; feedsGoal?: string;
}) {
  const Icon = iconFor(task.icon);
  const toggle = () => setCheckin(task.id, date, state === 'completed' ? null : 'completed');
  return (
    <motion.div layout className={cx('card flex items-center gap-3', compact ? 'px-3 py-2.5' : 'px-3.5 py-3')}>
      <button onClick={() => go(`/task/${encodeURIComponent(task.id)}`)} className="flex items-center gap-3 flex-1 min-w-0 text-left tap" aria-label={`Open ${task.title}`}>
        <span className="grid place-items-center h-10 w-10 shrink-0 rounded-2xl" style={{ background: `${task.color ?? '#FF69B4'}22`, color: task.color ?? 'rgb(var(--accent))' }}>
          <Icon size={19} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block font-medium text-[15px] truncate transition', state === 'completed' && 'text-mute line-through decoration-accent/60')}>{task.title}</span>
          <span className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[12px] text-mute mt-0.5">
            <span>{task.category}</span>
            <span aria-hidden>·</span>
            <span>{TYPE_LABEL[task.type]}</span>
            {task.time && <><span aria-hidden>·</span><span className="inline-flex items-center gap-0.5">{task.reminder && <Bell size={11} />}{fmtTime(task.time)}</span></>}
          </span>
          {!compact && task.description && <span className="block text-[12.5px] text-mute/90 truncate mt-0.5">{task.description}</span>}
        </span>
      </button>
      {!!streak && streak > 0 && (
        <span className="flex items-center text-[12.5px] font-semibold text-accentink" title={`${streak}-day streak`} aria-label={`${streak} streak`}>
          <Flame size={20} /> {streak}
        </span>
      )}
      {feedsGoal && <Target size={15} className="text-accent shrink-0" aria-label={`Counts toward ${feedsGoal}`}><title>{`Counts toward ${feedsGoal}`}</title></Target>}
      {hasReward && <Gift size={15} className="text-accent shrink-0" aria-label="Has a reward" />}
      <CheckButton state={state} onClick={toggle} label={state === 'completed' ? `Undo ${task.title}` : `Complete ${task.title}`} />
    </motion.div>
  );
}
