import { AnimatePresence, motion } from 'framer-motion';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, cx } from './ui';

/**
 * WhatsApp-style photo positioning.
 * Drag to move, pinch (or slider / mouse wheel) to zoom. The photo always
 * covers the frame, so there are never empty edges. Output is a JPEG of
 * exactly what's inside the frame.
 */
export interface CropRequest {
  file: Blob;
  /** width / height of the frame. 1 for avatars. */
  aspect: number;
  round?: boolean;
  /** Output width in pixels. */
  outWidth: number;
  title?: string;
}

const MAX_ZOOM = 5;

export function Cropper({ req, onCancel, onDone }: { req: CropRequest | null; onCancel: () => void; onDone: (b: Blob) => void }) {
  const [src, setSrc] = useState<string>();
  const [nat, setNat] = useState<{ w: number; h: number }>();
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [frame, setFrame] = useState({ w: 300, h: 300 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; zoom: number } | null>(null);

  // Load the picked file
  useEffect(() => {
    if (!req) return;
    const u = URL.createObjectURL(req.file);
    setSrc(u); setNat(undefined); setZoom(1); setPos({ x: 0, y: 0 }); setError(false); setBusy(false);
    return () => URL.revokeObjectURL(u);
  }, [req]);

  // Size the frame to the screen
  useLayoutEffect(() => {
    if (!req) return;
    const fit = () => {
      const el = stage.current;
      const W = (el?.clientWidth ?? window.innerWidth) - 32;
      const H = (el?.clientHeight ?? window.innerHeight * 0.6) - 32;
      let w = Math.min(W, 520), h = w / req.aspect;
      if (h > H) { h = H; w = h * req.aspect; }
      setFrame({ w: Math.round(w), h: Math.round(h) });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [req, src]);

  const base = nat ? Math.max(frame.w / nat.w, frame.h / nat.h) : 1; // "cover" scale
  const scale = base * zoom;

  /** Keep the photo covering the frame. */
  const clamp = useCallback((p: { x: number; y: number }, z = zoom) => {
    if (!nat) return p;
    const s = base * z;
    const mx = Math.max(0, (nat.w * s - frame.w) / 2);
    const my = Math.max(0, (nat.h * s - frame.h) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  }, [nat, base, frame, zoom]);

  const setZoomClamped = (z: number) => {
    const nz = Math.min(MAX_ZOOM, Math.max(1, z));
    setZoom(nz);
    setPos((p) => clamp(p, nz));
  };

  // Pointer gestures: one finger pans, two fingers pinch-zoom.
  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      setZoomClamped(gesture.current.zoom * (d / gesture.current.dist));
    } else if (pointers.current.size === 1) {
      setPos((p) => clamp({ x: p.x + (cur.x - prev.x), y: p.y + (cur.y - prev.y) }));
    }
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
  };
  const onWheel = (e: React.WheelEvent) => setZoomClamped(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));

  const done = async () => {
    if (!req || !nat || !img.current || busy) return;
    setBusy(true);
    // Source rectangle of the original photo that's visible in the frame
    const sw = frame.w / scale, sh = frame.h / scale;
    const sx = nat.w / 2 - (frame.w / 2 + pos.x) / scale;
    const sy = nat.h / 2 - (frame.h / 2 + pos.y) / scale;
    const outW = Math.min(req.outWidth, Math.round(sw)) || req.outWidth;
    const outH = Math.round(outW / req.aspect);
    const c = document.createElement('canvas');
    c.width = outW; c.height = outH;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.current, sx, sy, sw, sh, 0, 0, outW, outH);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9));
    setBusy(false);
    if (blob) onDone(blob); else setError(true);
  };

  return createPortal(
    <AnimatePresence>
      {req && (
        <motion.div className="fixed inset-0 z-[90] bg-black flex flex-col text-white select-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          role="dialog" aria-modal="true" aria-label={req.title ?? 'Position your photo'}>
          <div className="flex items-center justify-between px-4" style={{ paddingTop: 'calc(var(--safe-top) + 12px)' }}>
            <button className="tap h-10 px-2 text-[15px] text-white/85" onClick={onCancel}>Cancel</button>
            <p className="text-[15px] font-semibold">{req.title ?? 'Move and scale'}</p>
            <span className="w-14" />
          </div>

          <div ref={stage} className="relative flex-1 overflow-hidden touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}>
            {src && (
              <img
                ref={img} src={src} alt="" draggable={false}
                onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                onError={() => setError(true)}
                className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
                style={nat ? { width: nat.w * scale, height: nat.h * scale, transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))` } : { opacity: 0 }}
              />
            )}
            {/* Dim everything outside the frame, WhatsApp style */}
            <div className={cx('absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none', req.round ? 'rounded-full' : 'rounded-2xl')}
              style={{ width: frame.w, height: frame.h, boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.62)', outline: '2px solid rgb(255 255 255 / 0.9)' }}>
              {/* rule-of-thirds guides */}
              <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(to right, transparent 33.1%, white 33.3%, transparent 33.5%, transparent 66.4%, white 66.6%, transparent 66.8%), linear-gradient(to bottom, transparent 33.1%, white 33.3%, transparent 33.5%, transparent 66.4%, white 66.6%, transparent 66.8%)', borderRadius: 'inherit' }} />
            </div>
            {error && <p className="absolute inset-x-0 top-1/2 text-center text-[14px] px-8">This photo couldn’t be opened. Try a different one.</p>}
          </div>

          <div className="px-6 pt-4" style={{ paddingBottom: 'calc(var(--safe-bottom) + 18px)' }}>
            <p className="text-center text-[13px] text-white/70 mb-3">Drag to position · pinch or slide to zoom</p>
            <div className="flex items-center gap-3 mb-5">
              <button aria-label="Zoom out" className="tap p-2 text-white/80" onClick={() => setZoomClamped(zoom / 1.2)}><ZoomOut size={20} /></button>
              <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom} aria-label="Zoom"
                onChange={(e) => setZoomClamped(Number(e.target.value))} className="flex-1 accent-[rgb(var(--accent))]" />
              <button aria-label="Zoom in" className="tap p-2 text-white/80" onClick={() => setZoomClamped(zoom * 1.2)}><ZoomIn size={20} /></button>
            </div>
            <Button size="lg" className="w-full" onClick={done} disabled={!nat || busy || error}>{busy ? 'Saving…' : 'Use photo'}</Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
