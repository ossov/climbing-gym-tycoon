/** Every number that tunes the game lives here. */
export const BALANCE = {
  startingCash: 10_000,
  dayPassPrice: 20,
  maxDayPassPrice: 200,
  /** Day-pass price at which nobody visits any more. */
  priceNobodyPays: 60,
  arrivalsPerMinute: 0.37,
  attendance: {
    // Demand multipliers from opening through the last admission.
    weekdays: [0.64,0.61,0.55,0.56,0.8,0.66,0.56,0.65,0.85,1.42,1.75,1.65,1.16],
    weekends: [0.65,0.9,1.12,1.26,1.22,1.16,1.09,1.12,1.06,1.12,1.08,0.87,0.66],
    windowMinutes:25, usualChance:.82, exceptionChance:.085,
  },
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
  autoLowerTicks: {send: 43, miss: 30},
  climbsPerVisit: [2, 6],
  turns: {
    queueTicks: 228, maxGradeGap: 2.1, patience: .49, brushTicks: 23, brushEvery: 3,
    easyEffort: .21, hardEffort: .45, steepEffort: .07, recoveryPerTick: .0036,
    slowWalk: .14, slowClimb: .16, filmChance: .57, filmLeadTicks: 21,
  },
  social: {
    friendMeetings: 2, partnerMeetings: 4, partnerClimbs: 2,
    returnWithFriend: .45, restNearFriend: .85, meetSomeone: .39,
    watchFamiliar: .45, watchFriend: .78, sharedWallPreference: 2.4,
    nearbyMetres: 2.12, watchLeadTicks: 10, waitTicks: 65,
    chatTicks: 15, shortChatTicks: 30, longChatTicks: 45, quietTicks: 45,
    samePairPause: 180, soloChance: .085, soloTicks: 22, recentLines: 32,
  },
} as const;
