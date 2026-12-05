import { SKILLS, SKILL_SLOTS } from '@/data/skills';
import { UPGRADES } from '@/data/upgrades';
import { FOCUSABLE, WATCHMEN } from '@/data/watchmen';
import type { Command, GameEvent, GameState } from '@/types/game';
import { fromDraft, toDraft } from './draft';
import { isUnlocked, triggerSkill } from './skills';
import { towerMaxHp, upgradeCost } from './stats';
import type { StepResult } from './step';
import { claimTask } from './tasks';

/** Apply a player command. Invalid or unaffordable commands are ignored (state unchanged). */
export function applyCommand(state: GameState, command: Command): StepResult {
  const none: StepResult = { state, events: [] };
  switch (command.type) {
    case 'buyUpgrade': {
      if (!(command.id in UPGRADES)) return none;
      const level = state.upgrades[command.id];
      const cost = upgradeCost(command.id, level);
      if (state.coins < cost) return none;
      const upgrades = { ...state.upgrades, [command.id]: level + 1 };
      // Ironwork also repairs by the amount of max HP it adds, so the purchase is felt at once.
      const gain = towerMaxHp(upgrades) - towerMaxHp(state.upgrades);
      const events: GameEvent[] = [{ type: 'upgradeBought', id: command.id, level: level + 1 }];
      return { state: { ...state, coins: state.coins - cost, upgrades, towerHp: state.towerHp + gain }, events };
    }
    case 'hireWatchman': {
      const def = WATCHMEN[command.kind];
      if (!def || state.watchmen.some((w) => w.kind === command.kind)) return none;
      if (state.wave < def.unlockWave || state.coins < def.hireCost) return none;
      const watchmen = [...state.watchmen, { id: state.nextId, kind: command.kind, stars: 1, cooldown: 0.5, shots: 0 }];
      return { state: { ...state, nextId: state.nextId + 1, coins: state.coins - def.hireCost, watchmen }, events: [{ type: 'watchmanHired', kind: command.kind }] };
    }
    case 'starWatchman': {
      const w = state.watchmen.find((x) => x.kind === command.kind);
      if (!w || w.stars >= 3) return none;
      const cost = WATCHMEN[w.kind].starCosts[w.stars - 1] ?? Infinity;
      if (state.coins < cost) return none;
      const watchmen = state.watchmen.map((x) => (x.id === w.id ? { ...x, stars: x.stars + 1 } : x));
      return { state: { ...state, coins: state.coins - cost, watchmen }, events: [{ type: 'watchmanStarred', kind: w.kind, stars: w.stars + 1 }] };
    }
    case 'useSkill': {
      const d = toDraft(state);
      if (!triggerSkill(d, command.id, command.x, command.y)) return none;
      const events = d.events;
      return { state: fromDraft(d), events };
    }
    case 'focusWatchman': {
      const w = state.watchmen.find((x) => x.kind === command.kind);
      if (!w || !FOCUSABLE.includes(w.kind)) return none;
      const target = command.enemyId === null ? undefined : state.enemies.find((e) => e.id === command.enemyId && e.hp > 0);
      if (command.enemyId !== null && !target) return none; // gone already: keep the current focus
      if (w.focus === target?.id) return none;
      const watchmen = state.watchmen.map((x) => {
        if (x.id !== w.id) return x;
        const { focus: _old, ...rest } = x;
        void _old;
        return target ? { ...rest, focus: target.id } : rest;
      });
      return { state: { ...state, watchmen }, events: [] };
    }
    case 'claimTask': {
      const paid = claimTask(state, command.id);
      if (!paid) return none;
      return { state: paid.state, events: [{ type: 'taskClaimed', id: command.id, reward: paid.reward }] };
    }
    case 'equipSkill': {
      if (command.slot < 0 || command.slot >= SKILL_SLOTS || !(command.id in SKILLS) || !isUnlocked(command.id, state.wave)) return none;
      const equipped = [...state.equipped];
      const from = equipped.indexOf(command.id);
      if (from === command.slot) return none;
      if (from !== -1) equipped[from] = equipped[command.slot] ?? null; // swap
      equipped[command.slot] = command.id;
      return { state: { ...state, equipped }, events: [] };
    }
  }
}
