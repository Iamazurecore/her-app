// Tiny event bus for toasts and celebrations, so data actions can trigger UI.
export type CelebrationKind = 'milestone' | 'reward' | 'allDone' | 'goal';
export interface Celebration { kind: CelebrationKind; title: string; subtitle?: string; days?: number }
export interface Toast { id: number; text: string; tone?: 'ok' | 'error'; action?: { label: string; run: () => void } }

type Fn<T> = (v: T) => void;
function channel<T>() {
  const subs = new Set<Fn<T>>();
  return {
    emit: (v: T) => subs.forEach((s) => s(v)),
    on: (s: Fn<T>) => { subs.add(s); return () => { subs.delete(s); }; },
  };
}

export const celebrations = channel<Celebration>();
export const toasts = channel<Toast>();

let n = 0;
export const toast = (text: string, opts: Omit<Toast, 'id' | 'text'> = {}) => toasts.emit({ id: ++n, text, ...opts });
export const toastError = (e: unknown, fallback = 'Something went wrong') => {
  const msg = (e as Error)?.name === 'QuotaExceededError' ? 'Storage is full — export a backup and remove large photos.' : fallback;
  console.error(e);
  toast(msg, { tone: 'error' });
};

/** Set while importing a backup so old milestones don't all celebrate at once. */
export const quiet = { on: false };
