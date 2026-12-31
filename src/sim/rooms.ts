import type { Archetype, GameState, GymLayout, RoomId, Route } from '../shared/contract';
import type { HoldId } from '../shared/holds';
import { HOLD_COLOURS } from '../shared/palette';
import { BALANCE } from './balance';
import { record } from './finance';

interface RoomRules {
  name: string;
  about: string;
  price: number;
  /** Added to the daily operating cost. */
  upkeep: number;
  /** Extra visitors allowed inside at once. */
  capacity: number;
  /** Extra arrivals, as a share of the main hall's rate. */
  draw: number;
  /** Dollars added to the highest day-pass price anyone would pay. */
  appeal: number;
  /** Climbers this room attracts, and who prefer its routes. */
  favours: Archetype | null;
  requires: RoomId | null;
  /** Name, wall number, lane, grade, holds. A new room comes with these holds. */
  routes: [string, number, number, number, HoldId][];
}

export const ROOM_RULES: Record<RoomId, RoomRules> = {
  kids: {
    name: 'Kids’ corner', about: 'Low, colourful walls for first-timers.',
    price: 6_000, upkeep: 100, capacity: 6, draw: 0.15, appeal: 6, favours: 'Beginner', requires: null,
    routes: [['Duck Walk', 1, 0, 0, 'jug'], ['Bear Hug', 1, 1, 0, 'donut'], ['Monkey Business', 2, 0, 1, 'horn']],
  },
  cafe: {
    name: 'Café', about: 'Somewhere to rest. Visitors buy food and drinks.',
    price: 8_000, upkeep: 200, capacity: 5, draw: 0.1, appeal: 3, favours: 'Regular', requires: null, routes: [],
  },
  garden: {
    name: 'Boulder garden', about: 'A round island to climb from every side, big overhangs and long slabs.',
    price: 18_000, upkeep: 340, capacity: 18, draw: 0.5, appeal: 14, favours: 'Regular', requires: null,
    routes: [['Ivy League', 1, 0, 2, 'sidepull'], ['Lily Pad', 2, 0, 0, 'jug'], ['Desert Isle', 3, 0, 3, 'edge'],
      ['Castaway', 4, 0, 4, 'undercling'], ['Lagoon', 5, 0, 1, 'horn'], ['Driftwood', 6, 0, 3, 'pinch'],
      ['Message in a Bottle', 7, 0, 5, 'pocket'], ['Coconut', 8, 0, 2, 'donut'],
      ['Thorn', 9, 0, 6, 'pinch'], ['Undertow', 9, 1, 5, 'tufa'], ['Bat Hang', 10, 0, 7, 'volume'], ['Gravity Tax', 10, 1, 8, 'crimp'],
      ['Stepping Stones', 11, 0, 1, 'edge'], ['Moss', 11, 1, 3, 'sloper'], ['Tiptoe', 12, 0, 4, 'volume'], ['Slow Dance', 12, 1, 6, 'jib']],
  },
  training: {
    name: 'Training room', about: 'Hangboards, pull-up bars and weights. Training makes climbers stronger.',
    price: 15_000, upkeep: 180, capacity: 5, draw: 0.15, appeal: 12, favours: 'Gym bro', requires: 'comp',
    routes: [],
  },
  tower: {
    name: 'Rope tower', about: 'Tall lead, top rope and autobelay walls.',
    price: 20_000, upkeep: 360, capacity: 14, draw: 0.35, appeal: 18, favours: 'Veteran', requires: null,
    routes: [['Lighthouse', 1, 0, 1, 'jug'], ['Bell Rope', 1, 1, 3, 'edge'], ['Gargoyle', 2, 0, 6, 'tufa'], ['Spiral Stair', 3, 0, 2, 'horn'],
      ['Weather Vane', 3, 1, 4, 'pinch'], ['Belfry', 4, 0, 8, 'crimp']],
  },
  comp: {
    name: 'Competition wing', about: 'Big, dramatic walls and stands for the crowd.',
    price: 30_000, upkeep: 420, capacity: 10, draw: 0.3, appeal: 30, favours: 'Comp kid', requires: null,
    routes: [['Round One', 1, 0, 4, 'ball'], ['Podium', 2, 0, 8, 'dual'], ['Run and Jump', 3, 0, 5, 'ball'], ['Countback', 3, 1, 7, 'dual']],
  },
};
export const ROOM_IDS = Object.keys(ROOM_RULES) as RoomId[];

export function roomRoutes(id: RoomId): Route[] {
  return ROOM_RULES[id].routes.map(([name, wall, lane, grade, holds], i) => {
    const zoneId = id + '-' + wall;
    return {
      id: zoneId + ':' + lane, zoneId, name, lane, grade, holds, colour: HOLD_COLOURS[(i * 2 + id.length) % HOLD_COLOURS.length],
      revision: 0, attempts: 0, sends: 0, pending: null,
    };
  });
}

const sum = (state: Readonly<GameState>, key: 'upkeep' | 'capacity' | 'draw' | 'appeal') =>
  state.rooms.reduce((n, id) => n + ROOM_RULES[id][key], 0);
export const dailyCost = (state: Readonly<GameState>) => BALANCE.dailyCost + sum(state, 'upkeep');
export const visitorLimit = (state: Readonly<GameState>) => BALANCE.maxCustomers + sum(state, 'capacity');
export const arrivalRate = (state: Readonly<GameState>) => BALANCE.arrivalsPerMinute * (1 + sum(state, 'draw'));

/** Day-pass price at which nobody visits any more. */
export const topPrice = (state: Readonly<GameState>) => BALANCE.priceNobodyPays + sum(state, 'appeal');
/** Paying less than this pleases visitors; paying more annoys them. */
export const fairPrice = (state: Readonly<GameState>) => Math.round(topPrice(state) / 3);

/** Why a room can't be built right now, or null when it can. */
export function buildProblem(state: Readonly<GameState>, id: RoomId): string | null {
  if (!ROOM_IDS.includes(id)) return 'Unknown room.';
  const { name, price, requires } = ROOM_RULES[id];
  if (state.rooms.includes(id)) return name + ' is already open.';
  if (requires && !state.rooms.includes(requires)) return 'Build the ' + ROOM_RULES[requires].name + ' first.';
  if (state.cash < price) return 'Insufficient cash.';
  return null;
}

export function buildRoom(state: GameState, layout: GymLayout, id: RoomId, actor: string): string | null {
  const problem = buildProblem(state, id);
  if (problem) return problem;
  if (!layout.rooms.some(r => r.id === id)) return 'This room is not in the floor plan.';
  const { name, price } = ROOM_RULES[id];
  state.cash -= price;
  state.today.building += price;
  state.rooms.push(id);
  const routes = roomRoutes(id);
  state.routes.push(...routes);
  for (const r of routes) state.holds[r.holds]++;
  record(state, 'spend', actor + ' opened the ' + name + ' · $' + price.toLocaleString('en-US'));
  return null;
}
