import { Camera, Trash2 } from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addEntry, deleteEntry, deleteImage, saveReward, saveTask, storeImage } from '../lib/actions';
import { addDays, addMonths, diffDays, fmtMonth, fmtShort, monthOf, today, weekday, WEEK } from '../lib/dates';
import { fmtNum } from '../lib/engine';
import { CATEGORIES, ICONS, REWARD_KINDS, TASK_COLORS } from '../lib/icons';
import { useData } from '../lib/data';
import type { ChallengeTracking, HabitRewardMode, Recurrence, RecurrenceKind, Reward, RewardLink, Task, TaskType } from '../lib/types';
import { useImageUrl } from './decor';
import { Cropper, type CropRequest } from './Cropper';
import { Button, Chips, Field, Segmented, Sheet, Toggle, cx } from './ui';

// ───────────────────────── Sheet registry ─────────────────────────

type Open =
  | { kind: 'task'; type?: TaskType; task?: Task; preset?: Partial<Task> }
  | { kind: 'reward'; reward?: Reward; linkTo?: { link: RewardLink; id: string } }
  | { kind: 'entry'; task: Task }
  | null;
const SheetCtx = createContext<(o: Open) => void>(() => {});
export const useSheets = () => useContext(SheetCtx);

export function SheetsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  return (
    <SheetCtx.Provider value={setOpen}>
      {children}
      <TaskSheet open={open?.kind === 'task'} onClose={close} initialType={open?.kind === 'task' ? open.type : undefined} task={open?.kind === 'task' ? open.task : undefined} preset={open?.kind === 'task' ? open.preset : undefined} />
      <RewardSheet open={open?.kind === 'reward'} onClose={close} reward={open?.kind === 'reward' ? open.reward : undefined} linkTo={open?.kind === 'reward' ? open.linkTo : undefined} />
      <EntrySheet open={open?.kind === 'entry'} onClose={close} task={open?.kind === 'entry' ? open.task : undefined} />
    </SheetCtx.Provider>
  );
}

// ───────────────────────── Task / habit / challenge ─────────────────────────

const REPEAT: { value: RecurrenceKind; label: string }[] = [
  { value: 'daily', label: 'Every day' }, { value: 'weekdays', label: 'Selected days' }, { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' }, { value: 'interval', label: 'Every N days' },
];

interface Draft {
  type: TaskType; title: string; description: string; category: string; icon: string; color: string;
  startDate: string; endDate: string; time: string; reminder: boolean; trackStreak: boolean;
  rec: RecurrenceKind; weekdays: number[]; weekday: number; monthDay: number; interval: number;
  tracking: ChallengeTracking; target: string; unit: string; successCriteria: string;
  linkedHabitIds: string[];
  rewardTitle: string; rewardCount: string;
}

function draftFrom(type: TaskType, t?: Task, preset?: Partial<Task>): Draft {
  const s = { ...preset, ...t };
  const td = today();
  return {
    type: t?.type ?? type,
    title: s.title ?? '', description: s.description ?? '', category: s.category ?? (type === 'habit' ? 'Self-care' : 'Growth'),
    icon: s.icon ?? (type === 'challenge' ? 'target' : type === 'task' ? 'check' : 'heart'), color: s.color ?? TASK_COLORS[0],
    startDate: s.startDate ?? td, endDate: s.endDate ?? (type === 'challenge' ? addDays(td, 29) : ''),
    time: s.time ?? '', reminder: s.reminder ?? false, trackStreak: s.trackStreak ?? true,
    rec: s.recurrence?.kind ?? 'daily', weekdays: s.recurrence?.weekdays ?? [1, 3, 5],
    weekday: s.recurrence?.weekday ?? weekday(s.startDate ?? td), monthDay: s.recurrence?.monthDay ?? Number((s.startDate ?? td).slice(8)),
    interval: s.recurrence?.interval ?? 2,
    tracking: s.tracking ?? 'daily', target: s.target != null ? String(s.target) : '', unit: s.unit ?? '', successCriteria: s.successCriteria ?? '',
    linkedHabitIds: s.linkedHabitIds ?? [],
    rewardTitle: '', rewardCount: '30',
  };
}

function TaskSheet({ open, onClose, initialType, task, preset }: { open: boolean; onClose: () => void; initialType?: TaskType; task?: Task; preset?: Partial<Task> }) {
  const { live } = useData();
  const habits = live.filter((t) => t.type === 'habit');
  const [d, setD] = useState<Draft>(() => draftFrom(initialType ?? 'habit'));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setD(draftFrom(initialType ?? 'habit', task, preset)); setErrors({}); } }, [open, task, initialType, preset]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const challengeDays = useMemo(() => {
    if (d.type !== 'challenge' || !d.endDate || d.endDate < d.startDate) return 0;
    return diffDays(d.startDate, d.endDate) + 1;
  }, [d.type, d.startDate, d.endDate]);

  const autoCriteria = d.type === 'challenge'
    ? d.tracking === 'daily'
      ? `Check in on ${d.target || challengeDays} of ${challengeDays} days`
      : d.tracking === 'habits'
        ? `${d.target || '…'} habit check-ins by ${d.endDate ? fmtShort(d.endDate) : 'the end date'}`
        : `Reach ${d.target || '…'} ${d.unit} by ${d.endDate ? fmtShort(d.endDate) : 'the end date'}`
    : '';

  const validate = () => {
    const e: Record<string, string> = {};
    if (!d.title.trim()) e.title = 'Give it a name';
    else if (d.title.length > 80) e.title = 'Keep it under 80 characters';
    if (d.endDate && d.endDate < d.startDate) e.endDate = 'Must be on or after the start date';
    if (d.type === 'habit' && d.rec === 'weekdays' && !d.weekdays.length) e.weekdays = 'Pick at least one day';
    if (d.type === 'habit' && d.rec === 'interval' && !(d.interval >= 1 && d.interval <= 365)) e.interval = 'Between 1 and 365';
    if (d.type === 'habit' && d.rec === 'monthly' && !(d.monthDay >= 1 && d.monthDay <= 31)) e.monthDay = 'Between 1 and 31';
    if (d.type === 'challenge') {
      if (!d.endDate) e.endDate = 'Challenges need an end date';
      const n = Number(d.target);
      if (d.tracking === 'amount' && !(n > 0)) e.target = 'Enter a target above 0';
      if (d.tracking === 'habits' && !(Number.isInteger(n) && n >= 1)) e.target = 'Enter how many check-ins';
      if (d.tracking === 'habits' && !d.linkedHabitIds.length) e.linked = 'Choose at least one habit';
      if (d.tracking === 'daily' && d.target && !(Number.isInteger(n) && n >= 1 && n <= challengeDays)) e.target = `Between 1 and ${challengeDays} days`;
    }
    if (d.rewardTitle && d.type === 'habit' && !(Number(d.rewardCount) >= 1)) e.rewardCount = 'At least 1';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async () => {
    if (!validate() || busy) return;
    setBusy(true);
    const recurrence: Recurrence | undefined = d.type === 'habit'
      ? { kind: d.rec, weekdays: d.rec === 'weekdays' ? [...d.weekdays].sort() : undefined, weekday: d.rec === 'weekly' ? d.weekday : undefined, monthDay: d.rec === 'monthly' ? d.monthDay : undefined, interval: d.rec === 'interval' ? d.interval : undefined }
      : d.type === 'challenge' ? { kind: 'daily' } : undefined;
    const payload = {
      ...(task ? { id: task.id } : {}),
      type: d.type, title: d.title.trim(), description: d.description.trim() || undefined, category: d.category, icon: d.icon, color: d.color,
      startDate: d.startDate, endDate: d.endDate || undefined, recurrence, time: d.time || undefined, reminder: d.time ? d.reminder : false,
      trackStreak: d.type === 'task' || (d.type === 'challenge' && d.tracking !== 'daily') ? false : d.trackStreak,
      linkedHabitIds: d.type === 'challenge' && d.tracking === 'habits' ? d.linkedHabitIds : undefined,
      tracking: d.type === 'challenge' ? d.tracking : undefined,
      target: d.type === 'challenge' ? (d.target ? Number(d.target) : d.tracking === 'daily' ? challengeDays : undefined) : undefined,
      unit: d.type === 'challenge' && d.tracking === 'amount' ? d.unit.trim() : undefined,
      successCriteria: d.type === 'challenge' ? d.successCriteria.trim() || autoCriteria : undefined,
    };
    const id = await saveTask(payload);
    if (id && d.rewardTitle.trim()) {
      await saveReward({
        title: d.rewardTitle.trim(), kind: 'Treat', startDate: d.startDate, targetDate: d.endDate || undefined,
        link: d.type === 'habit' ? 'habits' : d.type, linkedIds: [id],
        habitMode: d.type === 'habit' ? 'completions' : undefined, threshold: d.type === 'habit' ? Number(d.rewardCount) : undefined,
      });
    }
    setBusy(false);
    if (id) onClose();
  };

  const isEdit = !!task;
  return (
    <Sheet open={open} onClose={onClose} title={isEdit ? 'Edit' : d.type === 'habit' ? 'New habit' : d.type === 'challenge' ? 'New challenge' : 'New task'}
      footer={<Button size="lg" className="w-full" onClick={submit} disabled={busy}>{isEdit ? 'Save changes' : 'Create'}</Button>}>
      {!isEdit && (
        <Segmented className="mb-2" value={d.type} onChange={(v) => setD((x) => ({ ...draftFrom(v), title: x.title, description: x.description, icon: x.icon, color: x.color }))}
          options={[{ value: 'habit', label: 'Habit' }, { value: 'task', label: 'One-time task' }, { value: 'challenge', label: 'Challenge' }]} />
      )}
      {!isEdit && (
        <p className="text-[12.5px] text-mute mb-5">
          {d.type === 'habit' ? 'Something you repeat on a schedule — it builds a streak.'
            : d.type === 'task' ? 'A one-off to-do. Tick it once and it’s done.'
            : 'A target with an end date. It can count your habit check-ins automatically.'}
        </p>
      )}
      <Field label="Name" error={errors.title}>{(id) => (
        <input id={id} className="field" maxLength={90} placeholder={d.type === 'habit' ? 'e.g. Drink water before bed' : d.type === 'challenge' ? 'e.g. No takeaway for 30 days' : 'e.g. Organise my wardrobe'} value={d.title} onChange={(e) => set('title', e.target.value)} autoFocus={!isEdit} />
      )}</Field>
      <Field label="Description (optional)">{(id) => (
        <textarea id={id} className="field min-h-[72px]" maxLength={300} value={d.description} onChange={(e) => set('description', e.target.value)} placeholder="Why this matters to you…" />
      )}</Field>

      <p className="text-[13px] font-medium text-ink/80 mb-2">Icon & colour</p>
      <div className="grid grid-cols-9 gap-1.5 mb-3">
        {Object.entries(ICONS).slice(0, 27).map(([k, I]) => (
          <button key={k} type="button" aria-label={k} aria-pressed={d.icon === k} onClick={() => set('icon', k)}
            className={cx('tap aspect-square rounded-xl grid place-items-center', d.icon === k ? 'bg-accent text-onaccent' : 'bg-bg2 text-ink/70')}>
            <I size={17} />
          </button>
        ))}
      </div>
      <div className="flex gap-2.5 mb-5">
        {TASK_COLORS.map((c) => (
          <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={d.color === c} onClick={() => set('color', c)}
            className={cx('tap h-8 w-8 rounded-full ring-offset-2 ring-offset-surface', d.color === c && 'ring-2 ring-ink/60')} style={{ background: c }} />
        ))}
      </div>

      <p className="text-[13px] font-medium text-ink/80 mb-2">Category</p>
      <div className="mb-5"><Chips value={d.category} onChange={(v) => set('category', v)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} /></div>

      {d.type === 'habit' && (
        <>
          <p className="text-[13px] font-medium text-ink/80 mb-2">Repeat</p>
          <div className="mb-3"><Chips value={d.rec} onChange={(v) => set('rec', v)} options={REPEAT} /></div>
          {d.rec === 'weekdays' && (
            <div className="mb-4">
              <div className="flex gap-1.5">
                {WEEK.map((w) => {
                  const on = d.weekdays.includes(w.d);
                  return <button key={w.d} type="button" aria-pressed={on} onClick={() => set('weekdays', on ? d.weekdays.filter((x) => x !== w.d) : [...d.weekdays, w.d])}
                    className={cx('tap flex-1 h-10 rounded-xl text-[12.5px] font-semibold', on ? 'bg-accent text-onaccent' : 'bg-bg2 text-mute')}>{w.label.slice(0, 2)}</button>;
                })}
              </div>
              {errors.weekdays && <p className="text-[12.5px] text-red-500 mt-1">{errors.weekdays}</p>}
            </div>
          )}
          {d.rec === 'weekly' && (
            <div className="mb-4 flex gap-1.5">
              {WEEK.map((w) => <button key={w.d} type="button" aria-pressed={d.weekday === w.d} onClick={() => set('weekday', w.d)}
                className={cx('tap flex-1 h-10 rounded-xl text-[12.5px] font-semibold', d.weekday === w.d ? 'bg-accent text-onaccent' : 'bg-bg2 text-mute')}>{w.label.slice(0, 2)}</button>)}
            </div>
          )}
          {d.rec === 'monthly' && (
            <Field label="Day of the month" hint="31 means the last day of shorter months" error={errors.monthDay}>{(id) => (
              <input id={id} type="number" inputMode="numeric" min={1} max={31} className="field" value={d.monthDay} onChange={(e) => set('monthDay', Number(e.target.value))} />
            )}</Field>
          )}
          {d.rec === 'interval' && (
            <Field label="Repeat every … days" error={errors.interval}>{(id) => (
              <input id={id} type="number" inputMode="numeric" min={1} max={365} className="field" value={d.interval} onChange={(e) => set('interval', Number(e.target.value))} />
            )}</Field>
          )}
        </>
      )}

      {d.type === 'challenge' && (
        <>
          <p className="text-[13px] font-medium text-ink/80 mb-2">How will you track it?</p>
          <Segmented className="mb-2" value={d.tracking} onChange={(v) => set('tracking', v)} options={[{ value: 'daily', label: 'Daily yes/no' }, { value: 'habits', label: 'From habits' }, { value: 'amount', label: 'Log amounts' }]} />
          <p className="text-[12.5px] text-mute mb-4">
            {d.tracking === 'daily' ? 'Tick it off each day it went well — e.g. “no takeaway today”.'
              : d.tracking === 'habits' ? 'Every time you complete one of the habits below, it counts here automatically.'
              : 'Add amounts as you go — e.g. £25 saved, 1 book finished.'}
          </p>
          {d.tracking === 'habits' && (
            <div className="mb-4">
              {habits.length ? (
                <Chips multi value={d.linkedHabitIds} onChange={(id) => set('linkedHabitIds', d.linkedHabitIds.includes(id) ? d.linkedHabitIds.filter((x) => x !== id) : [...d.linkedHabitIds, id])}
                  options={habits.map((h) => ({ value: h.id, label: h.title }))} />
              ) : <p className="text-[13px] text-mute rounded-card-sm bg-bg2 p-3">You don’t have any habits yet. Create one first, then link it here.</p>}
              {errors.linked && <p className="text-[12.5px] text-red-500 mt-1">{errors.linked}</p>}
            </div>
          )}
        </>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label={d.type === 'task' ? 'Do on' : 'Starts'}>{(id) => (
          <input id={id} type="date" className="field" value={d.startDate} onChange={(e) => set('startDate', e.target.value || today())} />
        )}</Field>
        <Field label={d.type === 'task' ? 'Due (optional)' : d.type === 'challenge' ? 'Ends' : 'Ends (optional)'} error={errors.endDate}>{(id) => (
          <input id={id} type="date" className="field" value={d.endDate} min={d.startDate} onChange={(e) => set('endDate', e.target.value)} />
        )}</Field>
      </div>

      {d.type === 'challenge' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={d.tracking === 'daily' ? 'Days to succeed' : d.tracking === 'habits' ? 'Check-ins needed' : 'Target'} hint={d.tracking === 'daily' ? `Out of ${challengeDays || '…'} days` : undefined} error={errors.target}>{(id) => (
            <input id={id} type="number" inputMode="decimal" min={0} className="field" placeholder={d.tracking === 'daily' ? String(challengeDays || '') : d.tracking === 'habits' ? '15' : '200'} value={d.target} onChange={(e) => set('target', e.target.value)} />
          )}</Field>
          {d.tracking === 'amount' && (
            <Field label="Unit">{(id) => <input id={id} className="field" placeholder="£, books, workouts…" maxLength={16} value={d.unit} onChange={(e) => set('unit', e.target.value)} />}</Field>
          )}
        </div>
      )}
      {d.type === 'challenge' && (
        <Field label="Success looks like">{(id) => <input id={id} className="field" placeholder={autoCriteria} value={d.successCriteria} onChange={(e) => set('successCriteria', e.target.value)} />}</Field>
      )}

      {d.type !== 'challenge' && (
        <div className="grid grid-cols-2 gap-3 items-end">
          <Field label="Time (optional)">{(id) => <input id={id} type="time" className="field" value={d.time} onChange={(e) => set('time', e.target.value)} />}</Field>
          <div className="mb-4">{d.time && <Toggle checked={d.reminder} onChange={(v) => set('reminder', v)} label="Remind me" />}</div>
        </div>
      )}
      {d.time && d.reminder && <p className="text-[12.5px] text-mute -mt-2 mb-4">Reminders show inside the app at this time. iPhone doesn’t let offline web apps send notifications on their own.</p>}

      {d.type !== 'task' && (
        <div className="card px-4 mb-4"><Toggle checked={d.trackStreak} onChange={(v) => set('trackStreak', v)} label="Track streak" description="Count consecutive completed occurrences" /></div>
      )}

      {!isEdit && (
        <div className="card p-4 mb-2">
          <p className="font-medium text-[14.5px]">Reward yourself <span className="text-mute font-normal">(optional)</span></p>
          <p className="text-[12.5px] text-mute mb-3">
            {d.type === 'habit' ? 'Unlocks after this many check-ins.' : d.type === 'challenge' ? 'Unlocks only when the challenge succeeds.' : 'Unlocks when this task is done.'}
          </p>
          <input className="field mb-2" placeholder="e.g. Dinner at my favourite restaurant" maxLength={80} value={d.rewardTitle} onChange={(e) => set('rewardTitle', e.target.value)} />
          {d.type === 'habit' && d.rewardTitle && (
            <Field label="Check-ins needed" error={errors.rewardCount}>{(id) => <input id={id} type="number" inputMode="numeric" min={1} className="field" value={d.rewardCount} onChange={(e) => set('rewardCount', e.target.value)} />}</Field>
          )}
        </div>
      )}
    </Sheet>
  );
}

// ───────────────────────── Rewards ─────────────────────────

function RewardSheet({ open, onClose, reward, linkTo }: { open: boolean; onClose: () => void; reward?: Reward; linkTo?: { link: RewardLink; id: string } }) {
  const { live, today: td } = useData();
  const blank = (): Omit<Reward, 'id' | 'createdAt'> => ({
    title: '', description: '', kind: 'Treat', link: linkTo?.link ?? 'challenge', linkedIds: linkTo ? [linkTo.id] : [], habitMode: 'completions',
    threshold: linkTo?.link === 'month' ? 80 : 20, month: monthOf(td), startDate: td, targetDate: undefined,
  });
  const [r, setR] = useState(blank);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setR(reward ? { ...reward } : blank()); setErr({}); } }, [open, reward]); // eslint-disable-line react-hooks/exhaustive-deps
  const img = useImageUrl(r.imageId);
  const set = <K extends keyof Reward>(k: K, v: Reward[K]) => setR((x) => ({ ...x, [k]: v }));

  const options = r.link === 'task' ? live.filter((t) => t.type === 'task')
    : r.link === 'challenge' ? live.filter((t) => t.type === 'challenge')
    : r.link === 'habits' ? live.filter((t) => t.type === 'habit') : [];

  const [crop, setCrop] = useState<CropRequest | null>(null);
  const pickImage = async (f?: Blob) => {
    if (!f) return;
    const id = await storeImage(f, 1200);
    if (id) { if (r.imageId && r.imageId !== reward?.imageId) await deleteImage(r.imageId); set('imageId', id); }
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!r.title.trim()) e.title = 'Name your reward';
    if (r.link !== 'month' && !r.linkedIds.length) e.link = 'Choose what unlocks it';
    if ((r.link === 'habits' || r.link === 'month') && !(Number(r.threshold) >= 1)) e.threshold = 'Enter a number above 0';
    if (r.link === 'month' && Number(r.threshold) > 100) e.threshold = 'Up to 100%';
    setErr(e);
    if (Object.keys(e).length || busy) return;
    setBusy(true);
    const ok = await saveReward({ ...r, title: r.title.trim(), description: r.description?.trim() || undefined, ...(reward ? { id: reward.id } : {}) });
    setBusy(false);
    if (ok) onClose();
  };

  const months = [0, 1, 2].map((i) => addMonths(monthOf(td), i));
  return (
    <Sheet open={open} onClose={onClose} title={reward ? 'Edit reward' : 'New reward'} footer={<Button size="lg" className="w-full" onClick={submit} disabled={busy}>{reward ? 'Save reward' : 'Create reward'}</Button>}>
      <label className="tap relative block h-36 rounded-card overflow-hidden bg-blush mb-4 cursor-pointer">
        {img ? <img src={img} alt="" className="h-full w-full object-cover" /> : (
          <span className="absolute inset-0 grid place-items-center text-accentink text-[13.5px]"><span className="flex flex-col items-center gap-1"><Camera size={22} />Add a photo (optional)</span></span>
        )}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCrop({ file: f, aspect: 2.6, outWidth: 1200, title: 'Position photo' }); e.target.value = ''; }} />
      </label>
      <Cropper req={crop} onCancel={() => setCrop(null)} onDone={(b) => { setCrop(null); pickImage(b); }} />
      <Field label="Reward" error={err.title}>{(id) => <input id={id} className="field" maxLength={80} placeholder="Buy the dress I’ve been eyeing" value={r.title} onChange={(e) => set('title', e.target.value)} />}</Field>
      <Field label="Description (optional)">{(id) => <textarea id={id} className="field min-h-[64px]" maxLength={300} value={r.description ?? ''} onChange={(e) => set('description', e.target.value)} />}</Field>
      <p className="text-[13px] font-medium text-ink/80 mb-2">Type</p>
      <div className="mb-5"><Chips value={r.kind} onChange={(v) => set('kind', v)} options={REWARD_KINDS.map((k) => ({ value: k, label: k }))} /></div>

      <p className="text-[13px] font-medium text-ink/80 mb-2">Unlocks when…</p>
      <Segmented className="mb-3" value={r.link} onChange={(v) => setR((x) => ({ ...x, link: v, linkedIds: [], threshold: v === 'month' ? 80 : x.link === 'month' ? 20 : x.threshold }))}
        options={[{ value: 'challenge', label: 'Challenge' }, { value: 'task', label: 'Task' }, { value: 'habits', label: 'Habits' }, { value: 'month', label: 'Month' }]} />

      {r.link !== 'month' && (
        <div className="mb-4">
          {options.length ? (
            <div className="flex flex-col gap-2">
              {options.map((t) => {
                const on = r.linkedIds.includes(t.id);
                return (
                  <button key={t.id} type="button" aria-pressed={on}
                    onClick={() => set('linkedIds', r.link === 'habits' ? (on ? r.linkedIds.filter((x) => x !== t.id) : [...r.linkedIds, t.id]) : [t.id])}
                    className={cx('tap text-left rounded-card-sm border px-3.5 py-3 text-[14px]', on ? 'border-accent bg-blush font-medium' : 'border-line')}>
                    {t.title}
                  </button>
                );
              })}
            </div>
          ) : <p className="text-[13.5px] text-mute rounded-card-sm bg-bg2 p-3">You don’t have any active {r.link === 'habits' ? 'habits' : r.link === 'task' ? 'one-time tasks' : 'challenges'} yet. Create one first, then link it here.</p>}
          {err.link && <p className="text-[12.5px] text-red-500 mt-1">{err.link}</p>}
          {r.link === 'habits' && <p className="text-[12.5px] text-mute mt-2">Select one or more habits.</p>}
        </div>
      )}

      {r.link === 'habits' && (
        <>
          <Segmented className="mb-3" value={r.habitMode ?? 'completions'} onChange={(v: HabitRewardMode) => set('habitMode', v)} options={[{ value: 'completions', label: 'Total check-ins' }, { value: 'streak', label: 'Streak on all' }]} />
          <Field label={r.habitMode === 'streak' ? 'Streak length (each habit)' : 'Check-ins needed (combined)'} error={err.threshold}>{(id) => (
            <input id={id} type="number" inputMode="numeric" min={1} className="field" value={r.threshold ?? ''} onChange={(e) => set('threshold', Number(e.target.value))} />
          )}</Field>
          {r.habitMode !== 'streak' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Counting from">{(id) => <input id={id} type="date" className="field" value={r.startDate} onChange={(e) => set('startDate', e.target.value || td)} />}</Field>
              <Field label="Until (optional)">{(id) => <input id={id} type="date" className="field" min={r.startDate} value={r.targetDate ?? ''} onChange={(e) => set('targetDate', e.target.value || undefined)} />}</Field>
            </div>
          )}
        </>
      )}

      {r.link === 'month' && (
        <>
          <p className="text-[13px] font-medium text-ink/80 mb-2">Month</p>
          <div className="mb-3"><Chips value={r.month ?? monthOf(td)} onChange={(v) => set('month', v)} options={months.map((m) => ({ value: m, label: fmtMonth(m) }))} /></div>
          <Field label="Complete at least … % of scheduled habits" hint="Unlocks once the month is over and the goal is met." error={err.threshold}>{(id) => (
            <input id={id} type="number" inputMode="numeric" min={1} max={100} className="field" value={r.threshold ?? ''} onChange={(e) => set('threshold', Number(e.target.value))} />
          )}</Field>
        </>
      )}
      {r.link !== 'habits' && r.link !== 'month' && (
        <Field label="Target date (optional)">{(id) => <input id={id} type="date" className="field" value={r.targetDate ?? ''} onChange={(e) => set('targetDate', e.target.value || undefined)} />}</Field>
      )}
    </Sheet>
  );
}

// ───────────────────────── Challenge amount entries ─────────────────────────

function EntrySheet({ open, onClose, task }: { open: boolean; onClose: () => void; task?: Task }) {
  const { entries, today: td } = useData();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(td);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setAmount(''); setDate(td); setNote(''); setErr(''); } }, [open, td]);
  if (!task) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const mine = entries.filter((e) => e.taskId === task.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const submit = async () => {
    const n = Number(amount);
    if (!amount || !Number.isFinite(n) || n === 0) return setErr('Enter an amount (use a minus to correct)');
    if (date > td) return setErr('That date is in the future');
    await addEntry({ taskId: task.id, amount: n, date, note: note.trim() || undefined });
    setAmount(''); setNote('');
  };
  return (
    <Sheet open={open} onClose={onClose} title={`Log progress`}>
      <p className="text-mute text-[14px] -mt-1 mb-4">{task.title}</p>
      <div className="grid grid-cols-[1fr_1fr] gap-3">
        <Field label={`Amount${task.unit ? ` (${task.unit})` : ''}`} error={err}>{(id) => <input id={id} type="number" inputMode="decimal" className="field" value={amount} onChange={(e) => { setAmount(e.target.value); setErr(''); }} autoFocus />}</Field>
        <Field label="Date">{(id) => <input id={id} type="date" max={td} className="field" value={date} onChange={(e) => setDate(e.target.value || td)} />}</Field>
      </div>
      <Field label="Note (optional)">{(id) => <input id={id} className="field" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      <Button size="lg" className="w-full mb-5" onClick={submit}>Add</Button>
      {mine.length > 0 && <p className="text-[13px] font-medium text-ink/80 mb-2">History</p>}
      <div className="flex flex-col gap-2">
        {mine.map((e) => (
          <div key={e.id} className="flex items-center gap-3 rounded-card-sm bg-bg2 px-3.5 py-2.5">
            <span className="font-semibold text-accentink w-20">{e.amount > 0 ? '+' : ''}{fmtNum(e.amount)} {task.unit}</span>
            <span className="flex-1 min-w-0 text-[13px] text-mute truncate">{fmtShort(e.date)}{e.note ? ` · ${e.note}` : ''}</span>
            <button aria-label="Delete entry" className="tap p-2 text-mute" onClick={() => deleteEntry(e.id)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
