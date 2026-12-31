import type { Command, GameState, GymLayout } from '../shared/contract';
import { BALANCE } from './balance';
import { updateCustomers } from './customers';

export function createGame(seed: number): GameState {
  return {
    tick: 0,
    rng: seed | 0,
    speed: 1,
    cash: BALANCE.startingCash,
    dayPassPrice: BALANCE.dayPassPrice,
    nextCustomerId: 1,
    customers: [],
  };
}

export function applyCommand(state: GameState, command: Command): void {
  switch (command.type) {
    case 'setSpeed':
      state.speed = command.speed;
      break;
    case 'setDayPassPrice':
      if (!Number.isFinite(command.price)) return;
      state.dayPassPrice = Math.min(BALANCE.maxDayPassPrice, Math.max(0, Math.round(command.price)));
      break;
  }
}

/** Advances the game by one fixed step. */
export function tick(state: GameState, layout: GymLayout): void {
  state.tick++;
  updateCustomers(state, layout);
}
