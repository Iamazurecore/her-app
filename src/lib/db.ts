import Dexie, { type Table } from 'dexie';
import type { CheckIn, Milestone, Profile, ProgressEntry, Reward, StoredImage, Task } from './types';

export class HerDB extends Dexie {
  tasks!: Table<Task, string>;
  checkins!: Table<CheckIn, string>;
  entries!: Table<ProgressEntry, string>;
  rewards!: Table<Reward, string>;
  profile!: Table<Profile, string>;
  images!: Table<StoredImage, string>;
  milestones!: Table<Milestone, string>;

  constructor() {
    super('her-app');
    this.version(1).stores({
      tasks: 'id, type, status, order',
      checkins: 'id, taskId, date, [taskId+date]',
      entries: 'id, taskId, date',
      rewards: 'id, link',
      profile: 'id',
      images: 'id',
      milestones: 'id, taskId',
    });
  }
}

export const db = new HerDB();

export const DEFAULT_PROFILE: Profile = {
  id: 'me',
  displayName: '',
  bio: '',
  backgroundPreset: 'blush',
  frame: 'floral',
  framesEnabled: true,
  onboarded: false,
};

export const uid = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Ask the browser not to evict our data under storage pressure (best effort). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch {
    /* unsupported */
  }
  return false;
}
