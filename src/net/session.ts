import type { Command, GameState, GymLayout, PlayerId } from '../shared/contract';
import { TICKS_PER_SECOND } from '../sim/clock';
import { applyCommand, createGame, tick } from '../sim/game';

export interface GameSession {
  readonly state: Readonly<GameState>;
  readonly seat: PlayerId;
  readonly mode: 'solo' | 'shared';
  readonly connected: boolean;
  readonly peers: number;
  readonly warning: string;
  readonly saved: boolean;
  send(command: Command): Promise<string | null>;
  save(): Promise<boolean>;
  advance(realSeconds: number): void;
}

export function createLocalSession(layout: GymLayout, seed: number, state = createGame(seed),
  write: (s: GameState) => boolean = () => false): GameSession {
  let pendingTicks = 0;
  let saved = false;
  let warning = '';
  let saveElapsed = 0;
  function checkpoint() {
    saved = write(state);
    warning = saved ? '' : 'Unable to save on this device';
    saveElapsed = 0;
    return saved;
  }
  return {
    state, seat: 'p1', mode: 'solo', connected: true, peers: 1,
    get warning(){return warning;},
    get saved(){return saved;},
    async send(command) {
      const message = applyCommand(state, layout, command);
      if (!message) checkpoint();
      return message;
    },
    async save(){return checkpoint();},
    advance(realSeconds) {
      pendingTicks += Math.min(realSeconds, 0.25) * TICKS_PER_SECOND * state.speed;
      for (; pendingTicks >= 1; pendingTicks--) tick(state, layout);
      saveElapsed += realSeconds;
      if (saveElapsed >= 5 && state.speed) checkpoint();
    },
  };
}
