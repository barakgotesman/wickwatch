import { useState } from 'react';
import { AimOverlay } from '@/features/skills/AimOverlay';
import { SkillBar } from '@/features/skills/SkillBar';
import { UpgradeCards } from '@/features/upgrades/UpgradeBar';
import { TasksButton, TasksPanel } from '@/features/tasks/TasksPanel';
import { WatchmanCards } from '@/features/watchmen/WatchmanCards';
import type { SkillId } from '@/types/game';
import { Banner } from './Banner';
import { Hud } from './Hud';
import { PhaserHost } from './PhaserHost';

/** The main screen: battlefield canvas with HUD on top, controls in a panel underneath (never over the tower). */
export function BattleScreen({ onMenu }: { onMenu: () => void }) {
  const [aiming, setAiming] = useState<SkillId | null>(null);
  const [tasksOpen, setTasksOpen] = useState(false);
  return (
    <main className="mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-[#0b0a14] select-none">
      <div className="relative min-h-0 flex-1">
        <PhaserHost />
        <Hud onMenu={onMenu} />
        <Banner />
        {aiming && <AimOverlay skill={aiming} onDone={() => setAiming(null)} />}
        {tasksOpen && <TasksPanel onClose={() => setTasksOpen(false)} />}
      </div>
      <section className="flex flex-col gap-2 border-t border-white/10 bg-[#0e0c1a] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-stretch gap-2" aria-label="Skills">
          <SkillBar aiming={aiming} onAim={setAiming} />
          <TasksButton onOpen={() => setTasksOpen(true)} />
        </div>
        <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Upgrades and watchmen">
          <UpgradeCards />
          <WatchmanCards />
        </nav>
      </section>
    </main>
  );
}
