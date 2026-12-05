import type { ReactNode } from 'react';
import { ENEMIES } from '@/data/enemies';
import type { EnemyKind, WatchmanKind } from '@/types/game';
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

/** Who is best against each Hollow kind (icons only); `focus` and `any` have no single answer. */
const COUNTERS: Readonly<Record<EnemyKind, readonly WatchmanKind[] | 'any' | 'focus' | 'dawnbreak'>> = {
  shambler: 'any',
  skitter: ['tinker'],
  bulwark: ['mothHunter'],
  gloamMoth: ['lamplighter', 'mothHunter'],
  snuffer: 'focus',
  mourner: ['bellringer'],
  longNight: 'dawnbreak',
};

const ENEMY_ORDER: readonly EnemyKind[] = ['shambler', 'skitter', 'bulwark', 'gloamMoth', 'snuffer', 'mourner', 'longNight'];

/** Small rounded fact label. */
const Chip = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-slate-200">{children}</span>
);

/** One Hollow kind: portrait, name, key stats from the data tables, what it does and what counters it. */
function EnemyCard({ kind }: { kind: EnemyKind }) {
  const def = ENEMIES[kind];
  const counter = COUNTERS[kind];
  const speed = def.speed < 30 ? 'slow' : def.speed < 60 ? 'normal' : 'fast';
  return (
    <section className={`rounded-2xl border p-3 backdrop-blur-sm ${def.boss ? 'border-fuchsia-300/50 bg-fuchsia-950/40' : 'border-white/10 bg-black/40'}`} data-testid={`howto-enemy-${kind}`}>
      <div className="flex items-center gap-3">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-black/40"><EnemyIcon kind={kind} size={44} /></div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-extrabold text-amber-100">{t(`enemy.${kind}` as StringKey)}</h3>
          <div className="mt-1 flex flex-wrap gap-1">
            <Chip>{t('howto.stat.hp', { n: def.hp })}</Chip>
            <Chip>{t(`howto.speed.${speed}` as StringKey)}</Chip>
            <Chip><CoinIcon size={12} />{def.coins}</Chip>
            {def.flying && <Chip>{t('howto.flying')}</Chip>}
            {def.pack > 0 && <Chip>{t('howto.pack')}</Chip>}
          </div>
        </div>
      </div>
      <p className="mt-2 text-[13px] leading-snug text-slate-200">{t(`howto.enemy.${kind}` as StringKey)}</p>
      <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
        <span>{def.boss ? t('howto.fromBoss') : t('howto.from', { n: def.unlockWave })}</span>
        <span className="mx-1 h-3 w-px bg-white/15" />
        <span>{t('howto.counter')}</span>
        {Array.isArray(counter) ? counter.map((w) => <WatchmanIcon key={w} kind={w} size={24} />) : counter === 'dawnbreak' ? <SkillIcon id="dawnbreak" size={24} /> : <span className="font-bold text-slate-300">{t(counter === 'any' ? 'howto.counterAny' : 'howto.counterFocus')}</span>}
      </div>
    </section>
  );
}

/** Illustrated, text-light instructions. */
export function HowToPlay() {
  return (
    <MenuScreen title={t('menu.howto')} testId="howto">
      <Step n={1} text="howto.defend" icons={<><EnemyIcon kind="shambler" size={32} /><EnemyIcon kind="skitter" size={32} /><Arrow /><TowerIcon size={34} /></>} />
      <Step n={2} text="howto.coins" icons={<><CoinIcon size={30} /><Arrow /><UpgradeIcon id="flame" size={32} /><UpgradeIcon id="tempo" size={32} /><UpgradeIcon id="ironwork" size={32} /></>} />
      <Step n={3} text="howto.hire" icons={<><WatchmanIcon kind="lamplighter" size={30} /><WatchmanIcon kind="bellringer" size={30} /><WatchmanIcon kind="mothHunter" size={30} /><WatchmanIcon kind="tinker" size={30} /><WatchmanIcon kind="chandler" size={30} /></>} />
      <Step n={4} text="howto.skills" icons={<><SkillIcon id="flareRain" size={32} /><SkillIcon id="stillfrost" size={32} /><SkillIcon id="powderKeg" size={32} /><SkillIcon id="dawnbreak" size={32} /></>} />
      <Step n={5} text="howto.tasks" icons={<><ScrollIcon size={32} /><Arrow /><CoinIcon size={28} /><CoinIcon size={28} /></>} />
      <Step n={6} text="howto.boss" icons={<><MoonIcon size={30} /><MoonIcon size={30} /><SkullIcon size={32} /><Arrow /><SkillIcon id="dawnbreak" size={32} /></>} />
      <Step n={7} text="howto.focus" icons={<><WatchmanIcon kind="mothHunter" size={30} /><Arrow /><EnemyIcon kind="bulwark" size={32} /></>} />
      <p className="px-1 text-center text-[12px] text-slate-400">{t('howto.tip')}</p>
      <h2 className="mt-2 flex items-center gap-2 px-1 text-lg font-extrabold text-amber-100" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }} data-testid="howto-enemies">
        <SkullIcon size={22} />{t('howto.enemies')}
      </h2>
      {ENEMY_ORDER.map((kind) => <EnemyCard key={kind} kind={kind} />)}
    </MenuScreen>
  );
}
