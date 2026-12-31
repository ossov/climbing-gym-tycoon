import type { GameState } from '../shared/contract';

/** Seeded random number in [0, 1). Its state lives in GameState so games replay identically. */
export function random(state: Pick<GameState,'rng'>): number {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Whole number from min to max, both included. */
export function randomInt(state: GameState, [min, max]: readonly [number, number]): number {
  return min + Math.floor(random(state) * (max - min + 1));
}

export function pick<T>(state: GameState, items: readonly T[]): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list');
  return items[Math.floor(random(state) * items.length)]!;
}
