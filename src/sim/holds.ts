import type { GameState, Route } from '../shared/contract';
import { HOLD_IDS, holdType, isHold, type HoldId } from '../shared/holds';
import { record } from './finance';

/** Sets on the walls, or paid for and waiting to go up. */
export const setsInUse = (routes: readonly Route[], id: HoldId) =>
  routes.filter(r => r.holds === id || r.pending?.holds === id).length;

export const freeSets = (state: Readonly<GameState>, id: HoldId) => state.holds[id] - setsInUse(state.routes, id);

/** One set for each of these routes, plus some basics in the storeroom when a gym opens. */
export function holdsFor(routes: readonly Route[], spare: Partial<Record<HoldId, number>> = {}) {
  return Object.fromEntries(HOLD_IDS.map(id => [id, setsInUse(routes, id) + (spare[id] ?? 0)])) as Record<HoldId, number>;
}
export const STARTING_SPARES = { jug: 1, edge: 1 };

export function buyHolds(state: GameState, id: HoldId, actor: string): string | null {
  if (!isHold(id)) return 'Unknown holds.';
  const { name, price } = holdType(id);
  if (state.cash < price) return 'Insufficient cash.';
  state.cash -= price;
  state.today.resets += price;
  state.holds[id]++;
  record(state, 'spend', actor + ' bought a set of ' + name.toLowerCase() + ' · $' + price);
  return null;
}
