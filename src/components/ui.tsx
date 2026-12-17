import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import {
  createContext, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ───────────────────────── Buttons ─────────────────────────

type BtnVariant = 'primary' | 'soft' | 'ghost' | 'danger' | 'outline';
export function Button({
  variant = 'primary', size = 'md', className, children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      {...rest}
      className={cx(
        'tap inline-flex items-center justify-center gap-2 rounded-full font-semibold select-none disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
        size === 'sm' && 'h-9 px-3.5 text-[13px]',
        size === 'md' && 'h-11 px-5 text-[14.5px]',
        size === 'lg' && 'h-[52px] px-6 text-[15.5px]',
        variant === 'primary' && 'bg-accent text-onaccent btn-3d',
        variant === 'soft' && 'bg-blush text-accentink btn-3d-soft',
        variant === 'ghost' && 'text-ink/80 hover:bg-bg2',
        variant === 'outline' && 'border border-line text-ink bg-surface btn-3d-line',
        variant === 'danger' && 'bg-red-500/10 text-red-600 dark:text-red-400 shadow-[0_3px_0_rgb(239_68_68/0.22)] active:translate-y-0.5',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...rest}
      className={cx('tap grid place-items-center h-10 w-10 rounded-full text-ink/80 hover:bg-bg2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50', className)}
    >
      {children}
    </button>
  );
}

// ───────────────────────── Layout bits ─────────────────────────

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cx('card', className)}>{children}</div>;
}

export function SectionTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex items-end justify-between mb-3 mt-7', className)}>
      <h2 className="text-[19px] font-medium">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ title, kicker, right }: { title: ReactNode; kicker?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 pt-safe mb-2">
      <div>
        {kicker && <p className="text-[12px] uppercase tracking-[0.18em] text-mute mb-1">{kicker}</p>}
        <h1 className="text-[30px] leading-[1.1] font-medium">{title}</h1>
      </div>
      {right && <div className="flex items-center gap-1 pt-1">{right}</div>}
    </header>
  );
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium bg-blush text-accentink', className)}>{children}</span>;
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <Card className="p-7 text-center flex flex-col items-center">
      <div className="h-14 w-14 rounded-full bg-blush grid place-items-center text-accent mb-3">{icon}</div>
      <h3 className="text-[18px] font-medium">{title}</h3>
      {text && <p className="text-mute text-[14px] mt-1 max-w-[30ch]">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

// ───────────────────────── Progress ─────────────────────────

export function ProgressRing({ value, size = 112, stroke = 10, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(v * 100)}% complete`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--accent) / 0.14)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--accent))" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: 'spring', stiffness: 60, damping: 18 }}
          style={{ filter: v > 0 ? 'drop-shadow(0 0 6px rgb(var(--accent) / 0.45))' : undefined }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, className, thin }: { value: number; className?: string; thin?: boolean }) {
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className={cx('w-full rounded-full bg-accent/12 overflow-hidden', thin ? 'h-1.5' : 'h-2.5', className)} role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${v * 100}%` }} transition={{ type: 'spring', stiffness: 70, damping: 18 }} />
    </div>
  );
}

// ───────────────────────── Form controls ─────────────────────────

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="mb-4">
      <label htmlFor={id} className="block text-[13px] font-medium text-ink/80 mb-1.5">{label}</label>
      {children(id)}
      {error ? <p className="text-[12.5px] text-red-500 mt-1">{error}</p> : hint ? <p className="text-[12.5px] text-mute mt-1">{hint}</p> : null}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string;
}) {
  return (
    <div role="radiogroup" className={cx('flex p-1 rounded-full bg-bg2 border border-line/70 gap-1', className)}>
      {options.map((o) => (
        <button
          type="button" key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx('tap flex-1 h-9 rounded-full text-[13px] font-medium px-2 whitespace-nowrap', value === o.value ? 'bg-surface text-accentink shadow-sm' : 'text-mute')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ value, onChange, options, multi }: {
  value: T | T[]; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; multi?: boolean;
}) {
  const on = (v: T) => (multi ? (value as T[]).includes(v) : value === v);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          type="button" key={o.value} aria-pressed={on(o.value)} onClick={() => onChange(o.value)}
          className={cx('tap h-9 px-3.5 rounded-full text-[13px] font-medium border', on(o.value) ? 'bg-accent text-onaccent border-accent' : 'bg-surface border-line text-ink/80')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="tap w-full flex items-center justify-between gap-4 py-3 text-left">
      <span>
        <span className="block text-[14.5px] font-medium">{label}</span>
        {description && <span className="block text-[12.5px] text-mute">{description}</span>}
      </span>
      <span className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-line')}>
        <motion.span layout className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-white shadow', checked ? 'right-0.5' : 'left-0.5')} />
      </span>
    </button>
  );
}

// ───────────────────────── Sheet (bottom on mobile, centered on desktop) ─────────────────────────

export function Sheet({ open, onClose, title, children, footer }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    setTimeout(() => ref.current?.focus(), 50);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [open, onClose]);

  // Portal to <body> so a sheet opened inside an animated page never sits under the nav bar.
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}
            initial={{ y: '100%', opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className="relative w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-surface rounded-t-[28px] sm:rounded-[28px] shadow-2xl outline-none"
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <div className="flex items-center justify-between px-5 pt-3 pb-2">
              <h2 className="text-[21px] font-medium">{title}</h2>
              <IconButton label="Close" onClick={onClose}><X size={20} /></IconButton>
            </div>
            <div className="overflow-y-auto overscroll-contain px-5 pb-4 flex-1">{children}</div>
            {footer && <div className="px-5 pt-3 border-t border-line/60" style={{ paddingBottom: 'calc(var(--safe-bottom) + 14px)' }}>{footer}</div>}
            {!footer && <div style={{ height: 'calc(var(--safe-bottom) + 8px)' }} />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// ───────────────────────── Confirm dialog (promise based) ─────────────────────────

interface ConfirmOpts { title: string; text?: string; confirm?: string; danger?: boolean; requireText?: string }
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState('');
  const ask = (o: ConfirmOpts) => new Promise<boolean>((resolve) => { setTyped(''); setState({ ...o, resolve }); });
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  const blocked = !!state?.requireText && typed.trim().toUpperCase() !== state.requireText;
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <AnimatePresence>
        {state && (
          <div className="fixed inset-0 z-[60] grid place-items-center p-6" role="alertdialog" aria-modal="true" aria-label={state.title}>
            <motion.div className="absolute inset-0 bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => close(false)} />
            <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="relative w-full max-w-sm bg-surface rounded-[26px] p-6 shadow-2xl">
              <h3 className="text-[20px] font-medium">{state.title}</h3>
              {state.text && <p className="text-mute text-[14px] mt-2">{state.text}</p>}
              {state.requireText && (
                <input className="field mt-4" autoFocus placeholder={`Type ${state.requireText} to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} />
              )}
              <div className="flex gap-2 mt-5">
                <Button variant="outline" className="flex-1" onClick={() => close(false)}>Cancel</Button>
                <Button variant={state.danger ? 'danger' : 'primary'} className={cx('flex-1', state.danger && '!bg-red-500 !text-white btn-3d-red')} disabled={blocked} onClick={() => close(true)}>
                  {state.confirm ?? 'Confirm'}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </ConfirmCtx.Provider>
  );
}
