/** Every number that tunes the game lives here. */
export const BALANCE = {
  startingCash: 10_000,
  dayPassPrice: 20,
  maxDayPassPrice: 200,
  /** Day-pass price at which nobody visits any more. */
  priceNobodyPays: 60,
  arrivalsPerMinute: 0.37,
  maxCustomers: 30,
  opensAtHour: 8,
  lastEntryHour: 21,
  closesAtHour: 22,
  walkMetresPerTick: 0.18,
  dailyCost: 1860,
  resetCost: 135,
  historyLimit: 7,
  maxProfiles: 128,
  openingMinutes: 100,
  checkInMinutes: 2,
  climbMinutes: [7, 13],
  restMinutes: [3, 8],
  climbsPerVisit: [2, 6],
} as const;
