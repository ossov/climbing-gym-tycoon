import type { DayBook, GameState, GymEvent } from '../shared/contract';
import { BALANCE } from './balance';
import { clockAt } from './clock';

export function newBook(day: number): DayBook {
  return { day, admissions: 0, income: 0, resets: 0, operations: 0, sends: 0 };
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
    state.today.operations = BALANCE.dailyCost;
    state.cash -= BALANCE.dailyCost;
    record(state, 'spend', 'Closed for the night · $' + BALANCE.dailyCost + ' operating costs');
  } else if (hour === BALANCE.opensAtHour && minute === 0) {
    record(state, 'notice', 'Doors open · day ' + day);
  }
}
