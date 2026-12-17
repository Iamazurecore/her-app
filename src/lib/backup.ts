import { quiet } from './bus';
import { db } from './db';
import { DEFAULT_SETTINGS, getSettings, replaceSettings } from './settings';
import type { AppSettings } from './types';

const APP = 'her';
const VERSION = 1;

const blobToB64 = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result));
  r.onerror = () => rej(r.error);
  r.readAsDataURL(b);
});
const b64ToBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

export async function buildBackup() {
  const [tasks, checkins, entries, rewards, profile, milestones, images] = await Promise.all([
    db.tasks.toArray(), db.checkins.toArray(), db.entries.toArray(), db.rewards.toArray(),
    db.profile.toArray(), db.milestones.toArray(), db.images.toArray(),
  ]);
  return {
    app: APP, version: VERSION, exportedAt: new Date().toISOString(),
    settings: getSettings(), tasks, checkins, entries, rewards, profile, milestones,
    images: await Promise.all(images.map(async (i) => ({ id: i.id, createdAt: i.createdAt, data: await blobToB64(i.blob) }))),
  };
}

export async function exportBackup(): Promise<'shared' | 'downloaded'> {
  const data = await buildBackup();
  const name = `her-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  // Installed iPhone web apps handle the share sheet ("Save to Files") better than downloads.
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone;
  if (standalone && nav.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'HER backup' }); return 'shared'; } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

export interface BackupSummary { tasks: number; checkins: number; rewards: number; exportedAt?: string }

/** Validate a parsed backup. Throws a friendly message if it isn't one of ours. */
export function validateBackup(x: unknown): BackupSummary {
  const d = x as Record<string, unknown>;
  if (!d || d.app !== APP) throw new Error('This file isn’t a HER backup.');
  if (typeof d.version !== 'number' || d.version > VERSION) throw new Error('This backup is from a newer version of the app.');
  for (const k of ['tasks', 'checkins', 'entries', 'rewards', 'profile', 'milestones', 'images']) {
    if (!Array.isArray(d[k])) throw new Error(`Backup is missing “${k}”.`);
  }
  const tasks = d.tasks as { id?: unknown; title?: unknown; type?: unknown }[];
  if (tasks.some((t) => typeof t.id !== 'string' || typeof t.title !== 'string' || !['task', 'habit', 'challenge'].includes(String(t.type)))) {
    throw new Error('Backup contains damaged tasks.');
  }
  const checkins = d.checkins as { taskId?: unknown; date?: unknown; status?: unknown }[];
  if (checkins.some((c) => typeof c.taskId !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(String(c.date)) || !['completed', 'missed', 'skipped'].includes(String(c.status)))) {
    throw new Error('Backup contains damaged check-ins.');
  }
  return { tasks: tasks.length, checkins: checkins.length, rewards: (d.rewards as unknown[]).length, exportedAt: d.exportedAt as string };
}

export async function restoreBackup(x: unknown) {
  validateBackup(x);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = x as any;
  const images = await Promise.all((d.images as { id: string; createdAt: number; data: string }[]).map(async (i) => ({ id: i.id, createdAt: i.createdAt, blob: await b64ToBlob(i.data) })));
  quiet.on = true;
  try {
    await db.transaction('rw', [db.tasks, db.checkins, db.entries, db.rewards, db.profile, db.milestones, db.images], async () => {
      await Promise.all([db.tasks.clear(), db.checkins.clear(), db.entries.clear(), db.rewards.clear(), db.profile.clear(), db.milestones.clear(), db.images.clear()]);
      await db.tasks.bulkAdd(d.tasks);
      await db.checkins.bulkAdd(d.checkins.map((c: { taskId: string; date: string }) => ({ ...c, id: `${c.taskId}|${c.date}` })));
      await db.entries.bulkAdd(d.entries);
      await db.rewards.bulkAdd(d.rewards);
      await db.profile.bulkAdd(d.profile);
      await db.milestones.bulkAdd(d.milestones);
      await db.images.bulkAdd(images);
    });
    if (d.settings) replaceSettings({ ...DEFAULT_SETTINGS, ...(d.settings as AppSettings) });
  } finally {
    setTimeout(() => { quiet.on = false; }, 1500);
  }
}

export async function resetAll() {
  quiet.on = true;
  await db.transaction('rw', [db.tasks, db.checkins, db.entries, db.rewards, db.profile, db.milestones, db.images], async () => {
    await Promise.all([db.tasks.clear(), db.checkins.clear(), db.entries.clear(), db.rewards.clear(), db.profile.clear(), db.milestones.clear(), db.images.clear()]);
  });
  try { localStorage.removeItem('her.allDone'); } catch { /* ignore */ }
  replaceSettings(DEFAULT_SETTINGS);
  setTimeout(() => { quiet.on = false; }, 1500);
}
