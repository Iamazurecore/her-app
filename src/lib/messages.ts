import type { MessageTone } from './types';

// Original encouragement written for this app. Faith lines are from the
// King James Version (public domain). None of these guilt-trip a missed day.
const GENTLE = [
  'Small steps still move you forward. Do what you can today.',
  'You don’t have to be perfect to be consistent.',
  'Missed yesterday? Today is a brand-new page.',
  'Be as kind to yourself as you are to everyone you love.',
  'Progress is quiet. Keep going anyway.',
  'One habit at a time is how beautiful lives are built.',
  'Rest is part of the routine, not a break from it.',
  'Look how far you’ve come since you started.',
  'Showing up gently still counts as showing up.',
  'Your future self is already grateful for today.',
];
const EMPOWERING = [
  'You are the main character. Act like it today.',
  'Discipline is a love letter to your future self.',
  'She believed she could, so she checked it off.',
  'Consistency looks good on you.',
  'Glow up, one tiny promise at a time.',
  'You keep the promises you make to yourself. That’s power.',
  'Your goals are not too big. You are growing into them.',
  'Make today something you’re proud to remember.',
];
const FAITH = [
  '“I can do all things through Christ which strengtheneth me.” — Philippians 4:13',
  '“This is the day which the LORD hath made; we will rejoice and be glad in it.” — Psalm 118:24',
  '“Strength and honour are her clothing; and she shall rejoice in time to come.” — Proverbs 31:25',
  '“Commit thy works unto the LORD, and thy thoughts shall be established.” — Proverbs 16:3',
  '“Let us not be weary in well doing: for in due season we shall reap, if we faint not.” — Galatians 6:9',
  '“His compassions fail not. They are new every morning: great is thy faithfulness.” — Lamentations 3:22–23',
  '“Be strong and of a good courage; be not afraid.” — Joshua 1:9',
  '“God is in the midst of her; she shall not be moved.” — Psalm 46:5',
];

export function messageFor(date: string, tone: MessageTone): string {
  const pool = tone === 'gentle' ? GENTLE : tone === 'faith' ? FAITH : tone === 'empowering' ? EMPOWERING : [...GENTLE, ...EMPOWERING, ...FAITH];
  let h = 0;
  for (const ch of date) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}

export function greeting(part: 'morning' | 'afternoon' | 'evening', name: string) {
  const term = part === 'morning' ? 'beautiful' : part === 'afternoon' ? 'love' : 'sweetheart';
  const n = name.trim();
  return { lead: `Good ${part},`, name: n || term };
}
