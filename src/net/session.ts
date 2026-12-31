import type { Command, GameState, GymLayout } from '../shared/contract';
import { TICKS_PER_SECOND } from '../sim/clock';
import { applyCommand, createGame, tick } from '../sim/game';

/** What the UI and world talk to. An online session will implement this same interface. */
export interface GameSession {
  readonly state: Readonly<GameState>;
  send(command: Command): void;
  advance(realSeconds: number): void;
}

/** Runs the whole game in this browser. */
export function createLocalSession(layout: GymLayout, seed: number): GameSession {
  const state = createGame(seed);
  let pendingTicks = 0;
  return {
    state,
    send: (command) => applyCommand(state, command),
    advance(realSeconds) {
      // Cap long gaps, such as a background tab, so the game doesn't race to catch up.
      pendingTicks += Math.min(realSeconds, 0.25) * TICKS_PER_SECOND * state.speed;
      for (; pendingTicks >= 1; pendingTicks--) tick(state, layout);
    },
  };
}
