import { describe, expect, it } from 'vitest';
import { createLocalSession } from '../src/net/session';
import type { GameState } from '../src/shared/contract';
import { BALANCE } from '../src/sim/balance';
import { clockAt, TICKS_PER_MINUTE } from '../src/sim/clock';
import { applyCommand, createGame, tick } from '../src/sim/game';
import { GYM_LAYOUT } from '../src/world/layout';

function run(state: GameState, minutes: number): GameState {
  for (let i = 0; i < minutes * TICKS_PER_MINUTE; i++) tick(state, GYM_LAYOUT);
  return state;
}

describe('simulation', () => {
  it('replays identically from the same seed', () => {
    expect(run(createGame(7), 300)).toEqual(run(createGame(7), 300));
  });

  it('continues identically after a JSON round trip, so it can be saved or sent', () => {
    const original = run(createGame(7), 120);
    const copy = JSON.parse(JSON.stringify(original)) as GameState;
    expect(run(copy, 120)).toEqual(run(original, 120));
  });

  it('earns day-pass money while open and empties after closing', () => {
    const state = run(createGame(7), 300);
    expect(state.cash).toBeGreaterThan(BALANCE.startingCash);
    expect(state.customers.length).toBeGreaterThan(0);
    run(state, 10 * 60); // 23:00
    expect(clockAt(state.tick)).toEqual({ day: 1, hour: 23, minute: 0 });
    expect(state.customers).toEqual([]);
  });

  it('gets no visitors when the price is too high', () => {
    const state = createGame(7);
    applyCommand(state,GYM_LAYOUT,{ type: 'setDayPassPrice', playerId: 'p1', price: BALANCE.priceNobodyPays });
    expect(run(state, 300).nextCustomerId).toBe(1);
  });

  it('stops while paused and still accepts commands', () => {
    const session = createLocalSession(GYM_LAYOUT, 7);
    session.send({ type: 'setSpeed', playerId: 'p2', speed: 0 });
    session.advance(0.2);
    expect(session.state.tick).toBe(0);
    session.send({ type: 'setSpeed', playerId: 'p2', speed: 4 });
    session.advance(0.2);
    expect(session.state.tick).toBe(8);
  });
});
