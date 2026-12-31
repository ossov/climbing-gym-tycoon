import type { Customer, GameState, GymLayout, Zone } from '../shared/contract';
import { BALANCE } from './balance';
import { clockAt, TICKS_PER_MINUTE } from './clock';
import { pick, random, randomInt } from './random';

const NAMES = ['Alex', 'Bo', 'Casey', 'Dani', 'Eli', 'Frankie', 'Gray', 'Harper', 'Indy', 'Jules', 'Kai', 'Lou'];

export function updateCustomers(state: GameState, layout: GymLayout): void {
  const { hour } = clockAt(state.tick);
  const closed = hour >= BALANCE.closesAtHour || hour < BALANCE.opensAtHour;

  if (!closed && hour < BALANCE.lastEntryHour) maybeArrive(state, layout);

  state.customers = state.customers.filter((customer) => {
    if (closed && customer.zoneId !== null) leave(customer, layout);
    if (customer.activity === 'walking') {
      if (!walk(customer)) return true;
      if (customer.zoneId === null) return false; // reached the exit
      startActivity(state, layout, customer);
    } else if (--customer.ticksLeft <= 0) {
      finishActivity(state, layout, customer);
    }
    return true;
  });
}

function maybeArrive(state: GameState, layout: GymLayout): void {
  const demand = Math.max(0, 1 - state.dayPassPrice / BALANCE.priceNobodyPays);
  const arrives = random(state) < (BALANCE.arrivalsPerMinute / TICKS_PER_MINUTE) * demand;
  if (!arrives || state.customers.length >= BALANCE.maxCustomers) return;

  const customer: Customer = {
    id: state.nextCustomerId++,
    name: pick(state, NAMES),
    position: { ...layout.entrance },
    destination: { ...layout.entrance },
    zoneId: null,
    activity: 'walking',
    ticksLeft: 0,
    climbsLeft: randomInt(state, BALANCE.climbsPerVisit),
  };
  goToZone(state, layout, customer, 'reception');
  state.customers.push(customer);
}

function goToZone(state: GameState, layout: GymLayout, customer: Customer, kind: Zone['kind']): void {
  const zone = pick(state, layout.zones.filter((z) => z.kind === kind));
  customer.zoneId = zone.id;
  customer.destination = { ...pick(state, zone.spots) };
  customer.activity = 'walking';
}

function leave(customer: Customer, layout: GymLayout): void {
  customer.zoneId = null;
  customer.destination = { ...layout.entrance };
  customer.activity = 'walking';
}

/** Moves one step in a straight line. Returns true on arrival. */
function walk({ position, destination }: Customer): boolean {
  const dx = destination.x - position.x;
  const dz = destination.z - position.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance <= BALANCE.walkMetresPerTick) {
    position.x = destination.x;
    position.z = destination.z;
    return true;
  }
  position.x += (dx / distance) * BALANCE.walkMetresPerTick;
  position.z += (dz / distance) * BALANCE.walkMetresPerTick;
  return false;
}

function startActivity(state: GameState, layout: GymLayout, customer: Customer): void {
  const zone = layout.zones.find((z) => z.id === customer.zoneId);
  if (!zone) throw new Error(`Unknown zone: ${customer.zoneId}`);
  let minutes: number;
  if (zone.kind === 'reception') {
    customer.activity = 'checkingIn';
    minutes = BALANCE.checkInMinutes;
  } else if (zone.kind === 'wall') {
    customer.activity = 'climbing';
    minutes = randomInt(state, BALANCE.climbMinutes);
  } else {
    customer.activity = 'resting';
    minutes = randomInt(state, BALANCE.restMinutes);
  }
  customer.ticksLeft = minutes * TICKS_PER_MINUTE;
}

function finishActivity(state: GameState, layout: GymLayout, customer: Customer): void {
  if (customer.activity === 'checkingIn') {
    state.cash += state.dayPassPrice;
    goToZone(state, layout, customer, 'wall');
  } else if (customer.activity === 'climbing') {
    customer.climbsLeft--;
    if (customer.climbsLeft > 0) goToZone(state, layout, customer, 'rest');
    else leave(customer, layout);
  } else {
    goToZone(state, layout, customer, 'wall');
  }
}
