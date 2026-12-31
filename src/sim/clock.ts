import { BALANCE } from './balance';

/** At 1x speed, ten ticks run per real second, so one real second is one game minute. */
export const TICKS_PER_SECOND = 10;
export const TICKS_PER_MINUTE = 10;

/** Tick 0 is opening time on day 1. */
export function clockAt(tick: number): { day: number; hour: number; minute: number } {
  const total = BALANCE.opensAtHour * 60 + Math.floor(tick / TICKS_PER_MINUTE);
  return {
    day: Math.floor(total / 1440) + 1,
    hour: Math.floor((total % 1440) / 60),
    minute: total % 60,
  };
}
