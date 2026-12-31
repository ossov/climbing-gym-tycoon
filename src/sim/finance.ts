import type { DayBook, GameState, GymEvent } from '../shared/contract';
import { BALANCE } from './balance';
import { clockAt } from './clock';
import { dailyCost } from './rooms';

export function newBook(day: number): DayBook {
  return { day, admissions: 0, income: 0, resets: 0, operations: 0, sales: 0, building: 0, sends: 0 };
}

export function record(state: GameState, type: GymEvent['type'], text: string) {
  state.events.unshift({ id: ++state.eventId, type, tick: state.tick, text });
  if (state.events.length > 24) state.events.pop();
}

export function updateBook(state: GameState) {
  const { day, hour, minute } = clockAt(state.tick);
  if (day !== state.today.day) {
    state.history.unshift(state.today);
    state.history.length = Math.min(state.history.length, BALANCE.historyLimit);
    state.today = newBook(day);
  }
  if (hour === BALANCE.closesAtHour && !state.today.operations) {
    const cost = dailyCost(state);
    state.today.operations = cost;
    state.cash -= cost;
    record(state, 'spend', 'Closed for the night · $' + cost + ' operating costs');
  } else if (hour === BALANCE.opensAtHour && minute === 0) {
    record(state, 'notice', 'Doors open · day ' + day);
  }
}
