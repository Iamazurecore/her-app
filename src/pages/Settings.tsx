import { ArrowLeft, Download, Smartphone, Trash2, Upload, Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Card, Chips, IconButton, SectionTitle, Segmented, Toggle, Button, cx, useConfirm } from '../components/ui';
import { toast, toastError } from '../lib/bus';
import { exportBackup, resetAll, restoreBackup, validateBackup } from '../lib/backup';
import { fmtShortYear, toISO } from '../lib/dates';
import { requestPersistence } from '../lib/db';
import { back } from '../lib/router';
import { ACCENTS, setSettings, useSettings } from '../lib/settings';
import type { Aesthetic, AppSettings } from '../lib/types';

const AESTHETICS: { value: Aesthetic; label: string; preset: Partial<AppSettings> }[] = [
  { value: 'elegant', label: 'Elegant', preset: { aesthetic: 'elegant', font: 'fraunces', radius: 'rounded', cardStyle: 'soft', decorations: true } },
  { value: 'minimal', label: 'Minimal', preset: { aesthetic: 'minimal', font: 'playfair', radius: 'subtle', cardStyle: 'outlined', decorations: false } },
  { value: 'cute', label: 'Cute', preset: { aesthetic: 'cute', font: 'nunito', radius: 'pillowy', cardStyle: 'soft', decorations: true } },
  { value: 'floral', label: 'Floral', preset: { aesthetic: 'floral', font: 'cormorant', radius: 'rounded', cardStyle: 'glass', decorations: true } },
];

export function Settings() {
  const s = useSettings();
  const confirm = useConfirm();
  const file = useRef<HTMLInputElement>(null);
  const [storage, setStorage] = useState<{ persisted: boolean; usage?: number; quota?: number }>();
  useEffect(() => {
    (async () => {
      try {
        const persisted = await requestPersistence();
        const est = await navigator.storage?.estimate?.();
        setStorage({ persisted, usage: est?.usage, quota: est?.quota });
      } catch { setStorage({ persisted: false }); }
    })();
  }, []);
  const layout = (k: keyof AppSettings['layout'], v: boolean) => setSettings((x) => ({ layout: { ...x.layout, [k]: v } }));

  const onExport = async () => {
    try { const how = await exportBackup(); toast(how === 'shared' ? 'Backup ready — save it to Files' : 'Backup downloaded'); }
    catch (e) { if ((e as Error).name !== 'AbortError') toastError(e, 'Export failed'); }
  };
  const onImport = async (f?: File) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const sum = validateBackup(data);
      const ok = await confirm({
        title: 'Restore this backup?',
        text: `It has ${sum.tasks} habits & goals, ${sum.checkins} check-ins and ${sum.rewards} rewards${sum.exportedAt ? ` (saved ${fmtShortYear(toISO(new Date(sum.exportedAt)))})` : ''}. Everything currently in the app will be replaced.`,
        confirm: 'Replace & restore', danger: true,
      });
      if (!ok) return;
      await restoreBackup(data);
      toast('Restored ♡');
    } catch (e) {
      toast(e instanceof SyntaxError ? 'That file isn’t valid JSON.' : (e as Error).message || 'Import failed', { tone: 'error' });
    }
  };
  const onReset = async () => {
    if (await confirm({ title: 'Erase everything?', text: 'All habits, check-ins, goals, rewards, photos and settings will be permanently deleted from this device. Export a backup first if you might want them back.', confirm: 'Erase all', danger: true, requireText: 'ERASE' })) {
      try { await resetAll(); toast('All data cleared'); } catch (e) { toastError(e, 'Could not clear data'); }
    }
  };
  const mb = (b?: number) => (b == null ? '—' : b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${(b / 1e6).toFixed(1)} MB`);

  return (
    <div>
      <div className="pt-safe flex items-center gap-2">
        <IconButton label="Back" onClick={() => back('/profile')}><ArrowLeft size={20} /></IconButton>
        <h1 className="text-[28px] font-medium">Settings</h1>
      </div>

      <SectionTitle>Appearance</SectionTitle>
      <Card className="p-4 space-y-5">
        <div><p className="text-[13px] font-medium text-ink/80 mb-2">Mode</p>
          <Segmented value={s.theme} onChange={(theme) => setSettings({ theme })} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} /></div>
        <div><p className="text-[13px] font-medium text-ink/80 mb-2">Accent</p>
          <div className="flex gap-3 flex-wrap">
            {ACCENTS.map((a) => (
              <button key={a.hex} onClick={() => setSettings({ accent: a.hex })} aria-label={a.name} aria-pressed={s.accent === a.hex} title={a.name}
                className={cx('tap h-10 w-10 rounded-full grid place-items-center ring-offset-2 ring-offset-surface', s.accent === a.hex && 'ring-2 ring-ink/50')} style={{ background: a.hex }}>
                {s.accent === a.hex && <Check size={18} color="#fff" strokeWidth={3} />}
              </button>
            ))}
          </div></div>
        <div><p className="text-[13px] font-medium text-ink/80 mb-2">Aesthetic</p>
          <Chips value={s.aesthetic} onChange={(v) => setSettings(AESTHETICS.find((a) => a.value === v)!.preset)} options={AESTHETICS} />
          <p className="text-[12px] text-mute mt-1.5">Sets a matching font, card style and roundness — fine-tune below.</p></div>
        <div><p className="text-[13px] font-medium text-ink/80 mb-2">Heading font</p>
          <div className="grid grid-cols-2 gap-2">
            {([['fraunces', 'Fraunces', "'Fraunces'"], ['playfair', 'Playfair', "'Playfair Display'"], ['cormorant', 'Cormorant', "'Cormorant Garamond'"], ['nunito', 'Nunito', "'Nunito'"]] as const).map(([v, l, ff]) => (
              <button key={v} onClick={() => setSettings({ font: v })} aria-pressed={s.font === v} className={cx('tap h-12 rounded-card-sm border text-[18px]', s.font === v ? 'border-accent bg-blush' : 'border-line')} style={{ fontFamily: ff }}>{l}</button>
            ))}
          </div></div>
        <div><p className="text-[13px] font-medium text-ink/80 mb-2">Cards</p>
          <Segmented value={s.cardStyle} onChange={(cardStyle) => setSettings({ cardStyle })} options={[{ value: 'soft', label: 'Soft' }, { value: 'outlined', label: 'Outlined' }, { value: 'glass', label: 'Glass' }]} /></div>
        <div><p className="text-[13px] font-medium text-ink/80 mb-2">Roundness</p>
          <Segmented value={s.radius} onChange={(radius) => setSettings({ radius })} options={[{ value: 'subtle', label: 'Subtle' }, { value: 'rounded', label: 'Rounded' }, { value: 'pillowy', label: 'Pillowy' }]} /></div>
        <div className="-my-2"><Toggle checked={s.decorations} onChange={(decorations) => setSettings({ decorations })} label="Decorative details" description="Flowers, sparkles and little flourishes" /></div>
      </Card>

      <SectionTitle>Home screen</SectionTitle>
      <Card className="px-4 divide-y divide-line/60">
        <Toggle checked={s.layout.showStreak} onChange={(v) => layout('showStreak', v)} label="Streak card" />
        <Toggle checked={s.layout.showGoals} onChange={(v) => layout('showGoals', v)} label="Active goals" />
        <Toggle checked={s.layout.showRewards} onChange={(v) => layout('showRewards', v)} label="Reward I’m working towards" />
        <Toggle checked={s.layout.showMessage} onChange={(v) => layout('showMessage', v)} label="Daily message" />
        <Toggle checked={s.layout.compact} onChange={(v) => layout('compact', v)} label="Compact list" description="Smaller rows, no descriptions" />
      </Card>

      <SectionTitle>Motivation</SectionTitle>
      <Card className="p-4">
        <div className="-mt-2"><Toggle checked={s.messages.enabled} onChange={(enabled) => setSettings((x) => ({ messages: { ...x.messages, enabled } }))} label="Daily motivational message" /></div>
        {s.messages.enabled && (
          <Chips value={s.messages.tone} onChange={(tone) => setSettings((x) => ({ messages: { ...x.messages, tone } }))}
            options={[{ value: 'mixed', label: 'A bit of everything' }, { value: 'gentle', label: 'Gentle' }, { value: 'empowering', label: 'Empowering' }, { value: 'faith', label: 'Scripture' }]} />
        )}
      </Card>

      <SectionTitle>Your data</SectionTitle>
      <Card className="p-4">
        <p className="text-[13.5px] text-mute mb-4">Everything lives only on this device, in this browser. Nothing is uploaded, and it doesn’t sync to other phones — so export a backup now and then (and before changing phones).</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="soft" onClick={onExport}><Download size={16} /> Export</Button>
          <Button variant="outline" onClick={() => file.current?.click()}><Upload size={16} /> Import</Button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = ''; }} />
        <p className="text-[12px] text-mute mt-4">
          Storage used: {mb(storage?.usage)}{storage?.persisted ? ' · protected from automatic clean-up' : ''}
        </p>
        <Button variant="danger" className="w-full mt-4" onClick={onReset}><Trash2 size={16} /> Erase all data</Button>
      </Card>

      <SectionTitle>Install on iPhone</SectionTitle>
      <Card className="p-4 flex gap-3">
        <Smartphone size={22} className="text-accent shrink-0 mt-0.5" />
        <ol className="text-[13.5px] text-ink/85 list-decimal pl-4 space-y-1">
          <li>Open this app’s link in <b>Safari</b>.</li>
          <li>Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</li>
          <li>Open HER from the new icon — it then works fully offline.</li>
        </ol>
      </Card>
      <p className="text-center text-[12px] text-mute mt-8">HER · made with love ♡</p>
    </div>
  );
}
