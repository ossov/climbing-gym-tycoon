/** Every number that tunes the game lives here. */
export const BALANCE = {
  startingCash: 10_000,
  dayPassPrice: 20,
  maxDayPassPrice: 200,
  /** Day-pass price at which nobody visits any more. */
  priceNobodyPays: 60,
  arrivalsPerMinute: 0.3,
  maxCustomers: 30,
  opensAtHour: 8,
  lastEntryHour: 21,
  closesAtHour: 22,
  walkMetresPerTick: 0.15,
  checkInMinutes: 2,
  climbMinutes: [4, 9],
  restMinutes: [3, 8],
  climbsPerVisit: [2, 6],
} as const;
