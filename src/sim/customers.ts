import { zonesOf, type Activity, type Archetype, type Customer, type GameState, type GymLayout, type Profile, type Route,
  type Vec2 } from '../shared/contract';
import { holdType } from '../shared/holds';
import { BALANCE } from './balance';
import { clockAt, TICKS_PER_MINUTE } from './clock';
import { pick, random, randomInt } from './random';
import { record } from './finance';
import { afterClimb, oneLiner, updateTalk } from './dialogue';
import { exertion, inLine } from './turns';
import { demandAt, noteArrival, scheduledGuest } from './attendance';
import { decide, freeSpots } from './gymLife/decisions';
import { crewAttempt } from './gymLife/crews';
import { meetup } from './gymLife/meetups';
import { lifeOf, visitOf } from './gymLife/personality';
import { finishAttempt, startAttempt } from './gymLife/projects';
import { finishBreak, finishTraining, needs } from './gymLife/needs';
import { bond, distance, nextInLine, rememberAttempt, returningFriend, witness } from './relationships';
import { arrivalRate, fairPrice, ROOM_RULES, topPrice, visitorLimit } from './rooms';
import { pathThrough } from './walking';

const NAMES = ['Alex', 'Bo', 'Casey', 'Dani', 'Eli', 'Frankie', 'Gray', 'Harper', 'Indy', 'Jules', 'Kai', 'Lou',
  'Sylvie', 'Uri', 'Ada', 'Ash', 'Kat', 'Finn', 'Bea', 'Tess', 'Parker', 'Nico', 'Anya', 'Cleo',
  'Maya', 'Owen', 'Kit', 'Rei', 'Dev', 'Zara', 'Sam', 'Noah', 'Cal', 'Quinn', 'Thea', 'Rafi'];
const TYPES: Archetype[] = ['Beginner', 'Gym bro', 'Comp kid', 'Regular', 'Veteran'];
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

function chooseProfile(s: GameState): Profile | undefined {
  const active = new Set(s.customers.map(c => c.id));
  const all = Object.values(s.profiles);
  const available=all.filter(p=>!active.has(p.id));
  const expected=scheduledGuest(s,available);
  if(expected)return expected;
  const plan=meetup(s,available);
  if(plan.guest)return plan.guest;
  const free=available.filter(p=>!p.routine&&!plan.held.has(p.id));
  // An all-day pass holder may come back for a second session on a
  // project, but only after a real break. Regulars follow their routine.
  const today=clockAt(s.tick).day;
  const returning=free.filter(p=>clockAt(p.lastVisit).day<today||
    p.project&&s.tick-p.lastVisit>=BALANCE.life.secondSessionMinutes*TICKS_PER_MINUTE);
  if (returning.length && random(s) < 0.68) {
    const friend = returningFriend(s, returning);
    if (friend) return friend;
    const candidates = [pick(s, returning), pick(s, returning)];
    return candidates.sort((a, b) => b.satisfaction - a.satisfaction)[0];
  }
  if (all.length >= BALANCE.maxProfiles) return returning.length ? pick(s, returning) : undefined;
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
  c.speech='';c.speechUntil=0;
  c.zoneId = zoneId;
  c.destination = { ...destination };
  delete c.waypoints;
  delete c.highPoint;
  if(c.visit){
    delete c.visit.intent;
    delete c.visit.companion;
    if(!zoneId)c.visit.intent='leave';
  }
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

function arrive(s: GameState, layout: GymLayout) {
  const {day,hour}=clockAt(s.tick);
  const demand = Math.max(0, 1 - s.dayPassPrice / topPrice(s))*demandAt(day,hour);
  if (s.customers.length >= visitorLimit(s) || random(s) >= arrivalRate(s) / TICKS_PER_MINUTE * demand) return;
  const desks=freeSpots(s,layout,'reception');
  if(!desks.length)return;
  const desk=pick(s,desks);
  const p = chooseProfile(s);
  if (!p) return;
  const reentry=p.visits>0&&clockAt(p.lastVisit).day===day;
  p.visits++;
  p.lastVisit = s.tick;
  const c: Customer = {
    id: p.id, name: p.name, position: { ...layout.entrance }, destination: { ...desk.point },
    zoneId: desk.id, activity: 'walking', ticksLeft: 0, duration: 0, climbsLeft: randomInt(s, BALANCE.climbsPerVisit),
    routeId: null, direction: { x: 0, z: -1 }, paidPrice: reentry?0:s.dayPassPrice, completes: false, speech: '', speechUntil: 0,
  };
  go(c, desk.id, desk.point);
  noteArrival(s,p,c);
  const visit=visitOf(s,c);
  if(reentry)visit.reentry=true;
  if (p.visits > 1) oneLiner(s, c, 'arrive');
  s.customers.push(c);
}

function takeTurn(layout:GymLayout,c:Customer,r:Route){
  const wall=zonesOf(layout).find(z=>z.id===r.zoneId)!;
  go(c,wall.id,wall.spots[r.lane]);
  c.routeId=r.id;
  if(c.visit)c.visit.intent='turn';
}

function chooseActivity(s:GameState,layout:GymLayout,c:Customer){
  const v=visitOf(s,c);
  const choice=decide(s,layout,c);
  switch(choice.kind){
    case 'leave':
      go(c,null,layout.entrance);
      return;
    case 'watch':{
      const {g,r,spot}=choice.partner;
      go(c,r.zoneId,spot.watch);
      c.sideline={partner:g.id,role:'watch',route:r.id,revision:r.revision};
      v.intent='watch';
      return;
    }
    case 'wait':{
      const {route,point,slot}=choice.place;
      go(c,route.zoneId,point);
      c.waiting={route:route.id,revision:route.revision,joined:s.tick,slot};
      v.intent='queue';
      return;
    }
    case 'break':
      go(c,choice.spot.id,choice.spot.point);
      v.intent=choice.intent;
      if(choice.companion!==undefined)v.companion=choice.companion;
      return;
    case 'train':
      go(c,choice.spot.id,choice.spot.point);
      return;
    case 'climb':
      takeTurn(layout,c,choice.route);
      v.intent=choice.intent;
      return;
  }
}

function watchAttempt(s:GameState,c:Customer,other:Customer){
  const side=c.sideline!;
  if(other.ticksLeft>=BALANCE.turns.filmLeadTicks &&
      (bond(s,c.id,other.id)?.meetings??0)>=BALANCE.social.friendMeetings){
    side.filming=s.profiles[other.id].project===side.route||random(s)<BALANCE.turns.filmChance*(.52+lifeOf(s.profiles[c.id]).traits.generosity);
  }
  act(c,'resting',other.ticksLeft+BALANCE.social.waitTicks);
}

function reach(s: GameState, layout: GymLayout, c: Customer) {
  const p = s.profiles[c.id];
  const zone = zonesOf(layout, s.rooms).find(z => z.id === c.zoneId);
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
    startAttempt(s,c,r);
    const ticks=randomInt(s, BALANCE.climbMinutes)*TICKS_PER_MINUTE;
    act(c,'climbing',Math.round(ticks*(1+BALANCE.turns.slowClimb*(c.fatigue??0))));
    const watcher=s.customers.find(g=>g.activity==='resting'&&g.sideline?.role==='watch'&&
      g.sideline.partner===c.id&&g.sideline.route===r.id);
    if(watcher)watchAttempt(s,watcher,c);
    r.attempts++;
    oneLiner(s, c, 'start');
  } else if (zone?.kind === 'training') {
    act(c, 'training', randomInt(s, BALANCE.trainMinutes) * TICKS_PER_MINUTE);
    c.direction = { x: Math.sin(zone.turn ?? 0), z: Math.cos(zone.turn ?? 0) };
  } else {
    const v=c.visit;
    const companion=s.customers.find(g=>g.id===v?.companion);
    if(v?.intent==='company'&&(!companion||c.zoneId!==companion.zoneId||
      distance(c.position,companion.destination)>BALANCE.social.nearbyMetres)){
      delete v.companion;
      v.intent='recover';
    }
    const intent=v?.intent;
    const duration=intent==='hangboard'?BALANCE.life.trainingTicks:intent==='stretch'?BALANCE.life.shortBreak:
      randomInt(s,BALANCE.restMinutes)*TICKS_PER_MINUTE;
    act(c,'resting',duration);
    c.direction = { x: -1, z: -0.1 };
  }
}

function finish(s: GameState, layout: GymLayout, c: Customer) {
  const p = s.profiles[c.id];
  if (c.activity === 'checkingIn') {
    s.cash += c.paidPrice;
    s.today.admissions++;
    s.today.income += c.paidPrice;
    const reentry=c.visit?.reentry;
    if(!reentry)mood(p, Math.round((fairPrice(s) - c.paidPrice) / 4));
    record(s, 'income', c.name + (reentry?' returned on today’s pass':' checked in · +$' + c.paidPrice));
    chooseActivity(s,layout,c);
  } else if (c.activity === 'climbing') {
    const r = s.routes.find(route => route.id === c.routeId)!;
    c.climbsLeft--;
    rememberAttempt(s, c, r);
    const project=p.project===r.id;
    finishAttempt(s,c,r);
    crewAttempt(s,c,r,witness(s,c));
    if (c.completes) {
      p.sends++;
      r.sends++;
      s.today.sends++;
      mood(p, (project ? 9 : 3) + (holdType(r.holds).favours === p.kind ? 1 : 0));
      record(s, 'send', c.name + ' sent ' + r.name);
      act(c, 'celebrating', (r.zoneId==='auto'||r.zoneId==='tower-3')?BALANCE.autoLowerTicks.send:18);
    } else {
      mood(p, r.grade > p.skill + 2 ? -6 : -1);
      act(c, 'landing', (r.zoneId==='auto'||r.zoneId==='tower-3')?BALANCE.autoLowerTicks.miss:12);
    }
    if(!witness(s,c))oneLiner(s,c,c.completes?'send':'fall');
  } else if (c.activity === 'resting') {
    if(c.brushing)reach(s,layout,c);
    else {
      if (c.zoneId === 'cafe-rest' && random(s) < BALANCE.cafeOdds) {
        const spent = randomInt(s, BALANCE.cafeSpend);
        s.cash += spent;
        s.today.sales += spent;
        mood(p, 2);
      }
      finishBreak(s,c);
      chooseActivity(s,layout,c);
    }
  } else if(c.activity==='training'){
    const station=zonesOf(layout,s.rooms).find(z=>z.id===c.zoneId);
    c.climbsLeft--;
    finishTraining(s,c,station?.kind==='training'?station.equipment:undefined);
    mood(p,1);
    chooseActivity(s,layout,c);
  } else {
    const friend = witness(s, c);
    const wall = zonesOf(layout).find(z => z.id === c.zoneId);
    const lane = s.routes.find(r => r.id === c.routeId)?.lane;
    const spot = wall?.kind === 'wall' && lane !== undefined && wall.sidelines?.[lane];
    const seen = friend && bond(s, c.id, friend.id)?.memory;
    if (friend?.sideline && spot && seen?.tick === s.tick - c.duration && seen.climber === c.id) {
      go(c, wall.id, spot.meet);
      c.sideline = { route:friend.sideline.route, revision:friend.sideline.revision, partner:friend.id, role:'meet' };
      friend.ticksLeft = BALANCE.social.waitTicks;
    } else if (c.climbsLeft === 0) go(c, null, layout.entrance);
    else chooseActivity(s,layout,c);
  }
}

export function updateCustomers(s: GameState, layout: GymLayout): void {
  const { hour } = clockAt(s.tick);
  const closed = hour >= BALANCE.closesAtHour || hour < BALANCE.opensAtHour;
  if (!closed && hour < BALANCE.lastEntryHour) arrive(s, layout);
  s.customers = s.customers.filter(c => {
    if (closed && c.zoneId !== null) go(c, null, layout.entrance);
    needs(s,c);
    exertion(s,c);
    if(c.waiting){
      const r=s.routes.find(route=>route.id===c.waiting!.route);
      const patience=lifeOf(s.profiles[c.id]).traits.patience;
      const timedOut=s.tick-c.waiting.joined>=BALANCE.life.maxWait+patience*(BALANCE.turns.queueTicks-BALANCE.life.maxWait);
      if(!r||r.pending||r.revision!==c.waiting.revision||timedOut){
        if(timedOut)mood(s.profiles[c.id],-BALANCE.life.pressurePenalty);
        chooseActivity(s,layout,c);
      }else if(c.activity==='resting'&&!s.customers.some(g=>g.routeId===r.id)&&
        !nextInLine(s,r)&&inLine(s,r)[0]===c){
        takeTurn(layout,c,r);
      }
    }
    if (c.activity === 'walking') {
      c.waypoints ??= pathThrough(c.position, c.destination, layout);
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
        reach(s, layout, c);
      }
    } else if (--c.ticksLeft <= 0) finish(s, layout, c);
    return true;
  });
  updateTalk(s, closed);
}
