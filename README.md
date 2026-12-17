# HER — goals, habits, streaks & rewards

**Live app:** https://iamazurecore.github.io/her-app/

A private, offline-first PWA. No backend, no account, no cloud: everything lives in the phone's browser storage (IndexedDB).

## Put it on her iPhone (5 minutes)

A PWA must be served over HTTPS once; after that it runs fully offline.

1. Build: `npm install && npm run build` → creates `dist/` (or use the prebuilt `HER-deploy.zip`).
2. This repo deploys itself to GitHub Pages on every push to `main` (see `.github/workflows/pages.yml`). Or host `dist/` on any free static host. The easiest option is **Netlify Drop**: open app.netlify.com/drop and drag the `dist` folder in. Cloudflare Pages, Vercel and GitHub Pages also work, because the app uses relative paths and hash routing.
3. On her iPhone, open the URL in **Safari** → Share → **Add to Home Screen**.
4. Open it from the icon once while online. From then on it works offline.

> Data is stored on the device, in that browser profile, and does **not** sync between devices. Use Settings → Export now and then, and before changing phones. iOS can clear storage for web apps that are never opened. The app asks for persistent storage, and the Home Screen install makes eviction much less likely.

## Develop

```bash
npm install
npm run dev        # local dev server
npm test           # engine unit tests (streaks, schedules, rewards, months)
npm run build      # typecheck + production PWA build in dist/
```

## Architecture

| Layer | Choice | Why |
|---|---|---|
| UI | React 18 + TypeScript + Vite + Tailwind | Fast, typed, small mental model |
| Motion | Framer Motion + CSS keyframes | Spring sheets, list animations; honours `prefers-reduced-motion` |
| Data | Dexie (IndexedDB) + `useLiveQuery` | Reactive queries; photos are stored as Blobs, never as base64 in localStorage |
| Settings | localStorage | Tiny, sync, so the theme applies before first paint |
| Charts | Recharts (lazy-loaded) | Kept out of the first load |
| PWA | vite-plugin-pwa (Workbox) | Precaches the app shell + fonts for offline use |

**Single source of truth.** One `Task` entity covers one-time tasks, habits and challenges (`type`), so check-ins, rewards and analytics all point at one thing. Streaks, day results, challenge progress, monthly stats and reward unlocks are **derived** (`src/lib/engine.ts`) from tasks + check-ins + progress entries. Nothing derived is stored, so editing a past check-in can't leave stale numbers.

**Streak rules** (`streakFor`):
- Only *scheduled* occurrences count. A Mon/Wed/Fri habit is unaffected by Tuesday.
- Completed extends the streak; **skipped is excused**; missed *or unrecorded past* occurrences reset it.
- Today stays open until midnight (local time). Paused periods and dates after archiving are not scheduled.
- The overall "days you showed up" streak counts consecutive days with at least one completion; days with nothing scheduled are neutral.

**Rewards** unlock only from real data: a task completed, a challenge achieved, combined habit check-ins / a streak on every linked habit, or a monthly completion % (evaluated after the month ends). If a past edit makes a condition no longer true, an unclaimed reward re-locks.

## Known platform limits
- **Notifications:** iOS doesn't let an offline web app schedule notifications without a push server. Reminders appear as in-app nudges while the app is open.
- **Sync:** none by design. Use Export/Import to move data.

## Structure
```
src/lib/        engine.ts (all derived logic) · actions.ts (writes) · db.ts · backup.ts · settings.ts · dates.ts
src/components/ ui.tsx (design system) · decor.tsx (flame, frames, motifs) · forms.tsx · overlays.tsx · Calendar.tsx
src/pages/      Home · Habits · TaskDetail · DayReview · Goals · Rewards · Progress · Profile · Settings · Onboarding
tests/          engine.test.ts
```
