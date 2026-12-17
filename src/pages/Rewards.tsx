import { motion } from 'framer-motion';
import { Gift, Lock, MoreHorizontal, PartyPopper, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BowIcon, Sparkle, useImageUrl } from '../components/decor';
import { useSheets } from '../components/forms';
import { Bar, Button, Card, Empty, IconButton, PageHeader, Pill, Segmented, cx, useConfirm } from '../components/ui';
import { claimReward, deleteReward } from '../lib/actions';
import { useData } from '../lib/data';
import { fmtMonth, fmtShort, toISO } from '../lib/dates';
import { evaluateReward, rewardStatus, type RewardEval } from '../lib/engine';
import type { Reward, RewardStatus } from '../lib/types';

type F = 'all' | 'progress' | 'unlocked' | 'claimed';

export function Rewards() {
  const { tasks, idx, entries, rewards, today } = useData();
  const open = useSheets();
  const [f, setF] = useState<F>('all');
  const rows = useMemo(() => rewards.map((r) => {
    const ev = evaluateReward(r, tasks, idx, entries, rewards, today);
    return { r, ev, st: rewardStatus(r, ev, today) };
  }), [rewards, tasks, idx, entries, today]);
  const counts = { unlocked: rows.filter((x) => x.st === 'unlocked').length, claimed: rows.filter((x) => x.st === 'claimed').length };
  const shown = rows.filter((x) => f === 'all' || (f === 'progress' ? x.st === 'in-progress' || x.st === 'locked' : x.st === f))
    .sort((a, b) => order(a.st) - order(b.st) || b.ev.progress - a.ev.progress);

  return (
    <div>
      <PageHeader kicker={`${counts.unlocked} ready · ${counts.claimed} enjoyed`} title={<>My <span className="italic text-accentink">rewards</span></>}
        right={<IconButton label="New reward" className="bg-accent text-onaccent hover:bg-accent" onClick={() => open({ kind: 'reward' })}><Plus size={20} /></IconButton>} />
      <p className="text-[14px] text-mute mt-1">Little luxuries you earn by keeping your promises to yourself.</p>
      {rows.length > 0 && <Segmented className="mt-4 mb-5" value={f} onChange={setF} options={[{ value: 'all', label: 'All' }, { value: 'progress', label: 'Working on' }, { value: 'unlocked', label: 'Unlocked' }, { value: 'claimed', label: 'Claimed' }]} />}

      {rows.length === 0 ? (
        <div className="mt-5"><Empty icon={<Gift size={22} />} title="Treat yourself, properly" text="Set a reward — a new dress, a self-care day, your favourite takeaway — and link it to a goal so it unlocks when you’ve earned it." action={<Button onClick={() => open({ kind: 'reward' })}><Plus size={17} /> Create a reward</Button>} /></div>
      ) : shown.length === 0 ? (
        <Card className="p-6 text-center text-mute text-[14px]">Nothing here yet.</Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {shown.map(({ r, ev, st }, i) => <RewardCard key={r.id} r={r} ev={ev} st={st} i={i} />)}
        </div>
      )}
    </div>
  );
}

const order = (s: RewardStatus) => ({ unlocked: 0, 'in-progress': 1, locked: 2, claimed: 3 })[s];
const LABEL: Record<RewardStatus, string> = { locked: 'Locked', 'in-progress': 'In progress', unlocked: 'Unlocked', claimed: 'Claimed' };

function RewardCard({ r, ev, st, i }: { r: Reward; ev: RewardEval; st: RewardStatus; i: number }) {
  const img = useImageUrl(r.imageId);
  const open = useSheets();
  const confirm = useConfirm();
  const [menu, setMenu] = useState(false);
  const linkText = r.link === 'month' ? `${fmtMonth(r.month ?? '')} · ${r.threshold}% of habits`
    : ev.linkedNames.length ? ev.linkedNames.join(', ') : 'Linked item was removed — edit to relink';

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.3) }}
      className={cx('card overflow-hidden relative', st === 'unlocked' && 'glow')}>
      <div className="relative h-32 bg-blush overflow-hidden">
        {img ? <img src={img} alt="" className={cx('h-full w-full object-cover', st === 'locked' && 'grayscale-[40%]')} /> : (
          <div className="absolute inset-0 grid place-items-center">
            <BowIcon size={64} className="text-accent/80" />
            <Sparkle className="decor absolute left-6 top-5 text-accent/50 floaty" size={14} />
            <Sparkle className="decor absolute right-8 bottom-6 text-accent/40 floaty" size={10} />
          </div>
        )}
        {st === 'unlocked' && <div className="absolute inset-0 shimmer" />}
        <span className="absolute left-3 top-3"><Pill className={cx('backdrop-blur', st === 'unlocked' ? '!bg-accent !text-onaccent' : 'bg-surface/85')}>{st === 'locked' && <Lock size={11} />}{LABEL[st]}</Pill></span>
        <div className="absolute right-2 top-2">
          <IconButton label="Reward options" className="bg-surface/80 backdrop-blur h-9 w-9" onClick={() => setMenu((m) => !m)}><MoreHorizontal size={18} /></IconButton>
          {menu && (
            <div className="absolute right-0 mt-1 w-40 card p-1.5 z-10 shadow-xl" onMouseLeave={() => setMenu(false)}>
              <button className="tap w-full flex items-center gap-2 px-3 py-2.5 rounded-xl hover:bg-bg2 text-[14px]" onClick={() => { setMenu(false); open({ kind: 'reward', reward: r }); }}><Pencil size={15} /> Edit</button>
              {st === 'claimed' && <button className="tap w-full flex items-center gap-2 px-3 py-2.5 rounded-xl hover:bg-bg2 text-[14px]" onClick={() => { setMenu(false); claimReward(r.id, false); }}><Undo2 size={15} /> Unclaim</button>}
              <button className="tap w-full flex items-center gap-2 px-3 py-2.5 rounded-xl hover:bg-bg2 text-[14px] text-red-500" onClick={async () => { setMenu(false); if (await confirm({ title: 'Delete this reward?', text: r.title, confirm: 'Delete', danger: true })) deleteReward(r.id); }}><Trash2 size={15} /> Delete</button>
            </div>
          )}
        </div>
      </div>
      <div className="p-4">
        <p className="text-[11.5px] uppercase tracking-[0.14em] text-accentink">{r.kind}</p>
        <h3 className="text-[19px] font-medium leading-snug mt-0.5">{r.title}</h3>
        {r.description && <p className="text-[13px] text-mute mt-1 line-clamp-2">{r.description}</p>}
        <p className="text-[12.5px] text-mute mt-2 truncate">For: {linkText}</p>
        {st !== 'claimed' && (
          <>
            <div className="flex justify-between text-[12px] text-mute mt-3 mb-1.5"><span className="truncate pr-2">{ev.label}</span><span className="font-semibold text-ink">{Math.round(ev.progress * 100)}%</span></div>
            <Bar value={ev.progress} />
          </>
        )}
        {r.targetDate && st !== 'claimed' && <p className="text-[12px] text-mute mt-2">Target: {fmtShort(r.targetDate)}</p>}
        {st === 'unlocked' && <Button className="w-full mt-4" onClick={() => claimReward(r.id, true)}><PartyPopper size={17} /> Claim my reward</Button>}
        {st === 'claimed' && r.claimedAt && <p className="text-[13px] text-accentink mt-3 font-medium">Enjoyed on {fmtShort(toISO(new Date(r.claimedAt)))} ♡</p>}
      </div>
    </motion.div>
  );
}
