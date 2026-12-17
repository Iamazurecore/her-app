import { useSyncExternalStore } from 'react';

// Hash routing: works from any static host and inside an installed PWA.
export type Route =
  | { name: 'home' } | { name: 'habits' } | { name: 'goals' } | { name: 'rewards' }
  | { name: 'progress' } | { name: 'profile' } | { name: 'settings' }
  | { name: 'day'; date?: string } | { name: 'task'; id: string };

export function parse(hash: string): Route {
  const [, a, b] = hash.replace(/^#/, '').split('/');
  switch (a) {
    case 'habits': case 'goals': case 'rewards': case 'progress': case 'profile': case 'settings':
      return { name: a };
    case 'day': return { name: 'day', date: b && /^\d{4}-\d{2}-\d{2}$/.test(b) ? b : undefined };
    case 'task': return b ? { name: 'task', id: decodeURIComponent(b) } : { name: 'habits' };
    default: return { name: 'home' };
  }
}

// The hosted single-file preview can't use #/path URLs, so it routes in memory.
const MEMORY = typeof __SINGLE__ !== 'undefined';
let memHash = '#/';
const memStack: string[] = [];
const memSubs = new Set<() => void>();

const sub = (cb: () => void) => {
  if (MEMORY) { memSubs.add(cb); return () => { memSubs.delete(cb); }; }
  window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb);
};
export const useHash = () => useSyncExternalStore(sub, () => (MEMORY ? memHash : window.location.hash));
export const useRoute = () => parse(useHash());

export function go(path: string) {
  const h = path.startsWith('#') ? path : `#${path}`;
  if (MEMORY) { if (memHash !== h) { memStack.push(memHash); memHash = h; memSubs.forEach((f) => f()); } return; }
  if (window.location.hash !== h) window.location.hash = h;
}
export function back(fallback = '/') {
  if (MEMORY) { memHash = memStack.pop() ?? `#${fallback}`; memSubs.forEach((f) => f()); return; }
  if (window.history.length > 1) window.history.back();
  else go(fallback);
}

/** Click handler for in-app links so they work in both routing modes. */
export const link = (to: string) => (e: { preventDefault: () => void }) => { e.preventDefault(); go(to); };
