import { motion } from 'framer-motion';
import { useState } from 'react';
import { FlowerSprig, Sparkle } from '../components/decor';
import { Button, Segmented } from '../components/ui';
import { updateProfile } from '../lib/actions';
import { requestPersistence } from '../lib/db';
import { setSettings, useSettings } from '../lib/settings';

export function Onboarding() {
  const s = useSettings();
  const [name, setName] = useState('');
  const start = async () => {
    await updateProfile({ displayName: name.trim().slice(0, 30), onboarded: true });
    requestPersistence();
  };
  return (
    <div className="relative min-h-dvh overflow-hidden flex flex-col px-6 pt-safe" style={{ paddingBottom: 'calc(var(--safe-bottom) + 24px)' }}>
      <div className="page-wash" />
      <FlowerSprig className="absolute -right-6 top-10 w-56 text-accent" />
      <FlowerSprig className="absolute -left-10 bottom-40 w-48 text-accent/60 -scale-x-100 rotate-12" />
      <div className="relative flex-1 flex flex-col justify-center max-w-sm mx-auto w-full">
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-display italic text-[84px] leading-none text-accentink">her<Sparkle className="inline-block align-top ml-1 text-accent" size={22} /></motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="text-[17px] text-ink/80 mt-4 max-w-[28ch]">
          A little space of your own — for your goals, gentle habits, glowing streaks and the rewards you earn along the way.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-10">
          <label htmlFor="nm" className="block text-[13px] font-medium text-ink/80 mb-1.5">What should I call you?</label>
          <input id="nm" className="field" maxLength={30} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && start()} />
          <p className="text-[13px] font-medium text-ink/80 mt-5 mb-2">Look</p>
          <Segmented value={s.theme} onChange={(theme) => setSettings({ theme })} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Auto' }]} />
        </motion.div>
      </div>
      <div className="relative max-w-sm mx-auto w-full">
        <Button size="lg" className="w-full" onClick={start}>Begin my journey</Button>
        <p className="text-center text-[12px] text-mute mt-3">Private by design — everything stays on this phone.</p>
      </div>
    </div>
  );
}
