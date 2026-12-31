import { zonesOf, type Activity, type Archetype, type Customer, type GameState, type GymLayout, type Profile, type Route,
  type Vec2 } from '../shared/contract';
import { holdType } from '../shared/holds';
import { BALANCE } from './balance';
import { clockAt, TICKS_PER_MINUTE } from './clock';
import { pick, random, randomInt } from './random';
import { record } from './finance';
import { arrivalRate, fairPrice, ROOM_IDS, ROOM_RULES, topPrice, visitorLimit } from './rooms';
import { pathThrough } from './walking';

const NAMES = ['Alex', 'Bo', 'Casey', 'Dani', 'Eli', 'Frankie', 'Gray', 'Harper', 'Indy', 'Jules', 'Kai', 'Lou',
  'Sylvie', 'Uri', 'Ada', 'Ash', 'Kat', 'Finn', 'Bea', 'Tess', 'Parker', 'Nico', 'Anya', 'Cleo',
  'Maya', 'Owen', 'Kit', 'Rei', 'Dev', 'Zara', 'Sam', 'Noah', 'Cal', 'Quinn', 'Thea', 'Rafi'];
const TYPES: Archetype[] = ['Beginner', 'Gym bro', 'Comp kid', 'Regular', 'Veteran'];
const VOICE: Record<Archetype, string[]> = {
  'Beginner': ['Is that one a jug?', 'Watch my feet…', 'Do I start here?', 'These shoes are tight.'],
  'Gym bro': ['One more pull-up.', 'Socks stay on.', 'Campus the start?', 'That counts as cardio.'],
  'Comp kid': ['Flash it?', 'Double paddle!', 'The swing is wild.', 'Run that back!'],
  'Regular': ['Back for my project.', 'Love this new set.', 'See you Thursday?', 'One more go.'],
  'Veteran': ['Quiet feet.', 'Try a drop knee.', 'Trust the smear.', 'Rest the fingers.'],
};

function speak(s: GameState, c: Customer, line: string) {
  c.speech = line;
  c.speechUntil = s.tick + 38;
}

function mood(p: Profile, delta: number) {
  p.satisfaction = Math.max(0, Math.min(100, p.satisfaction + delta));
}

/** Every kind of climber is equally likely until a room attracts more of one. */
function newArchetype(s: GameState): number {
  const weights = TYPES.map(kind => 1 + 0.75 * s.rooms.filter(id => ROOM_RULES[id].favours === kind).length);
  let roll = random(s) * weights.reduce((a, b) => a + b, 0);
  const index = weights.findIndex(w => (roll -= w) < 0);
  return index < 0 ? TYPES.length - 1 : index;
}

/** Whether a wall is in a room built for this kind of climber. */
const favourite = (kind: Archetype, zoneId: string) =>
  ROOM_IDS.some(id => zoneId.startsWith(id + '-') && ROOM_RULES[id].favours === kind);

/** How much a route's holds appeal: loved by this kind of climber, and right for its grade. */
function holdAppeal(kind: Archetype, { holds, grade }: Route) {
  const { favours, grades: [easiest, hardest] } = holdType(holds);
  return (favours === kind ? BALANCE.holdLove : 0) - (grade < easiest || grade > hardest ? BALANCE.holdMismatch : 0);
}

function chooseProfile(s: GameState): Profile | undefined {
  const active = new Set(s.customers.map(c => c.id));
  const all = Object.values(s.profiles);
  const free = all.filter(p => !active.has(p.id));
  const returning = free.filter(p => s.tick - p.lastVisit > 120 * TICKS_PER_MINUTE);
  if (returning.length && random(s) < 0.68) {
    const candidates = [pick(s, returning), pick(s, returning)];
    return candidates.sort((a, b) => b.satisfaction - a.satisfaction)[0];
  }
  if (all.length >= BALANCE.maxProfiles) return free.length ? pick(s, free) : undefined;
  const id = s.nextCustomerId++;
  const index = newArchetype(s);
  const first = NAMES[(id * 13) % NAMES.length];
  const name = first + ' ' + String.fromCharCode(65 + (Math.floor(id / NAMES.length) * 7 + id) % 26) + '.';
  return s.profiles[id] = {
    id, name, kind: TYPES[index], look: randomInt(s, [1, 99999]), visits: 0,
    skill: [0.6, 2, 5.4, 3.4, 4.7][index] + random(s) * 1.4, sends: 0,
    satisfaction: 76, project: null, lastVisit: 0,
  };
}

function go(c: Customer, zoneId: string | null, destination: Vec2) {
  c.zoneId = zoneId;
  c.destination = { ...destination };
  delete c.waypoints;
  c.direction = { x: destination.x - c.position.x, z: destination.z - c.position.z };
  c.activity = 'walking';
  c.duration = c.ticksLeft = 0;
  c.routeId = null;
}

function act(c: Customer, activity: Activity, ticks: number) {
  c.activity = activity;
  c.duration = c.ticksLeft = ticks;
}

function idleSpot(s: GameState, layout: GymLayout, kind: 'rest' | 'reception' | 'training') {
  const occupied = (spot: Vec2) => s.customers.some(c => c.destination.x === spot.x && c.destination.z === spot.z);
  const spots = zonesOf(layout, s.rooms).filter(z => z.kind === kind).flatMap(z =>
    z.spots.filter(p => !occupied(p)).map(p => ({ id: z.id, point: p })));
  return spots.length ? pick(s, spots) : null;
}

function arrive(s: GameState, layout: GymLayout) {
  const demand = Math.max(0, 1 - s.dayPassPrice / topPrice(s));
  if (s.customers.length >= visitorLimit(s) || random(s) >= arrivalRate(s) / TICKS_PER_MINUTE * demand) return;
  const desk = idleSpot(s, layout, 'reception');
  if (!desk) return;
  const p = chooseProfile(s);
  if (!p) return;
  p.visits++;
  p.lastVisit = s.tick;
  const c: Customer = {
    id: p.id, name: p.name, position: { ...layout.entrance }, destination: { ...desk.point },
    zoneId: desk.id, activity: 'walking', ticksLeft: 0, duration: 0, climbsLeft: randomInt(s, BALANCE.climbsPerVisit),
    routeId: null, direction: { x: 0, z: -1 }, paidPrice: s.dayPassPrice, completes: false, speech: '', speechUntil: 0,
  };
  go(c, desk.id, desk.point);
  if (p.visits > 1) speak(s, c, p.project ? 'Back for revenge!' : 'Hey, it’s me again!');
  s.customers.push(c);
}

function rest(s: GameState, layout: GymLayout, c: Customer) {
  const spot = idleSpot(s, layout, 'rest');
  if (spot) go(c, spot.id, spot.point);
  else {
    // A free patch of floor alongside the mats, never on a route.
    go(c, 'rail', { x: -5.3 + (c.id % 9) * 1.1, z: -2.4 + (c.id % 3) * 0.55 });
  }
}

/** Head for a free training station. False when there is none. */
function train(s: GameState, layout: GymLayout, c: Customer): boolean {
  const spot = idleSpot(s, layout, 'training');
  if (spot) go(c, spot.id, spot.point);
  return spot !== null;
}

function chooseRoute(s: GameState, layout: GymLayout, c: Customer) {
  const p = s.profiles[c.id];
  if (s.rooms.includes('training')) {
    const odds = ROOM_RULES.training.favours === p.kind ? BALANCE.trainOddsKeen : BALANCE.trainOdds;
    if (random(s) < odds && train(s, layout, c)) return;
  }
  let best: Route | undefined;
  let score = -Infinity;
  for (const r of s.routes) {
    if (r.pending || s.customers.some(other => other.routeId === r.id)) continue;
    const preference = (r.id === p.project ? 1.8 : 0) + ((p.kind === 'Comp kid' && r.zoneId === 'cave') || favourite(p.kind, r.zoneId) ? 0.7 : 0);
    const value = random(s) * 3.5 - Math.abs(r.grade - p.skill) * 0.56 + preference + holdAppeal(p.kind, r) - Math.min(2, r.attempts * 0.025);
    if (value > score) { best = r; score = value; }
  }
  if (!best) {
    if (train(s, layout, c)) return;
    speak(s, c, 'Busy today!');
    mood(p, -3);
    return rest(s, layout, c);
  }
  const wall = zonesOf(layout, s.rooms).find(z => z.id === best.zoneId)!;
  go(c, wall.id, wall.spots[best.lane]);
  c.routeId = best.id;
}

function reach(s: GameState, layout: GymLayout, c: Customer) {
  const p = s.profiles[c.id];
  const zone = zonesOf(layout, s.rooms).find(z => z.id === c.zoneId);
  if (c.zoneId === 'desk') {
    act(c, 'checkingIn', BALANCE.checkInMinutes * TICKS_PER_MINUTE);
    c.direction = { x: 0, z: -1 };
  } else if (c.routeId) {
    const r = s.routes.find(route => route.id === c.routeId)!;
    const odds = Math.max(0.1, Math.min(0.97, 0.61 + (p.skill - r.grade) * 0.16));
    c.completes = random(s) < odds;
    act(c, 'climbing', randomInt(s, BALANCE.climbMinutes) * TICKS_PER_MINUTE);
    r.attempts++;
    if (random(s) < 0.27) speak(s, c, pick(s, VOICE[p.kind]));
  } else if (zone?.kind === 'training') {
    act(c, 'training', randomInt(s, BALANCE.trainMinutes) * TICKS_PER_MINUTE);
    c.direction = { x: Math.sin(zone.turn ?? 0), z: Math.cos(zone.turn ?? 0) };
    if (random(s) < 0.3) speak(s, c, pick(s, ['Last set!', 'Three more…', 'Light weight!', 'Is this helping?']));
  } else {
    act(c, 'resting', randomInt(s, BALANCE.restMinutes) * TICKS_PER_MINUTE);
    c.direction = { x: -1, z: -0.1 };
    if (random(s) < 0.35) speak(s, c, pick(s, VOICE[p.kind]));
  }
}

function finish(s: GameState, layout: GymLayout, c: Customer) {
  const p = s.profiles[c.id];
  if (c.activity === 'checkingIn') {
    s.cash += c.paidPrice;
    s.today.admissions++;
    s.today.income += c.paidPrice;
    mood(p, Math.round((fairPrice(s) - c.paidPrice) / 4));
    record(s, 'income', c.name + ' checked in · +$' + c.paidPrice);
    chooseRoute(s, layout, c);
  } else if (c.activity === 'climbing') {
    const r = s.routes.find(route => route.id === c.routeId)!;
    c.climbsLeft--;
    if (c.completes) {
      const first = p.sends === 0;
      const project = p.project === r.id;
      p.sends++;
      r.sends++;
      s.today.sends++;
      if (project) p.project = null;
      mood(p, (project ? 9 : 3) + (holdType(r.holds).favours === p.kind ? 1 : 0));
      if (project || first || random(s) < 0.28) speak(s, c, project ? 'Finally sent it!' : first ? 'My first send!' : 'Yes!');
      record(s, 'send', c.name + ' sent ' + r.name);
      act(c, 'celebrating', 18);
    } else {
      p.project = r.id;
      mood(p, r.grade > p.skill + 2 ? -6 : -1);
      if (random(s) < 0.4) speak(s, c, pick(s, ['So close!', 'Foot slipped…', 'One more try.', 'That crux!']));
      act(c, 'landing', 12);
    }
    p.skill = Math.min(8, p.skill + (r.grade >= p.skill - 1 ? 0.08 : 0.02));
  } else if (c.activity === 'resting') {
    if (c.zoneId === 'cafe-rest' && random(s) < BALANCE.cafeOdds) {
      const spent = randomInt(s, BALANCE.cafeSpend);
      s.cash += spent;
      s.today.sales += spent;
      mood(p, 2);
    }
    chooseRoute(s, layout, c);
  } else if (c.activity === 'training') {
    // A session counts towards the visit, like a climb.
    c.climbsLeft--;
    p.skill = Math.min(8, p.skill + 0.06);
    mood(p, 1);
    if (c.climbsLeft === 0) go(c, null, layout.entrance);
    else rest(s, layout, c);
  } else if (c.climbsLeft === 0) {
    go(c, null, layout.entrance);
  } else rest(s, layout, c);
}

export function updateCustomers(s: GameState, layout: GymLayout): void {
  const { hour } = clockAt(s.tick);
  const closed = hour >= BALANCE.closesAtHour || hour < BALANCE.opensAtHour;
  if (!closed && hour < BALANCE.lastEntryHour) arrive(s, layout);
  s.customers = s.customers.filter(c => {
    if (closed && c.zoneId !== null) go(c, null, layout.entrance);
    if (c.activity === 'walking') {
      c.waypoints ??= pathThrough(c.position, c.destination, layout);
      const next = c.waypoints[0] ?? c.destination;
      const dx = next.x - c.position.x, dz = next.z - c.position.z;
      c.direction.x = dx;
      c.direction.z = dz;
      const d = Math.hypot(dx, dz);
      const step = BALANCE.walkMetresPerTick * (0.86 + (c.id % 5) * 0.07);
      if (d > step) {
        c.position.x += dx * step / d;
        c.position.z += dz * step / d;
      } else {
        c.position = { ...next };
        if (c.waypoints.length) { c.waypoints.shift(); return true; }
        if (c.zoneId === null) return false;
        reach(s, layout, c);
      }
    } else if (--c.ticksLeft <= 0) finish(s, layout, c);
    return true;
  });
}
