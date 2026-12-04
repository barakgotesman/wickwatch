import type { ReactNode } from 'react';
import { CoinIcon, EnemyIcon, MoonIcon, ScrollIcon, SkillIcon, SkullIcon, TowerIcon, UpgradeIcon, WatchmanIcon } from '@/components/icons';
import { t, type StringKey } from '@/i18n';
import { MenuScreen } from './MenuScreen';

/** One step: a row of illustrating icons and a single short sentence. */
function Step({ n, icons, text }: { n: number; icons: ReactNode; text: StringKey }) {
  return (
    <section className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-3 backdrop-blur-sm" data-testid={`howto-step-${n}`}>
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-400 text-sm font-black text-[#2b1c05]">{n}</span>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-1.5">{icons}</div>
        <p className="text-[13px] leading-snug text-slate-200">{t(text)}</p>
      </div>
    </section>
  );
}

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0 text-amber-300/80"><path d="M3 8h9M8 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** Illustrated, text-light instructions. */
export function HowToPlay({ onBack }: { onBack: () => void }) {
  return (
    <MenuScreen title={t('menu.howto')} onBack={onBack} testId="howto">
      <Step n={1} text="howto.defend" icons={<><EnemyIcon kind="shambler" size={32} /><EnemyIcon kind="skitter" size={32} /><Arrow /><TowerIcon size={34} /></>} />
      <Step n={2} text="howto.coins" icons={<><CoinIcon size={30} /><Arrow /><UpgradeIcon id="flame" size={32} /><UpgradeIcon id="tempo" size={32} /><UpgradeIcon id="ironwork" size={32} /></>} />
      <Step n={3} text="howto.hire" icons={<><WatchmanIcon kind="lamplighter" size={30} /><WatchmanIcon kind="bellringer" size={30} /><WatchmanIcon kind="mothHunter" size={30} /><WatchmanIcon kind="tinker" size={30} /><WatchmanIcon kind="chandler" size={30} /></>} />
      <Step n={4} text="howto.skills" icons={<><SkillIcon id="flareRain" size={32} /><SkillIcon id="stillfrost" size={32} /><SkillIcon id="powderKeg" size={32} /><SkillIcon id="dawnbreak" size={32} /></>} />
      <Step n={5} text="howto.tasks" icons={<><ScrollIcon size={32} /><Arrow /><CoinIcon size={28} /><CoinIcon size={28} /></>} />
      <Step n={6} text="howto.boss" icons={<><MoonIcon size={30} /><MoonIcon size={30} /><SkullIcon size={32} /><Arrow /><SkillIcon id="dawnbreak" size={32} /></>} />
      <p className="px-1 text-center text-[12px] text-slate-400">{t('howto.tip')}</p>
    </MenuScreen>
  );
}
