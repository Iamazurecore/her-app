/** Local calendar date in the user's timezone, formatted YYYY-MM-DD. */
export type ISODate = string;
/** Month key, formatted YYYY-MM. */
export type MonthKey = string;

export type TaskType = 'task' | 'habit' | 'challenge';
export type TaskStatus = 'active' | 'paused' | 'archived';

export type RecurrenceKind = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'interval';
export interface Recurrence {
  kind: RecurrenceKind;
  /** 0 = Sunday … 6 = Saturday. Used by `weekdays`. */
  weekdays?: number[];
  /** Used by `weekly`. Defaults to the start date's weekday. */
  weekday?: number;
  /** Used by `monthly`. Clamped to the month's length (31 → last day). */
  monthDay?: number;
  /** Used by `interval`: every N days counted from the start date. */
  interval?: number;
}

/**
 * How a challenge measures progress:
 * - daily:  its own yes/no check-in each day
 * - amount: logged amounts (e.g. £ saved, books read)
 * - habits: counts completed check-ins of linked habits, so ticking off a
 *           habit automatically moves the challenge forward
 */
export type ChallengeTracking = 'daily' | 'amount' | 'habits';

export interface PausePeriod {
  /** First paused day (inclusive). */
  from: ISODate;
  /** Day the habit resumed (exclusive). Open while paused. */
  to?: ISODate;
}

/**
 * One entity for normal tasks, habits and challenges (the brief's Task + Goal),
 * so check-ins, rewards and analytics have a single thing to point at.
 */
export interface Task {
  id: string;
  type: TaskType;
  title: string;
  description?: string;
  category: string;
  icon: string;
  color?: string;
  startDate: ISODate;
  /** Habit/challenge end, or a one-time task's due date. */
  endDate?: ISODate;
  recurrence?: Recurrence;
  time?: string; // HH:MM
  reminder?: boolean;
  trackStreak: boolean;
  // Challenge fields
  tracking?: ChallengeTracking;
  target?: number;
  unit?: string;
  successCriteria?: string;
  /** Habits whose check-ins count toward a `habits` challenge. */
  linkedHabitIds?: string[];
  // Lifecycle
  status: TaskStatus;
  pauses: PausePeriod[];
  archivedAt?: ISODate;
  createdAt: number;
  updatedAt: number;
  order: number;
}

export type CheckInStatus = 'completed' | 'missed' | 'skipped';
export interface CheckIn {
  /** `${taskId}|${date}` — one check-in per task per day. */
  id: string;
  taskId: string;
  date: ISODate;
  status: CheckInStatus;
  completedAt?: number;
  notes?: string;
}

/** Amount logged against an `amount` challenge (e.g. £25 saved, 1 book read). */
export interface ProgressEntry {
  id: string;
  taskId: string;
  date: ISODate;
  amount: number;
  note?: string;
  createdAt: number;
}

export type RewardLink = 'task' | 'challenge' | 'habits' | 'month';
export type HabitRewardMode = 'completions' | 'streak';
export interface Reward {
  id: string;
  title: string;
  description?: string;
  imageId?: string;
  kind: string; // e.g. Treat, Self-care, Shopping…
  link: RewardLink;
  linkedIds: string[];
  habitMode?: HabitRewardMode;
  /** completions count, streak days, or monthly % (0-100) depending on link. */
  threshold?: number;
  month?: MonthKey;
  /** Window start for habit-completion rewards. */
  startDate: ISODate;
  targetDate?: ISODate;
  unlockedAt?: number;
  claimedAt?: number;
  createdAt: number;
}

export type RewardStatus = 'locked' | 'in-progress' | 'unlocked' | 'claimed';

export type FrameId = 'none' | 'floral' | 'hearts' | 'pearls' | 'butterflies' | 'bow' | 'blush' | 'roses';
export type BackgroundPreset = 'blush' | 'petal' | 'white' | 'black' | 'floral' | 'custom';

export interface Profile {
  id: 'me';
  displayName: string;
  bio: string;
  avatarId?: string;
  backgroundId?: string;
  backgroundPreset: BackgroundPreset;
  frame: FrameId;
  framesEnabled: boolean;
  onboarded: boolean;
}

export interface StoredImage {
  id: string;
  blob: Blob;
  createdAt: number;
}

export interface Milestone {
  /** `${taskId}|${days}` */
  id: string;
  taskId: string;
  days: number;
  at: number;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type Aesthetic = 'minimal' | 'cute' | 'floral' | 'elegant';
export type CardStyle = 'soft' | 'outlined' | 'glass';
export type Radius = 'subtle' | 'rounded' | 'pillowy';
export type FontChoice = 'fraunces' | 'playfair' | 'cormorant' | 'nunito';
export type MessageTone = 'gentle' | 'faith' | 'empowering' | 'mixed';

export interface AppSettings {
  theme: ThemeMode;
  accent: string;
  aesthetic: Aesthetic;
  cardStyle: CardStyle;
  radius: Radius;
  font: FontChoice;
  decorations: boolean;
  layout: {
    showStreak: boolean;
    showGoals: boolean;
    showRewards: boolean;
    showMessage: boolean;
    compact: boolean;
  };
  messages: { enabled: boolean; tone: MessageTone };
}
