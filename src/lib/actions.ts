import { celebrations, quiet, toast, toastError } from './bus';
import { DEFAULT_PROFILE, db, uid } from './db';
import { today } from './dates';
import { MILESTONES, challengeProgress, challengesFedBy, dayResult, indexCheckins, streakFor } from './engine';
import type { CheckInStatus, Profile, ProgressEntry, Reward, Task } from './types';

async function guard<T>(fn: () => Promise<T>, msg?: string): Promise<T | undefined> {
  try { return await fn(); } catch (e) { toastError(e, msg); return undefined; }
}

// ───────────────────────── Tasks ─────────────────────────

export async function saveTask(t: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'order' | 'pauses' | 'status'> & Partial<Task>) {
  return guard(async () => {
    const now = Date.now();
    if (t.id) {
      await db.tasks.update(t.id, { ...t, updatedAt: now });
      toast('Saved');
      return t.id;
    }
    const order = (await db.tasks.count()) + 1;
    const id = uid();
    await db.tasks.add({ status: 'active', pauses: [], ...t, id, createdAt: now, updatedAt: now, order } as Task);
    toast(t.type === 'challenge' ? 'Challenge started — you’ve got this' : t.type === 'habit' ? 'New habit added' : 'Task added');
    return id;
  }, 'Could not save');
}

export async function deleteTask(id: string) {
  return guard(async () => {
    await db.transaction('rw', [db.tasks, db.checkins, db.entries, db.milestones, db.rewards], async () => {
      await db.tasks.delete(id);
      await db.checkins.where('taskId').equals(id).delete();
      await db.entries.where('taskId').equals(id).delete();
      await db.milestones.where('taskId').equals(id).delete();
      const linked = await db.rewards.filter((r) => r.linkedIds.includes(id)).toArray();
      for (const r of linked) await db.rewards.update(r.id, { linkedIds: r.linkedIds.filter((x) => x !== id) });
      const feeding = await db.tasks.filter((t) => (t.linkedHabitIds ?? []).includes(id)).toArray();
      for (const t of feeding) await db.tasks.update(t.id, { linkedHabitIds: (t.linkedHabitIds ?? []).filter((x) => x !== id) });
    });
    toast('Deleted');
  });
}

export async function pauseTask(id: string) {
  return guard(async () => {
    const t = await db.tasks.get(id);
    if (!t || t.status === 'paused') return;
    await db.tasks.update(id, { status: 'paused', pauses: [...t.pauses, { from: today() }], updatedAt: Date.now() });
    toast('Paused — your streak is safe while it rests');
  });
}

export async function resumeTask(id: string) {
  return guard(async () => {
    const t = await db.tasks.get(id);
    if (!t || t.status !== 'paused') return;
    const d = today();
    const pauses = t.pauses.map((p) => (p.to ? p : { ...p, to: d }))
      // a pause that started and ended today is a no-op
      .filter((p) => p.from !== p.to);
    await db.tasks.update(id, { status: 'active', pauses, updatedAt: Date.now() });
    toast('Welcome back');
  });
}

export async function archiveTask(id: string, archived: boolean) {
  return guard(async () => {
    const t = await db.tasks.get(id);
    if (!t) return;
    if (archived) {
      // close any open pause so history stays consistent
      const pauses = t.pauses.map((p) => (p.to ? p : { ...p, to: today() }));
      await db.tasks.update(id, { status: 'archived', archivedAt: today(), pauses, updatedAt: Date.now() });
      toast('Archived — history kept');
    } else {
      await db.tasks.update(id, { status: 'active', archivedAt: undefined, updatedAt: Date.now() });
      toast('Restored');
    }
  });
}

// ───────────────────────── Check-ins ─────────────────────────

/** Set (or clear with `null`) a check-in. Future dates are refused. */
export async function setCheckin(taskId: string, date: string, status: CheckInStatus | null, notes?: string) {
  const todayD = today();
  if (date > todayD) { toast('You can’t check in for a future day', { tone: 'error' }); return; }
  return guard(async () => {
    const id = `${taskId}|${date}`;
    const task = await db.tasks.get(taskId);
    if (!task) return;
    const before = task.trackStreak && task.type !== 'task' ? streakFor(task, indexCheckins(await db.checkins.where('taskId').equals(taskId).toArray()), todayD).current : 0;
    const prevAch = task.type === 'challenge' ? challengeProgress(task, indexCheckins(await db.checkins.where('taskId').equals(taskId).toArray()), [], todayD).state : undefined;
    // challenges that count this habit's check-ins, and whether each was already achieved
    const fed = task.type === 'habit' ? challengesFedBy(taskId, await db.tasks.toArray()) : [];
    const fedBefore = new Map<string, string>();
    if (fed.length) {
      const all = indexCheckins(await db.checkins.toArray());
      for (const c of fed) fedBefore.set(c.id, challengeProgress(c, all, [], todayD).state);
    }

    if (status === null) await db.checkins.delete(id);
    else {
      const prev = await db.checkins.get(id);
      await db.checkins.put({
        id, taskId, date, status,
        completedAt: status === 'completed' ? Date.now() : undefined,
        notes: notes ?? prev?.notes,
      });
    }
    if (status === 'completed' && !quiet.on && fed.length) {
      const all = indexCheckins(await db.checkins.toArray());
      for (const c of fed) {
        if (fedBefore.get(c.id) !== 'achieved' && challengeProgress(c, all, [], todayD).state === 'achieved') {
          celebrations.emit({ kind: 'goal', title: 'Challenge complete', subtitle: `“${task.title}” just got you over the line: ${c.title}` });
        }
      }
    }
    if (status === 'completed') await afterCompletion(task, before, prevAch, date);
  });
}

async function afterCompletion(task: Task, before: number, prevAch: string | undefined, date: string) {
  if (quiet.on) return;
  const todayD = today();
  const mine = indexCheckins(await db.checkins.where('taskId').equals(task.id).toArray());

  if (task.trackStreak && task.type !== 'task') {
    const after = streakFor(task, mine, todayD).current;
    const hit = MILESTONES.filter((m) => m > before && m <= after).pop();
    if (hit) {
      const mid = `${task.id}|${hit}`;
      if (!(await db.milestones.get(mid))) {
        await db.milestones.put({ id: mid, taskId: task.id, days: hit, at: Date.now() });
        celebrations.emit({ kind: 'milestone', days: hit, title: `${hit}-day streak`, subtitle: `${task.title} — ${hit} in a row. Look at you glow.` });
        return;
      }
    }
  }
  if (task.type === 'challenge' && prevAch !== 'achieved') {
    const p = challengeProgress(task, mine, await db.entries.where('taskId').equals(task.id).toArray(), todayD);
    if (p.state === 'achieved') {
      celebrations.emit({ kind: 'goal', title: 'Challenge complete', subtitle: `You did it: ${task.title}` });
      return;
    }
  }
  if (date === todayD) {
    const all = await db.tasks.toArray();
    const r = dayResult(todayD, all.filter((t) => t.status !== 'archived'), indexCheckins(await db.checkins.where('date').equals(todayD).toArray()), todayD);
    const key = 'her.allDone';
    if (r.due > 0 && r.done === r.due && localStorage.getItem(key) !== todayD) {
      try { localStorage.setItem(key, todayD); } catch { /* ignore */ }
      celebrations.emit({ kind: 'allDone', title: 'Every single one', subtitle: 'All of today’s habits are done. Rest well, you earned it.' });
    }
  }
}

export async function saveNote(taskId: string, date: string, notes: string) {
  return guard(async () => {
    const id = `${taskId}|${date}`;
    const c = await db.checkins.get(id);
    if (c) await db.checkins.update(id, { notes });
  });
}

// ───────────────────────── Challenge entries ─────────────────────────

export async function addEntry(e: Omit<ProgressEntry, 'id' | 'createdAt'>) {
  if (e.date > today()) { toast('That date is in the future', { tone: 'error' }); return; }
  return guard(async () => {
    const task = await db.tasks.get(e.taskId);
    if (!task) return;
    const prev = challengeProgress(task, indexCheckins([]), await db.entries.where('taskId').equals(task.id).toArray(), today()).state;
    await db.entries.add({ ...e, id: uid(), createdAt: Date.now() });
    const next = challengeProgress(task, indexCheckins([]), await db.entries.where('taskId').equals(task.id).toArray(), today()).state;
    if (prev !== 'achieved' && next === 'achieved' && !quiet.on) celebrations.emit({ kind: 'goal', title: 'Goal reached', subtitle: `You did it: ${task.title}` });
    else toast('Progress logged');
  });
}

export async function deleteEntry(id: string) {
  return guard(async () => { await db.entries.delete(id); toast('Entry removed'); });
}

// ───────────────────────── Rewards ─────────────────────────

export async function saveReward(r: Omit<Reward, 'id' | 'createdAt'> & Partial<Reward>) {
  return guard(async () => {
    if (r.id) { await db.rewards.update(r.id, r); toast('Reward updated'); return r.id; }
    const id = uid();
    await db.rewards.add({ ...r, id, createdAt: Date.now() } as Reward);
    toast('Reward set — something lovely to look forward to');
    return id;
  });
}

export async function deleteReward(id: string) {
  return guard(async () => {
    const r = await db.rewards.get(id);
    await db.rewards.delete(id);
    if (r?.imageId) await db.images.delete(r.imageId);
    toast('Reward deleted');
  });
}

export async function claimReward(id: string, claimed: boolean) {
  return guard(async () => {
    await db.rewards.update(id, { claimedAt: claimed ? Date.now() : undefined });
    toast(claimed ? 'Claimed — enjoy every moment' : 'Marked as not claimed');
  });
}

// ───────────────────────── Profile & images ─────────────────────────

export async function updateProfile(patch: Partial<Profile>) {
  return guard(async () => {
    const cur = await db.profile.get('me');
    if (cur) await db.profile.update('me', patch);
    else await db.profile.put({ ...DEFAULT_PROFILE, ...patch });
  });
}

/** Downscale a photo and store it as a Blob in IndexedDB (never base64 in localStorage). */
export async function storeImage(file: Blob, maxSide = 1600): Promise<string | undefined> {
  return guard(async () => {
    if (!file.type.startsWith('image/')) throw new Error('not-image');
    let blob: Blob = file;
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale);
      c.height = Math.round(bmp.height * scale);
      c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
      const out = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.86));
      if (out && out.size < file.size) blob = out;
    } catch { /* keep the original if the browser can't decode it here */ }
    const id = uid();
    await db.images.put({ id, blob, createdAt: Date.now() });
    return id;
  }, 'Could not save that photo');
}

export async function deleteImage(id?: string) {
  if (id) await guard(() => db.images.delete(id));
}
