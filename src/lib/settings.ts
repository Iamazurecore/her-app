import { useSyncExternalStore } from 'react';
import type { AppSettings } from './types';

const KEY = 'her.settings.v1';

export const ACCENTS = [
  { name: 'Hot pink', hex: '#FF69B4' },
  { name: 'Rose', hex: '#E8578A' },
  { name: 'Berry', hex: '#C2185B' },
  { name: 'Blush', hex: '#F497BD' },
  { name: 'Coral', hex: '#FF7A8A' },
  { name: 'Mauve', hex: '#B4789F' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  accent: '#FF69B4',
  aesthetic: 'elegant',
  cardStyle: 'soft',
  radius: 'rounded',
  font: 'fraunces',
  decorations: true,
  layout: { showStreak: true, showGoals: true, showRewards: true, showMessage: true, compact: false },
  messages: { enabled: true, tone: 'mixed' },
};

function read(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS, ...p,
      layout: { ...DEFAULT_SETTINGS.layout, ...p.layout },
      messages: { ...DEFAULT_SETTINGS.messages, ...p.messages },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current = read();
const listeners = new Set<() => void>();

export function getSettings() {
  return current;
}

export function setSettings(patch: Partial<AppSettings> | ((s: AppSettings) => Partial<AppSettings>)) {
  const p = typeof patch === 'function' ? patch(current) : patch;
  current = { ...current, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable — keep in memory for this session */
  }
  applyTheme(current);
  listeners.forEach((l) => l());
}

export function replaceSettings(s: AppSettings) {
  current = DEFAULT_SETTINGS;
  setSettings(s);
}

export function useSettings(): AppSettings {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => current,
  );
}

// ───────────────────────── Theme ─────────────────────────

const hexToRgb = (hex: string) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};
const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const trip = (c: readonly number[]) => c.join(' ');
const lum = (c: readonly number[]) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: readonly number[], b: readonly number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

export function isDark(s: AppSettings) {
  return s.theme === 'dark' || (s.theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
}

const FONTS: Record<AppSettings['font'], string> = {
  fraunces: "'Fraunces', Georgia, serif",
  playfair: "'Playfair Display', Georgia, serif",
  cormorant: "'Cormorant Garamond', Georgia, serif",
  nunito: "'Nunito', system-ui, sans-serif",
};
const RADII = { subtle: '14px', rounded: '22px', pillowy: '30px' };

export function applyTheme(s: AppSettings) {
  const root = document.documentElement;
  const dark = isDark(s);
  root.classList.toggle('dark', dark);
  const acc = hexToRgb(s.accent);
  const white = [255, 255, 255], black = [10, 10, 10], plum = [42, 15, 28];
  const vars: Record<string, string> = dark
    ? {
        '--bg': '10 10 10', '--bg2': '18 18 18', '--surface': '23 23 23', '--line': '42 40 44',
        '--ink': '255 255 255', '--mute': '161 161 170',
        '--soft': trip(mix(acc, white, 0.55)), '--blush': trip(mix(acc, black, 0.78)),
        '--accentink': trip(mix(acc, white, 0.2)),
      }
    : {
        '--bg': '255 249 252', '--bg2': '255 240 246', '--surface': '255 255 255', '--line': trip(mix(acc, white, 0.82)),
        '--ink': '36 33 36', '--mute': '129 119 129',
        '--soft': trip(mix(acc, white, 0.75)), '--blush': trip(mix(acc, white, 0.9)),
        // darker accent for small text so it stays readable on white
        '--accentink': trip(contrast(acc, white) >= 4.5 ? acc : mix(acc, black, 0.32)),
      };
  vars['--accent'] = trip(acc);
  // the 'side' of raised buttons: a deeper shade of the accent
  // Raised buttons: every face gets a "side" that is always a DEEPER shade of
  // that same face (never lighter), plus a neutral drop shadow in dark mode so
  // nothing looks lit from below.
  const blushFace = dark ? mix(acc, black, 0.78) : mix(acc, white, 0.9);
  vars['--accentdeep'] = trip(mix(acc, black, dark ? 0.5 : 0.28));
  vars['--side-soft'] = trip(dark ? mix(blushFace, black, 0.55) : mix(acc, white, 0.7));
  vars['--side-line'] = dark ? '4 4 4' : trip(mix(acc, white, 0.8));
  vars['--side-danger'] = dark ? '58 12 18' : '246 198 200';
  vars['--side-red'] = dark ? '110 18 30' : '165 29 45';
  vars['--drop'] = dark ? '0 0 0' : trip(acc);
  vars['--drop-a'] = dark ? '0.65' : '0.45';
  vars['--gloss'] = dark ? '0.10' : '0.22';
  vars['--onaccent'] = trip(contrast(acc, white) >= 3 ? white : plum);
  vars['--font-display'] = FONTS[s.font];
  vars['--font-body'] = s.font === 'nunito' ? FONTS.nunito : "'DM Sans', system-ui, sans-serif";
  vars['--radius'] = RADII[s.radius];
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.dataset.card = s.cardStyle;
  root.dataset.aesthetic = s.aesthetic;
  root.dataset.decor = s.decorations ? 'on' : 'off';
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', dark ? '#0A0A0A' : '#FFF9FC');
}

if (typeof window !== 'undefined') {
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (current.theme === 'system') { applyTheme(current); listeners.forEach((l) => l()); }
  });
}
