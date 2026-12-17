import { Camera, ChevronRight, Download, ImagePlus, Pencil, Settings as Cog, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Avatar, FRAMES, useImageUrl } from '../components/decor';
import { Cropper, type CropRequest } from '../components/Cropper';
import { Button, Card, Field, SectionTitle, Sheet, Toggle, cx } from '../components/ui';
import { deleteImage, storeImage, updateProfile } from '../lib/actions';
import { useData } from '../lib/data';
import { overallStreak, totalCompleted } from '../lib/engine';
import { go } from '../lib/router';
import { isDark, useSettings } from '../lib/settings';
import type { BackgroundPreset, FrameId, Profile as ProfileT } from '../lib/types';
import { Stat } from './Home';

const floralSvg = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><g fill='#FF69B4' fill-opacity='0.22'>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx='20' cy='14' rx='4' ry='6' transform='rotate(${a} 20 20)'/>`).join('')}${[0, 72, 144, 216, 288].map((a) => `<ellipse cx='50' cy='44' rx='3' ry='4.5' transform='rotate(${a} 50 48)'/>`).join('')}</g><circle cx='20' cy='20' r='2.4' fill='#FF69B4' fill-opacity='.5'/><circle cx='50' cy='48' r='1.8' fill='#FF69B4' fill-opacity='.5'/></svg>`);

/**
 * Banner presets follow the theme and the chosen accent: soft and airy in light
 * mode, deep and moody in dark mode, so a black screen never has a glaring pink
 * block on top. "Minimal white" and "Black" are deliberate choices and stay as named.
 */
export const BACKGROUNDS: { id: Exclude<BackgroundPreset, 'custom'>; name: string; style: (dark: boolean) => React.CSSProperties }[] = [
  { id: 'blush', name: 'Soft blush', style: (d) => ({ background: d
    ? 'linear-gradient(160deg, rgb(var(--accent) / .32) 0%, rgb(var(--blush)) 45%, rgb(var(--bg)) 100%)'
    : 'linear-gradient(160deg, rgb(var(--soft)) 0%, rgb(var(--blush)) 75%)' }) },
  { id: 'petal', name: 'Pink aesthetic', style: (d) => ({
    backgroundColor: d ? 'rgb(var(--blush))' : 'rgb(var(--soft))',
    backgroundImage: `radial-gradient(${d ? 'rgb(var(--accent) / .28)' : 'rgb(255 255 255 / .6)'} 1.5px, transparent 1.6px)`, backgroundSize: '16px 16px' }) },
  { id: 'floral', name: 'Floral', style: (d) => ({ backgroundColor: d ? 'rgb(var(--bg2))' : 'rgb(var(--blush))', backgroundImage: `url("data:image/svg+xml,${floralSvg}")`, backgroundSize: '64px 64px' }) },
  { id: 'white', name: 'Minimal white', style: () => ({ background: '#FFFFFF', boxShadow: 'inset 0 -1px 0 rgb(0 0 0 / .06)' }) },
  { id: 'black', name: 'Black', style: () => ({ background: 'radial-gradient(80% 120% at 80% 0%, #3a1426 0%, #0A0A0A 60%)' }) },
];

/** Width / height of the profile banner (used when positioning a background photo). */
export const BANNER_ASPECT = 2;

/** Dark, high-contrast buttons that stay visible on any banner (light presets or a bright photo). */
const bannerBtn = 'tap grid place-items-center h-10 w-10 rounded-full bg-black/75 text-white backdrop-blur shadow-md ring-1 ring-white/20';

function useBannerStyle(preset: BackgroundPreset, bgId?: string): React.CSSProperties {
  const url = useImageUrl(preset === 'custom' ? bgId : undefined);
  const dark = isDark(useSettings());
  return preset === 'custom' && url
    ? { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : (BACKGROUNDS.find((b) => b.id === preset) ?? BACKGROUNDS[0]).style(dark);
}

export function Profile() {
  const { profile, tasks, idx, today, checkins, rewards, live } = useData();
  const [edit, setEdit] = useState(false);
  const bgInput = useRef<HTMLInputElement>(null);
  const bgStyle = useBannerStyle(profile.backgroundPreset, profile.backgroundId);
  const streak = useMemo(() => overallStreak(tasks, idx, today), [tasks, idx, today]);

  const [crop, setCrop] = useState<CropRequest | null>(null);
  const onBg = async (f?: Blob) => {
    if (!f) return;
    const id = await storeImage(f, 1600);
    if (id) { const old = profile.backgroundId; await updateProfile({ backgroundId: id, backgroundPreset: 'custom' }); if (old !== id) await deleteImage(old); }
  };

  return (
    <div>
      <div className="relative -mx-4 sm:mx-0 sm:mt-4 h-48 sm:rounded-card overflow-hidden" style={bgStyle}>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-bg/70 to-transparent" />
        <div className="absolute right-3 flex gap-2" style={{ top: 'calc(var(--safe-top) + 10px)' }}>
          <button aria-label="Upload background photo" title="Upload background photo" className={bannerBtn} onClick={() => bgInput.current?.click()}><ImagePlus size={18} /></button>
          <button aria-label="Settings" title="Settings" className={bannerBtn} onClick={() => go('/settings')}><Cog size={18} /></button>
        </div>
      </div>
      <input ref={bgInput} type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCrop({ file: f, aspect: BANNER_ASPECT, outWidth: 1600, title: 'Position background' }); e.target.value = ''; }} />
      <Cropper req={crop} onCancel={() => setCrop(null)} onDone={(b) => { setCrop(null); onBg(b); }} />

      <div className="relative -mt-20 flex flex-col items-center text-center">
        <button className="tap" onClick={() => setEdit(true)} aria-label="Edit profile">
          <Avatar imageId={profile.avatarId} name={profile.displayName} frame={profile.framesEnabled ? profile.frame : 'none'} size={150} />
        </button>
        <h1 className="text-[28px] font-medium mt-2">{profile.displayName || 'Beautiful'}</h1>
        <p className="text-[14px] text-mute max-w-[34ch] mt-1 whitespace-pre-line">{profile.bio || 'Add a little bio — a word for this season, a verse, a dream.'}</p>
        <Button size="sm" variant="soft" className="mt-4" onClick={() => setEdit(true)}><Pencil size={14} /> Edit profile</Button>
      </div>

      <div className="grid grid-cols-4 gap-2 mt-6 text-center">
        <Stat label="Habits" value={live.filter((t) => t.type === 'habit').length} />
        <Stat label="Check-ins" value={totalCompleted(checkins)} />
        <Stat label="Best streak" value={streak.longest} />
        <Stat label="Rewards" value={rewards.filter((r) => r.claimedAt).length} />
      </div>

      <SectionTitle>More</SectionTitle>
      <Card className="divide-y divide-line/70">
        <button onClick={() => setEdit(true)} className="tap w-full flex items-center gap-3 px-4 py-4 text-left"><Pencil size={19} className="text-accent" /><span className="flex-1"><span className="block font-medium">Edit profile</span><span className="block text-[12.5px] text-mute">Photo, name, bio, frame & background</span></span><ChevronRight size={18} className="text-mute" /></button>
        <button onClick={() => go('/settings')} className="tap w-full flex items-center gap-3 px-4 py-4 text-left"><Cog size={19} className="text-accent" /><span className="flex-1 font-medium">Settings & appearance</span><ChevronRight size={18} className="text-mute" /></button>
        <button onClick={() => go('/settings')} className="tap w-full flex items-center gap-3 px-4 py-4 text-left"><Download size={19} className="text-accent" /><span className="flex-1 font-medium">Backup & restore</span><ChevronRight size={18} className="text-mute" /></button>
      </Card>

      <EditProfileSheet open={edit} onClose={() => setEdit(false)} profile={profile} />
    </div>
  );
}

type Draft = Pick<ProfileT, 'displayName' | 'bio' | 'avatarId' | 'backgroundId' | 'backgroundPreset' | 'frame' | 'framesEnabled'>;

/**
 * Everything is a draft until Save: she can try frames, photos and backgrounds
 * and see them in the live preview, then keep or discard them.
 */
function EditProfileSheet({ open, onClose, profile }: { open: boolean; onClose: () => void; profile: ProfileT }) {
  const [d, setD] = useState<Draft | null>(null);
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);
  const bgInput = useRef<HTMLInputElement>(null);

  // initialise the draft each time the sheet opens
  if (open && !d) {
    setD({ displayName: profile.displayName, bio: profile.bio, avatarId: profile.avatarId, backgroundId: profile.backgroundId, backgroundPreset: profile.backgroundPreset, frame: profile.frame, framesEnabled: profile.framesEnabled });
  }
  const draft = d ?? (profile as Draft);
  const bgStyle = useBannerStyle(draft.backgroundPreset, draft.backgroundId);
  const dark = isDark(useSettings());
  const set = (p: Partial<Draft>) => setD((x) => ({ ...(x ?? draft), ...p }));

  const [crop, setCrop] = useState<(CropRequest & { kind: 'avatar' | 'bg' }) | null>(null);
  const pick = (f: File | undefined, kind: 'avatar' | 'bg') => {
    if (!f) return;
    setCrop(kind === 'avatar'
      ? { file: f, kind, aspect: 1, round: true, outWidth: 800, title: 'Move and scale' }
      : { file: f, kind, aspect: BANNER_ASPECT, outWidth: 1600, title: 'Position background' });
  };
  const upload = async (f: Blob | undefined, kind: 'avatar' | 'bg') => {
    if (!f) return;
    const id = await storeImage(f, kind === 'avatar' ? 800 : 1600);
    if (!id) return;
    setUploaded((u) => [...u, id]);
    set(kind === 'avatar' ? { avatarId: id } : { backgroundId: id, backgroundPreset: 'custom' });
  };

  const close = async () => {
    // discard photos uploaded during this edit that weren't saved
    for (const id of uploaded) await deleteImage(id);
    setUploaded([]); setD(null); onClose();
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const next = { ...draft, displayName: draft.displayName.trim().slice(0, 30), bio: draft.bio.trim().slice(0, 160) };
    await updateProfile(next);
    // remove images that are no longer used
    const keep = new Set([next.avatarId, next.backgroundId]);
    for (const id of new Set([profile.avatarId, profile.backgroundId, ...uploaded])) if (id && !keep.has(id)) await deleteImage(id);
    setUploaded([]); setD(null); setBusy(false); onClose();
  };

  const shownFrame: FrameId = draft.framesEnabled ? draft.frame : 'none';

  return (
    <Sheet open={open} onClose={close} title="Edit profile" footer={<Button size="lg" className="w-full" onClick={save} disabled={busy}>Save changes</Button>}>
      {/* Live preview */}
      <div className="relative rounded-card overflow-hidden mb-5">
        <div className="h-28" style={bgStyle} />
        <div className="flex flex-col items-center -mt-14 pb-3">
          <Avatar imageId={draft.avatarId} name={draft.displayName} frame={shownFrame} size={116} />
          <p className="font-display text-[19px] mt-1">{draft.displayName || 'Beautiful'}</p>
        </div>
      </div>

      <p className="text-[13px] font-medium text-ink/80 mb-2">Profile photo</p>
      <div className="flex gap-2 mb-5">
        <Button size="sm" variant="soft" onClick={() => avatarInput.current?.click()}><Camera size={15} /> {draft.avatarId ? 'Change photo' : 'Upload photo'}</Button>
        {draft.avatarId && <Button size="sm" variant="ghost" onClick={() => set({ avatarId: undefined })}><Trash2 size={15} /> Remove</Button>}
      </div>
      <input ref={avatarInput} type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0], 'avatar'); e.target.value = ''; }} />
      <Cropper req={crop} onCancel={() => setCrop(null)} onDone={(b) => { const k = crop!.kind; setCrop(null); upload(b, k); }} />

      <Field label="Display name" hint="Used in your greetings">{(id) => <input id={id} className="field" maxLength={30} value={draft.displayName} onChange={(e) => set({ displayName: e.target.value })} />}</Field>
      <Field label="Bio" hint={`${draft.bio.length}/160`}>{(id) => <textarea id={id} className="field min-h-[80px]" maxLength={160} value={draft.bio} onChange={(e) => set({ bio: e.target.value })} />}</Field>

      <p className="text-[13px] font-medium text-ink/80 mb-2">Frame</p>
      <div className="grid grid-cols-4 gap-2 mb-2">
        {FRAMES.map((f) => {
          const on = f.id === 'none' ? !draft.framesEnabled : draft.framesEnabled && draft.frame === f.id;
          return (
            <button key={f.id} type="button" aria-pressed={on} onClick={() => set(f.id === 'none' ? { framesEnabled: false } : { frame: f.id, framesEnabled: true })}
              className={cx('tap flex flex-col items-center gap-1 rounded-2xl p-1.5 border', on ? 'bg-blush border-accent' : 'border-transparent')}>
              <Avatar imageId={draft.avatarId} name={draft.displayName} frame={f.id} size={58} />
              <span className="text-[11px] text-mute leading-tight">{f.name}</span>
            </button>
          );
        })}
      </div>
      <div className="mb-4"><Toggle checked={draft.framesEnabled} onChange={(v) => set({ framesEnabled: v })} label="Show frame" description="Turn off for a clean photo" /></div>

      <p className="text-[13px] font-medium text-ink/80 mb-2">Background</p>
      <div className="grid grid-cols-3 gap-2.5 mb-2">
        {BACKGROUNDS.map((b) => (
          <button key={b.id} type="button" onClick={() => set({ backgroundPreset: b.id })} aria-pressed={draft.backgroundPreset === b.id}
            className={cx('tap h-16 rounded-card-sm border-2 flex items-end p-1.5', draft.backgroundPreset === b.id ? 'border-accent' : 'border-line/60')} style={b.style(dark)}>
            <span className={cx('text-[10.5px] font-medium rounded-full px-2 py-0.5', b.id === 'black' ? 'bg-white/15 text-white' : 'bg-black/70 text-white')}>{b.name}</span>
          </button>
        ))}
        <button type="button" onClick={() => (draft.backgroundId ? set({ backgroundPreset: 'custom' }) : bgInput.current?.click())} aria-pressed={draft.backgroundPreset === 'custom'}
          className={cx('tap h-16 rounded-card-sm border-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium bg-surface text-accentink', draft.backgroundPreset === 'custom' ? 'border-accent' : 'border-dashed border-accent/50')}>
          <ImagePlus size={17} />{draft.backgroundId ? 'My photo' : 'Upload'}
        </button>
      </div>
      {draft.backgroundId && <button type="button" className="tap text-[13px] text-accentink font-medium mb-2" onClick={() => bgInput.current?.click()}>Upload a different background photo</button>}
      <input ref={bgInput} type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0], 'bg'); e.target.value = ''; }} />
    </Sheet>
  );
}
