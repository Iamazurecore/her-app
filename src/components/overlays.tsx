import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Trophy, Heart } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { celebrations, toasts, type Celebration, type Toast } from '../lib/bus';
import { go } from '../lib/router';
import { Flame, Sparkle } from './decor';
import { Button, cx } from './ui';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Petal + heart confetti on a canvas. Cheap, and skipped entirely for reduced motion. */
function burst(canvas: HTMLCanvasElement) {
  if (reduced()) return () => {};
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = (canvas.width = innerWidth * dpr), H = (canvas.height = innerHeight * dpr);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().split(' ').join(',');
  const colors = [`rgb(${accent})`, '#FFC2DB', '#FFFFFF', '#F7A1C4', '#FFD6E7'];
  const parts = Array.from({ length: 110 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.42,
    vx: (Math.random() - 0.5) * 16 * dpr, vy: (-Math.random() * 15 - 5) * dpr,
    s: (Math.random() * 6 + 5) * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.25,
    c: colors[(Math.random() * colors.length) | 0], heart: Math.random() < 0.35,
  }));
  let raf = 0, t = 0;
  const heartPath = (s: number) => { ctx.beginPath(); ctx.moveTo(0, s * 0.35); ctx.bezierCurveTo(-s, -s * 0.3, -s * 0.45, -s, 0, -s * 0.45); ctx.bezierCurveTo(s * 0.45, -s, s, -s * 0.3, 0, s * 0.35); ctx.fill(); };
  const frame = () => {
    t++;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.38 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - t / 160);
      if (p.heart) heartPath(p.s); else { ctx.beginPath(); ctx.ellipse(0, 0, p.s * 0.5, p.s, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    if (t < 160) raf = requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
  };
  frame();
  return () => { cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); };
}

export function Celebrations() {
  const [queue, setQueue] = useState<Celebration[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => celebrations.on((c) => setQueue((q) => [...q, c])), []);
  const cur = queue[0];
  useEffect(() => {
    if (!cur || !canvas.current) return;
    navigator.vibrate?.(30);
    return burst(canvas.current);
  }, [cur]);
  const close = () => setQueue((q) => q.slice(1));

  return (
    <>
      <canvas ref={canvas} className="fixed inset-0 z-[80] pointer-events-none w-full h-full" aria-hidden />
      <AnimatePresence>
        {cur && (
          <div className="fixed inset-0 z-[70] grid place-items-center p-6" role="dialog" aria-modal="true" aria-label={cur.title}>
            <motion.div className="absolute inset-0 bg-black/45 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
            <motion.div
              key={cur.title + (cur.subtitle ?? '')}
              initial={{ scale: 0.8, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="relative w-full max-w-sm rounded-[32px] bg-surface p-7 text-center shadow-2xl overflow-hidden"
            >
              <div className="absolute inset-x-0 top-0 h-32 bg-blush" style={{ maskImage: 'linear-gradient(black, transparent)', WebkitMaskImage: 'linear-gradient(black, transparent)' }} />
              <Sparkle className="absolute top-6 left-8 text-accent/60 floaty" size={16} />
              <Sparkle className="absolute top-12 right-9 text-accent/40 floaty" size={11} />
              <div className="relative mx-auto mb-4 grid place-items-center">
                {cur.kind === 'milestone' && <Flame size={92} state="milestone" />}
                {cur.kind === 'reward' && <span className="grid place-items-center h-20 w-20 rounded-full bg-accent text-onaccent glow"><Gift size={36} /></span>}
                {cur.kind === 'goal' && <span className="grid place-items-center h-20 w-20 rounded-full bg-accent text-onaccent glow"><Trophy size={34} /></span>}
                {cur.kind === 'allDone' && <span className="grid place-items-center h-20 w-20 rounded-full bg-accent text-onaccent glow"><Heart size={34} fill="currentColor" /></span>}
              </div>
              <p className="relative text-[12px] uppercase tracking-[0.2em] text-accentink mb-1">
                {cur.kind === 'milestone' ? 'Streak milestone' : cur.kind === 'reward' ? 'Reward unlocked' : cur.kind === 'goal' ? 'Goal achieved' : 'Day complete'}
              </p>
              <h2 className="relative text-[28px] leading-tight font-medium">{cur.title}</h2>
              {cur.subtitle && <p className="relative text-mute mt-2 text-[15px]">{cur.subtitle}</p>}
              <div className="relative mt-6 flex flex-col gap-2">
                {cur.kind === 'reward'
                  ? <><Button size="lg" onClick={() => { close(); go('/rewards'); }}>See my reward</Button><Button variant="ghost" onClick={close}>Later</Button></>
                  : <Button size="lg" onClick={close}>Thank you ♡</Button>}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => toasts.on((t) => {
    setItems((x) => [...x.slice(-2), t]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), t.action ? 5000 : 2600);
  }), []);
  return (
    <div className="fixed inset-x-0 z-[65] flex flex-col items-center gap-2 px-4 pointer-events-none lg:bottom-6" style={{ bottom: 'calc(var(--nav-h) + var(--safe-bottom) + 14px)' }} aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id} layout initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }}
            className={cx('pointer-events-auto flex items-center gap-3 rounded-full pl-4 pr-2 py-2 text-[14px] font-medium shadow-lg max-w-[92vw]',
              t.tone === 'error' ? 'bg-red-500 text-white' : 'bg-ink text-bg')}
          >
            <span className="py-1">{t.text}</span>
            {t.action && <button className="tap rounded-full px-3 py-1.5 bg-white/15 text-[13px]" onClick={() => { t.action!.run(); setItems((x) => x.filter((i) => i.id !== t.id)); }}>{t.action.label}</button>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
