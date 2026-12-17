import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId, useState } from 'react';
import { db } from '../lib/db';
import type { FrameId } from '../lib/types';
import { cx } from './ui';

// ───────────────────────── Streak flame ─────────────────────────

/**
 * Lit flames burn: three layers flicker at different speeds, embers drift up
 * and the glow breathes. Unlit flames are a still, grey outline.
 * All motion is CSS and switches off under prefers-reduced-motion.
 */
export function Flame({ size = 40, state = 'active', className }: { size?: number; state?: 'inactive' | 'active' | 'milestone'; className?: string }) {
  const id = useId().replace(/:/g, '');
  const live = state !== 'inactive';
  const embers = live && size >= 30;
  return (
    <span className={cx('relative inline-grid place-items-center', className)} style={{ width: size, height: size }} aria-hidden>
      {live && (
        <span className={cx('flame-glow absolute rounded-full', state === 'milestone' ? 'inset-[-8%]' : 'inset-[6%]')}
          style={{ background: 'radial-gradient(circle at 50% 62%, rgb(var(--accent) / 0.6), rgb(255 140 120 / 0.25) 45%, transparent 68%)', filter: 'blur(5px)' }} />
      )}
      {state === 'milestone' && <span className="flame-ring absolute inset-[4%] rounded-full border-2 border-accent/50" />}
      <svg viewBox="0 0 64 64" width={size} height={size} className="relative overflow-visible">
        <defs>
          <linearGradient id={`o${id}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="rgb(var(--accent))" />
            <stop offset="0.6" stopColor="#FF7A8A" />
            <stop offset="1" stopColor="#FFB199" />
          </linearGradient>
          <linearGradient id={`m${id}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#FF9CC5" />
            <stop offset="1" stopColor="#FFD3C2" />
          </linearGradient>
          <linearGradient id={`c${id}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#FFF1F6" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        {live ? (
          <>
            <path className="fl-outer" d="M32 3c3 9 15 16 15 31 0 11-7 23-15 23S17 45 17 34c0-7 3-12 7-15 0 5 2 9 5 10-1-10 1-18 3-26z" fill={`url(#o${id})`} />
            <path className="fl-mid" d="M32 20c2 6 10 10 10 20 0 8-5 15-10 15s-10-7-10-15c0-4 2-7 4-9 0 3 1 6 3 7 0-7 1-12 3-18z" fill={`url(#m${id})`} />
            <path className="fl-core" d="M32 33c2 4 6 7 6 13 0 5-3 8-6 8s-6-3-6-8c0-3 1-5 3-6 0 2 1 3 2 4 0-4 0-7 1-11z" fill={`url(#c${id})`} />
            {embers && (
              <>
                <circle className="fl-ember" cx="26" cy="20" r="1.6" fill="#FFB3D1" style={{ animationDelay: '0s' }} />
                <circle className="fl-ember" cx="38" cy="16" r="1.2" fill="#FFD0B8" style={{ animationDelay: '0.7s' }} />
                <circle className="fl-ember" cx="31" cy="12" r="1.4" fill="#FF9CC5" style={{ animationDelay: '1.3s' }} />
              </>
            )}
          </>
        ) : (
          <path d="M32 3c3 9 15 16 15 31 0 11-7 23-15 23S17 45 17 34c0-7 3-12 7-15 0 5 2 9 5 10-1-10 1-18 3-26z"
            fill="rgb(var(--mute) / 0.12)" stroke="rgb(var(--mute) / 0.55)" strokeWidth="2" strokeLinejoin="round" />
        )}
      </svg>
    </span>
  );
}

export function FlowerSprig({ className }: { className?: string }) {
  // a delicate line-art spray used in headers (original drawing)
  return (
    <svg viewBox="0 0 160 120" className={cx('decor', className)} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M8 112C40 92 70 70 96 40" />
      <path d="M44 88c-10-2-18-10-20-20 10 2 18 10 20 20zM62 72c2-11 10-19 21-22-2 11-10 19-21 22zM78 56c-9-4-14-13-14-23 9 4 14 13 14 23z" />
      {[[100, 34, 1], [128, 22, 0.8], [118, 54, 0.7]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-9" rx="6" ry="9" transform={`rotate(${a})`} fill="currentColor" fillOpacity="0.12" />)}
          <circle r="3" fill="currentColor" fillOpacity="0.5" stroke="none" />
        </g>
      ))}
    </svg>
  );
}

export function BowIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 40 28" width={size} height={size * 0.7} className={className} aria-hidden>
      <path d="M20 14C14 4 4 2 3 8s4 12 17 6zM20 14c6-10 16-12 17-6s-4 12-17 6z" fill="currentColor" fillOpacity="0.85" />
      <path d="M18 15l-5 12 4-1 3 2 0-12zM22 15l5 12-4-1-3 2 0-12z" fill="currentColor" fillOpacity="0.65" />
      <circle cx="20" cy="14" r="3.2" fill="currentColor" />
    </svg>
  );
}

// ───────────────────────── Avatar + frames ─────────────────────────

const flower = (x: number, y: number, s: number, key: string, fill = 'rgb(var(--soft))', center = 'rgb(var(--accent))') => (
  <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-6" rx="4.4" ry="6.4" transform={`rotate(${a})`} fill={fill} stroke="rgb(var(--accent) / 0.45)" strokeWidth="0.6" />)}
    <circle r="2.6" fill={center} />
  </g>
);
const leaf = (x: number, y: number, rot: number, key: string) => (
  <path key={key} d="M0 0c4-6 12-7 16-4-4 6-12 7-16 4z" transform={`translate(${x} ${y}) rotate(${rot})`} fill="#9DBF9E" fillOpacity="0.85" />
);
const heart = (x: number, y: number, s: number, key: string, fill = 'rgb(var(--accent))') => (
  <path key={key} d="M0 4C-7-1-4-8 0-4 4-8 7-1 0 4z" transform={`translate(${x} ${y}) scale(${s})`} fill={fill} />
);
const rose = (x: number, y: number, s: number, key: string) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    <circle r="9" fill="rgb(var(--accent) / 0.85)" />
    <path d="M-5 1a5 5 0 0 1 9-3M-3 4a6 6 0 0 0 8-4M-1-3a3 3 0 0 1 4 2M-6-3a7 7 0 0 1 8-4" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.2" fill="none" strokeLinecap="round" />
  </g>
);
const butterfly = (x: number, y: number, s: number, rot: number, key: string) => (
  <g key={key} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <ellipse cx="-6" cy="-4" rx="6" ry="7.5" transform="rotate(-25 -6 -4)" fill="rgb(var(--accent) / 0.85)" />
    <ellipse cx="6" cy="-4" rx="6" ry="7.5" transform="rotate(25 6 -4)" fill="rgb(var(--accent) / 0.85)" />
    <ellipse cx="-4.5" cy="5" rx="4" ry="5" transform="rotate(20 -4.5 5)" fill="rgb(var(--soft))" />
    <ellipse cx="4.5" cy="5" rx="4" ry="5" transform="rotate(-20 4.5 5)" fill="rgb(var(--soft))" />
    <rect x="-1" y="-7" width="2" height="15" rx="1" fill="rgb(var(--ink) / 0.7)" />
  </g>
);
const polar = (deg: number, r: number) => [100 + r * Math.cos((deg * Math.PI) / 180), 100 + r * Math.sin((deg * Math.PI) / 180)] as const;

export function FrameArt({ frame }: { frame: FrameId }) {
  const gid = useId().replace(/:/g, '');
  const ring = (w = 2, op = 0.6) => <circle cx="100" cy="100" r="80" fill="none" stroke={`rgb(var(--accent) / ${op})`} strokeWidth={w} />;
  switch (frame) {
    case 'none':
      return null;
    case 'blush':
      return (<>
        <defs><linearGradient id={`b${gid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(var(--soft))" /><stop offset="1" stopColor="rgb(var(--accent))" /></linearGradient></defs>
        <circle cx="100" cy="100" r="79" fill="none" stroke={`url(#b${gid})`} strokeWidth="7" />
        <circle cx="100" cy="100" r="88" fill="none" stroke="rgb(var(--accent) / 0.3)" strokeWidth="1" />
      </>);
    case 'pearls':
      return (<>
        <defs><radialGradient id={`p${gid}`} cx="35%" cy="35%"><stop offset="0" stopColor="#fff" /><stop offset="0.7" stopColor="#F9E7EF" /><stop offset="1" stopColor="#E8C6D5" /></radialGradient></defs>
        {Array.from({ length: 30 }, (_, i) => { const [x, y] = polar(i * 12, 82); return <circle key={i} cx={x} cy={y} r={i % 5 === 0 ? 6.4 : 5.2} fill={`url(#p${gid})`} stroke="rgb(0 0 0 / 0.08)" strokeWidth="0.5" />; })}
      </>);
    case 'hearts':
      return (<>
        {ring(1.5, 0.4)}
        {Array.from({ length: 14 }, (_, i) => { const a = i * (360 / 14) - 90; const [x, y] = polar(a, 86); return heart(x, y, i % 2 ? 1.1 : 1.6, `h${i}`, i % 2 ? 'rgb(var(--soft))' : 'rgb(var(--accent))'); })}
      </>);
    case 'floral':
      return (<>
        {ring(1.5, 0.45)}
        {[[200, 1.35], [222, 1], [182, 0.9], [30, 1.3], [8, 0.95], [50, 0.85]].map(([a, s], i) => { const [x, y] = polar(a, 84); return flower(x, y, s, `f${i}`); })}
        {[[210, 76, 110], [190, 90, 200], [20, 92, -30], [42, 74, 60]].map(([a, r, rot], i) => { const [x, y] = polar(a, r); return leaf(x, y, rot, `l${i}`); })}
      </>);
    case 'roses':
      return (<>
        {ring(1.5, 0.4)}
        {[[135, 1.5], [150, 1.05], [118, 1], [315, 1.2], [300, 0.9]].map(([a, s], i) => { const [x, y] = polar(a, 84); return rose(x, y, s, `r${i}`); })}
        {[[160, 80, 240], [108, 88, 160], [325, 90, 60]].map(([a, r, rot], i) => { const [x, y] = polar(a, r); return leaf(x, y, rot, `rl${i}`); })}
      </>);
    case 'butterflies':
      return (<>
        <circle cx="100" cy="100" r="81" fill="none" stroke="rgb(var(--accent) / 0.35)" strokeWidth="1" strokeDasharray="2 5" strokeLinecap="round" />
        {[[315, 1.3, 20], [140, 1, -25], [20, 0.75, 40]].map(([a, s, rot], i) => { const [x, y] = polar(a, 86); return butterfly(x, y, s, rot, `b${i}`); })}
      </>);
    case 'bow':
      return (<>
        {ring(4, 0.85)}
        <circle cx="100" cy="100" r="87" fill="none" stroke="rgb(var(--soft))" strokeWidth="2" />
        <g transform="translate(100 22) scale(1.5)">
          <path d="M0 0C-8-12-22-12-22-3S-10 6 0 0zM0 0c8-12 22-12 22-3S10 6 0 0z" fill="rgb(var(--accent))" />
          <path d="M-2 1l-8 17 6-2 4 4 1-18zM2 1l8 17-6-2-4 4-1-18z" fill="rgb(var(--accent) / 0.8)" />
          <circle r="4" fill="rgb(var(--soft))" stroke="rgb(var(--accent))" strokeWidth="1.2" />
        </g>
      </>);
  }
}

export const FRAMES: { id: FrameId; name: string }[] = [
  { id: 'floral', name: 'Pink floral' }, { id: 'hearts', name: 'Hearts' }, { id: 'pearls', name: 'Pearls' },
  { id: 'butterflies', name: 'Butterflies' }, { id: 'bow', name: 'Ribbon bow' }, { id: 'blush', name: 'Minimal blush' },
  { id: 'roses', name: 'Roses' }, { id: 'none', name: 'No frame' },
];

export function useImageUrl(id?: string): string | undefined {
  const img = useLiveQuery(async () => (id ? db.images.get(id) : undefined), [id]);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!img) { setUrl(undefined); return; }
    const u = URL.createObjectURL(img.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [img]);
  return url;
}

export function Avatar({ imageId, name, frame, size = 120 }: { imageId?: string; name: string; frame: FrameId; size?: number }) {
  const url = useImageUrl(imageId);
  const initial = (name.trim()[0] ?? '♡').toUpperCase();
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div className="absolute rounded-full overflow-hidden bg-blush grid place-items-center" style={{ inset: frame === 'none' ? 0 : '14%' }}>
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <span className="font-display text-accentink" style={{ fontSize: size * 0.3 }}>{initial}</span>}
      </div>
      <svg viewBox="0 0 200 200" className="absolute inset-0 pointer-events-none overflow-visible" aria-hidden><FrameArt frame={frame} /></svg>
    </div>
  );
}
