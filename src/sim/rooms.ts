import type { Archetype, GameState, GymLayout, RoomId, Route } from '../shared/contract';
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
  /** Name, wall number, lane, grade. */
  routes: [string, number, number, number][];
}

export const ROOM_RULES: Record<RoomId, RoomRules> = {
  kids: {
    name: 'Kids’ corner', about: 'Low, colourful walls for first-timers.',
    price: 6_000, upkeep: 100, capacity: 6, draw: 0.15, appeal: 6, favours: 'Beginner', requires: null,
    routes: [['Duck Walk', 1, 0, 0], ['Bear Hug', 1, 1, 0], ['Monkey Business', 2, 0, 1]],
  },
  cafe: {
    name: 'Café', about: 'Somewhere to rest. Visitors buy food and drinks.',
    price: 8_000, upkeep: 200, capacity: 5, draw: 0.1, appeal: 3, favours: 'Regular', requires: null, routes: [],
  },
  garden: {
    name: 'Boulder garden', about: 'Angled walls around a free-standing boulder.',
    price: 12_000, upkeep: 220, capacity: 14, draw: 0.35, appeal: 9, favours: 'Regular', requires: null,
    routes: [['Ivy League', 1, 0, 2], ['Thorn', 2, 0, 5], ['Lily Pad', 3, 0, 1], ['Stepping Stones', 3, 1, 3],
      ['Desert Isle', 4, 0, 3], ['Castaway', 5, 0, 4]],
  },
  training: {
    name: 'Training room', about: 'Steep boards and weights for strong climbers.',
    price: 15_000, upkeep: 180, capacity: 5, draw: 0.15, appeal: 12, favours: 'Gym bro', requires: 'comp',
    routes: [['Max Hang', 1, 0, 6], ['One Rep', 2, 0, 7]],
  },
  tower: {
    name: 'Rope tower', about: 'Tall lead, top rope and autobelay walls.',
    price: 20_000, upkeep: 360, capacity: 14, draw: 0.35, appeal: 18, favours: 'Veteran', requires: null,
    routes: [['Lighthouse', 1, 0, 1], ['Bell Rope', 1, 1, 3], ['Gargoyle', 2, 0, 6], ['Spiral Stair', 3, 0, 2],
      ['Weather Vane', 3, 1, 4], ['Belfry', 4, 0, 8]],
  },
  comp: {
    name: 'Competition wing', about: 'Big, dramatic walls and stands for the crowd.',
    price: 30_000, upkeep: 420, capacity: 10, draw: 0.3, appeal: 30, favours: 'Comp kid', requires: null,
    routes: [['Round One', 1, 0, 4], ['Podium', 2, 0, 8], ['Run and Jump', 3, 0, 5], ['Countback', 3, 1, 7]],
  },
};
export const ROOM_IDS = Object.keys(ROOM_RULES) as RoomId[];

export function roomRoutes(id: RoomId): Route[] {
  return ROOM_RULES[id].routes.map(([name, wall, lane, grade], i) => {
    const zoneId = id + '-' + wall;
    return {
      id: zoneId + ':' + lane, zoneId, name, lane, grade, colour: HOLD_COLOURS[(i * 2 + id.length) % HOLD_COLOURS.length],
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
  state.routes.push(...roomRoutes(id));
  record(state, 'spend', actor + ' opened the ' + name + ' · $' + price.toLocaleString('en-US'));
  return null;
}
