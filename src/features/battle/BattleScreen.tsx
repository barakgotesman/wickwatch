import { UpgradeBar } from '@/features/upgrades/UpgradeBar';
import { Banner } from './Banner';
import { Hud } from './Hud';
import { PhaserHost } from './PhaserHost';

/** The main (and for now only) screen: battlefield canvas with React HUD on top. */
export function BattleScreen() {
  return (
    <main className="relative mx-auto h-dvh w-full max-w-[480px] overflow-hidden bg-[#0b0a14] select-none">
      <PhaserHost />
      <Hud />
      <Banner />
      <UpgradeBar />
    </main>
  );
}
