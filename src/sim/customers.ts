import type { Activity, Archetype, Customer, GameState, GymLayout, Profile, Route, Vec2 } from '../shared/contract';
import { BALANCE } from './balance';
import { clockAt, TICKS_PER_MINUTE } from './clock';
import { pick, random, randomInt } from './random';
import { record } from './finance';
import { pathAround } from './walking';
import { afterClimb, oneLiner, updateTalk } from './dialogue';
import { exertion, inLine, waitForRoute } from './turns';
import { demandAt, noteArrival, scheduledGuest } from './attendance';
import { bond, company, distance, nextInLine, rememberAttempt, returningFriend, watchSpot, witness } from './relationships';

const NAMES = ['Alex', 'Bo', 'Casey', 'Dani', 'Eli', 'Frankie', 'Gray', 'Harper', 'Indy', 'Jules', 'Kai', 'Lou',
  'Sylvie', 'Uri', 'Ada', 'Ash', 'Kat', 'Finn', 'Bea', 'Tess', 'Parker', 'Nico', 'Anya', 'Cleo',
  'Maya', 'Owen', 'Kit', 'Rei', 'Dev', 'Zara', 'Sam', 'Noah', 'Cal', 'Quinn', 'Thea', 'Rafi'];
const TYPES: Archetype[] = ['Beginner', 'Gym bro', 'Comp kid', 'Regular', 'Veteran'];
function mood(p: Profile, delta: number) {
  p.satisfaction = Math.max(0, Math.min(100, p.satisfaction + delta));
}

function chooseProfile(s: GameState): Profile | undefined {
  const active = new Set(s.customers.map(c => c.id));
  const all = Object.values(s.profiles);
  const available=all.filter(p=>!active.has(p.id));
  const expected=scheduledGuest(s,available);
  if(expected)return expected;
  const free=available.filter(p=>!p.routine);
  const returning = free.filter(p => s.tick - p.lastVisit > 120 * TICKS_PER_MINUTE);
  if (returning.length && random(s) < 0.68) {
    const friend = returningFriend(s, returning);
    if (friend) return friend;
    const candidates = [pick(s, returning), pick(s, returning)];
    return candidates.sort((a, b) => b.satisfaction - a.satisfaction)[0];
  }
  if (all.length >= BALANCE.maxProfiles) return free.length ? pick(s, free) : undefined;
  const id = s.nextCustomerId++;
  const index = randomInt(s, [0, TYPES.length - 1]);
  const first = NAMES[(id * 13) % NAMES.length];
  const name = first + ' ' + String.fromCharCode(65 + (Math.floor(id / NAMES.length) * 7 + id) % 26) + '.';
  return s.profiles[id] = {
    id, name, kind: TYPES[index], look: randomInt(s, [1, 99999]), visits: 0,
    skill: [0.6, 2, 5.4, 3.4, 4.7][index] + random(s) * 1.4, sends: 0,
    satisfaction: 76, project: null, lastVisit: 0,
  };
}

function go(c: Customer, zoneId: string | null, destination: Vec2) {
  c.speech='';c.speechUntil=0;
  c.zoneId = zoneId;
  c.destination = { ...destination };
  delete c.waypoints;
  delete c.sideline;
  delete c.waiting;
  delete c.brushing;
  c.direction = { x: destination.x - c.position.x, z: destination.z - c.position.z };
  c.activity = 'walking';
  c.duration = c.ticksLeft = 0;
  c.routeId = null;
}

function act(c: Customer, activity: Activity, ticks: number) {
  c.speech='';c.speechUntil=0;
  c.activity = activity;
  c.duration = c.ticksLeft = ticks;
}

function idleSpot(s: GameState, layout: GymLayout, kind: 'rest' | 'reception', guest?: Customer) {
  const occupied = (spot: Vec2) => s.customers.some(c => c.destination.x === spot.x && c.destination.z === spot.z);
  const spots = layout.zones.filter(z => z.kind === kind).flatMap(z =>
    z.spots.filter(p => !occupied(p)).map(p => ({ id: z.id, point: p })));
  if (!spots.length) return null;
  return (guest && company(s, guest, spots)) ?? pick(s, spots);
}

function arrive(s: GameState, layout: GymLayout) {
  const {day,hour}=clockAt(s.tick);
  const demand = Math.max(0, 1 - s.dayPassPrice / BALANCE.priceNobodyPays)*demandAt(day,hour);
  if (s.customers.length >= BALANCE.maxCustomers || random(s) >= BALANCE.arrivalsPerMinute / TICKS_PER_MINUTE * demand) return;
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
  noteArrival(s,p,c);
  if (p.visits > 1) oneLiner(s, c, 'arrive');
  s.customers.push(c);
}

function rest(s: GameState, layout: GymLayout, c: Customer) {
  const spot = idleSpot(s, layout, 'rest', c);
  if (spot) go(c, spot.id, spot.point);
  else {
    // A free patch of floor alongside the mats, never on a route.
    go(c, 'rail', { x: -5.3 + (c.id % 9) * 1.1, z: -2.4 + (c.id % 3) * 0.55 });
  }
}

function takeTurn(layout:GymLayout,c:Customer,r:Route){
  const wall=layout.zones.find(z=>z.id===r.zoneId)!;
  go(c,wall.id,wall.spots[r.lane]);
  c.routeId=r.id;
}

function chooseRoute(s: GameState, layout: GymLayout, c: Customer) {
  const p = s.profiles[c.id];
  const partner = watchSpot(s, layout, c);
  if (partner) {
    const { g, r, spot } = partner;
    go(c, r.zoneId, spot.watch);
    c.sideline = { partner: g.id, role: 'watch', route: r.id, revision: r.revision };
    return;
  }
  let best: Route | undefined;
  let score = -Infinity;
  for (const r of s.routes) {
    if (r.pending || s.customers.some(other => other.routeId === r.id)) continue;
    const next = nextInLine(s, r) ?? inLine(s, r)[0];
    if (next && next !== c) continue;
    const nearFriend = s.customers.some(g => g !== c && g.routeId && g.zoneId === r.zoneId && bond(s, g.id, c.id));
    const preference = (nearFriend ? BALANCE.social.sharedWallPreference : 0) +
      (r.id === p.project ? 1.8 : 0) + (p.kind === 'Comp kid' && r.zoneId === 'cave' ? 0.7 : 0);
    const value = random(s) * 3.5 - Math.abs(r.grade - p.skill) * 0.56 + preference - Math.min(2, r.attempts * 0.025);
    if (next || value > score) { best = r; score = next ? Infinity : value; }
  }
  const place=waitForRoute(s,layout,c,!!best);
  if(place){
    const {route,point,slot}=place;
    go(c,route.zoneId,point);
    c.waiting={route:route.id,revision:route.revision,joined:s.tick,slot};
    return;
  }
  if (!best) {
    mood(p, -3);
    return rest(s, layout, c);
  }
  takeTurn(layout,c,best);
}

function watchAttempt(s:GameState,c:Customer,other:Customer){
  const side=c.sideline!;
  if(other.ticksLeft>=BALANCE.turns.filmLeadTicks &&
      (bond(s,c.id,other.id)?.meetings??0)>=BALANCE.social.friendMeetings){
    side.filming=s.profiles[other.id].project===side.route||random(s)<BALANCE.turns.filmChance;
  }
  act(c,'resting',other.ticksLeft+BALANCE.social.waitTicks);
}

function reach(s: GameState, c: Customer) {
  const p = s.profiles[c.id];
  if (c.zoneId === 'desk') {
    act(c, 'checkingIn', BALANCE.checkInMinutes * TICKS_PER_MINUTE);
    c.direction = { x: 0, z: -1 };
  } else if (c.waiting) {
    act(c,'resting',BALANCE.turns.queueTicks);
    c.direction=c.zoneId==='lead'||c.zoneId==='rope'||c.zoneId==='auto'?{x:-1,z:0}:{x:0,z:-1};
  } else if (c.sideline) {
    const side = c.sideline;
    const other = s.customers.find(g => g.id === side.partner);
    c.direction = { x: 0, z: -1 };
    if (side.role === 'watch') {
      if(other?.routeId===side.route&&other.activity==='climbing')watchAttempt(s,c,other);
      else act(c,'resting',other?.routeId===side.route&&(other.activity==='walking'||other.brushing)?
        BALANCE.turns.queueTicks:5);
    } else {
      let duration = 0;
      if (other?.activity === 'resting' && other.sideline?.role === 'watch' &&
          other.sideline.partner === c.id && other.sideline.route === side.route &&
          distance(c.position, other.position) <= 1.1) {
        duration = afterClimb(s, c, other);
        other.ticksLeft = duration + 2;
      }
      act(c, 'resting', duration + 4);
    }
  } else if (c.routeId) {
    const r = s.routes.find(route => route.id === c.routeId)!;
    if(!c.brushing&&!r.pending&&r.attempts>0&&['slab','vert','cave'].includes(r.zoneId)&&
        (p.project===r.id||r.attempts%BALANCE.turns.brushEvery===0)){
      c.brushing=true;
      act(c,'resting',BALANCE.turns.brushTicks);
      return;
    }
    delete c.brushing;
    const odds = Math.max(0.1, Math.min(0.97, 0.61 + (p.skill - r.grade) * 0.16));
    c.completes = random(s) < odds;
    const ticks=randomInt(s, BALANCE.climbMinutes)*TICKS_PER_MINUTE;
    act(c,'climbing',Math.round(ticks*(1+BALANCE.turns.slowClimb*(c.fatigue??0))));
    const watcher=s.customers.find(g=>g.activity==='resting'&&g.sideline?.role==='watch'&&
      g.sideline.partner===c.id&&g.sideline.route===r.id);
    if(watcher)watchAttempt(s,watcher,c);
    r.attempts++;
    oneLiner(s, c, 'start');
  } else {
    act(c, 'resting', randomInt(s, BALANCE.restMinutes) * TICKS_PER_MINUTE);
    c.direction = { x: -1, z: -0.1 };
  }
}

function finish(s: GameState, layout: GymLayout, c: Customer) {
  const p = s.profiles[c.id];
  if (c.activity === 'checkingIn') {
    s.cash += c.paidPrice;
    s.today.admissions++;
    s.today.income += c.paidPrice;
    mood(p, Math.round((20 - c.paidPrice) / 4));
    record(s, 'income', c.name + ' checked in · +$' + c.paidPrice);
    chooseRoute(s, layout, c);
  } else if (c.activity === 'climbing') {
    const r = s.routes.find(route => route.id === c.routeId)!;
    c.climbsLeft--;
    rememberAttempt(s, c, r);
    if (!witness(s, c)) oneLiner(s, c, c.completes ? 'send' : 'fall');
    if (c.completes) {
      const project = p.project === r.id;
      p.sends++;
      r.sends++;
      s.today.sends++;
      if (project) p.project = null;
      mood(p, project ? 9 : 3);
      record(s, 'send', c.name + ' sent ' + r.name);
      act(c, 'celebrating', r.zoneId==='auto'?BALANCE.autoLowerTicks.send:18);
    } else {
      p.project = r.id;
      mood(p, r.grade > p.skill + 2 ? -6 : -1);
      act(c, 'landing', r.zoneId==='auto'?BALANCE.autoLowerTicks.miss:12);
    }
    p.skill = Math.min(8, p.skill + (r.grade >= p.skill - 1 ? 0.08 : 0.02));
  } else if (c.activity === 'resting') {
    if(c.brushing)reach(s,c);
    else if (c.climbsLeft === 0) go(c, null, layout.entrance);
    else chooseRoute(s, layout, c);
  } else {
    const friend = witness(s, c);
    const wall = layout.zones.find(z => z.id === c.zoneId);
    const lane = s.routes.find(r => r.id === c.routeId)?.lane;
    const spot = wall?.kind === 'wall' && lane !== undefined && wall.sidelines?.[lane];
    const seen = friend && bond(s, c.id, friend.id)?.memory;
    if (friend?.sideline && spot && seen?.tick === s.tick - c.duration && seen.climber === c.id) {
      go(c, wall.id, spot.meet);
      c.sideline = { route:friend.sideline.route, revision:friend.sideline.revision, partner:friend.id, role:'meet' };
      friend.ticksLeft = BALANCE.social.waitTicks;
    } else if (c.climbsLeft === 0) go(c, null, layout.entrance);
    else rest(s, layout, c);
  }
}

export function updateCustomers(s: GameState, layout: GymLayout): void {
  const { hour } = clockAt(s.tick);
  const closed = hour >= BALANCE.closesAtHour || hour < BALANCE.opensAtHour;
  if (!closed && hour < BALANCE.lastEntryHour) arrive(s, layout);
  s.customers = s.customers.filter(c => {
    if (closed && c.zoneId !== null) go(c, null, layout.entrance);
    exertion(s,c);
    if(c.waiting){
      const r=s.routes.find(route=>route.id===c.waiting!.route);
      if(!r||r.pending||r.revision!==c.waiting.revision||s.tick-c.waiting.joined>=BALANCE.turns.queueTicks){
        rest(s,layout,c);
      }else if(c.activity==='resting'&&!s.customers.some(g=>g.routeId===r.id)&&
        !nextInLine(s,r)&&inLine(s,r)[0]===c){
        takeTurn(layout,c,r);
      }
    }
    if (c.activity === 'walking') {
      c.waypoints ??= pathAround(c.position,c.destination,layout.obstacles);
      const next = c.waypoints[0] ?? c.destination;
      const dx = next.x - c.position.x, dz = next.z - c.position.z;
      c.direction.x = dx;
      c.direction.z = dz;
      const d = Math.hypot(dx, dz);
      const step = BALANCE.walkMetresPerTick * (0.86 + (c.id % 5) * 0.07)*(1-BALANCE.turns.slowWalk*(c.fatigue??0));
      if (d > step) {
        c.position.x += dx * step / d;
        c.position.z += dz * step / d;
      } else {
        c.position = { ...next };
        if (c.waypoints.length) { c.waypoints.shift(); return true; }
        if (c.zoneId === null) return false;
        reach(s, c);
      }
    } else if (--c.ticksLeft <= 0) finish(s, layout, c);
    return true;
  });
  updateTalk(s, closed);
}
