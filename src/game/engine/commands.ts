import { UPGRADES } from '@/data/upgrades';
import type { Command, GameEvent, GameState } from '@/types/game';
import { towerMaxHp, upgradeCost } from './stats';
import type { StepResult } from './step';

/** Apply a player command. Unaffordable or unknown commands are ignored (state unchanged). */
export function applyCommand(state: GameState, command: Command): StepResult {
  switch (command.type) {
    case 'buyUpgrade': {
      if (!(command.id in UPGRADES)) return { state, events: [] };
      const level = state.upgrades[command.id];
      const cost = upgradeCost(command.id, level);
      if (state.coins < cost) return { state, events: [] };
      const upgrades = { ...state.upgrades, [command.id]: level + 1 };
      // Ironwork also repairs by the amount of max HP it adds, so the purchase is felt at once.
      const gain = towerMaxHp(upgrades) - towerMaxHp(state.upgrades);
      const events: GameEvent[] = [{ type: 'upgradeBought', id: command.id, level: level + 1 }];
      return { state: { ...state, coins: state.coins - cost, upgrades, towerHp: state.towerHp + gain }, events };
    }
  }
}
