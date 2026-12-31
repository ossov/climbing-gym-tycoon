import type { Command, GameState, GymLayout } from '../shared/contract';
import { refreshCrews } from './gymLife/crews';
import { BALANCE } from './balance';
import { TICKS_PER_MINUTE } from './clock';
import { updateCustomers } from './customers';
import { newBook, record, updateBook } from './finance';
import { buyHolds, holdsFor, STARTING_SPARES } from './holds';
import { buildRoom } from './rooms';
import { finishResets, initialRoutes, resetRoute } from './routes';

export function createGame(seed: number): GameState {
  return {
    tick: 0, rng: seed | 0, speed: 1, cash: BALANCE.startingCash, dayPassPrice: BALANCE.dayPassPrice,
    nextCustomerId: 1, customers: [], profiles: {}, routes: initialRoutes(), rooms: [], holds: holdsFor(initialRoutes(), STARTING_SPARES),
    today: newBook(1), history: [], events: [], eventId: 0, priceVersion: 0, clockVersion: 0,
  };
}

// A real played-through morning so the gym is already bustling on first load.
export function openingDay(layout: GymLayout, seed: number): GameState {
  const state = createGame(seed);
  for (let n = 0; n < BALANCE.openingMinutes * TICKS_PER_MINUTE; n++) tick(state, layout);
  return state;
}

export function applyCommand(state: GameState, layout: GymLayout, command: Command): string | null {
  const actor = command.playerId === 'p1' ? 'P1' : 'P2';
  switch (command.type) {
    case 'setSpeed':
      if (command.version !== undefined && state.clockVersion !== command.version) return 'Speed already changed.';
      if (![0, 1, 2, 4].includes(command.speed)) return 'Invalid speed.';
      state.speed = command.speed;
      state.clockVersion++;
      record(state, 'notice', actor + (command.speed ? ' set speed to ' + command.speed + '×' : ' paused the gym'));
      return null;
    case 'setDayPassPrice':
      if (command.version !== undefined && state.priceVersion !== command.version) return 'Price already changed. Try again.';
      if (!Number.isFinite(command.price)) return 'Invalid price.';
      state.dayPassPrice = Math.min(BALANCE.maxDayPassPrice, Math.max(0, Math.round(command.price)));
      state.priceVersion++;
      record(state, 'notice', actor + ' set day passes to $' + state.dayPassPrice);
      return null;
    case 'resetRoute':
      return resetRoute(state, command.routeId, command.version, command, actor);
    case 'buyHolds':
      return buyHolds(state, command.holds, actor);
    case 'buildRoom':
      return buildRoom(state, layout, command.room, actor);
    default:
      return 'Unknown command.';
  }
}

export function tick(state: GameState, layout: GymLayout): void {
  state.tick++;
  if (state.tick % TICKS_PER_MINUTE === 0) {
    const previous=state.today.day;
    updateBook(state);
    if(previous!==state.today.day)refreshCrews(state);
  }
  updateCustomers(state, layout);
  finishResets(state);
}
