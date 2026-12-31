import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../src/net/saves';
import { HOLD_IDS, holdType, type HoldId } from '../src/shared/holds';
import { freeSets } from '../src/sim/holds';
import { zonesOf, type GameState, type RoomId } from '../src/shared/contract';
import { BALANCE } from '../src/sim/balance';
import { TICKS_PER_MINUTE } from '../src/sim/clock';
import { applyCommand, createGame, openingDay, tick } from '../src/sim/game';
import { ROOM_IDS, ROOM_RULES, roomRoutes } from '../src/sim/rooms';
import { insideOutline, pathThrough } from '../src/sim/walking';
import { GYM_LAYOUT as layout } from '../src/world/layout';
import { fitVisitors } from '../src/world/restore';

const ORDER: RoomId[] = ['kids', 'cafe', 'garden', 'comp', 'training', 'tower'];
const build = (s: GameState, room: RoomId) => applyCommand(s, layout, { type: 'buildRoom', playerId: 'p1', room });
function fullyBuilt(seed = 73) {
  const s = createGame(seed);
  s.cash = 1_000_000;
  for (const id of ORDER) expect(build(s, id)).toBeNull();
  return s;
}
const inHall = (p: { x: number; z: number }) =>
  Math.abs(p.x) <= layout.width / 2 + 1e-6 && Math.abs(p.z) <= layout.depth / 2 + 1e-6;

describe('floor plan', () => {
  it('has a plan for every room the simulation sells, with matching walls and lanes', () => {
    expect(layout.rooms.map(r => r.id).sort()).toEqual([...ROOM_IDS].sort());
    const ids = zonesOf(layout).map(z => z.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const room of layout.rooms) {
      expect(room.via).toBe(ROOM_RULES[room.id].requires);
      const lanes = room.zones.flatMap(z => z.kind === 'wall' ? z.spots.map((_, i) => z.id + ':' + i) : []);
      expect(roomRoutes(room.id).map(r => r.id).sort()).toEqual(lanes.sort());
    }
  });

  it('keeps outlines convex, doors on shared edges, and spots inside and clear of furniture', () => {
    for (const { outline, door, via, zones, obstacles } of layout.rooms) {
      for (const corner of outline) expect(insideOutline(corner, outline)).toBe(true);
      for (const end of [door.from, door.to]) {
        expect(insideOutline(end, outline)).toBe(true);
        const parent = layout.rooms.find(r => r.id === via);
        expect(parent ? insideOutline(end, parent.outline) : inHall(end)).toBe(true);
      }
      for (const p of zones.flatMap(z => z.spots)) {
        expect(insideOutline(p, outline)).toBe(true);
        expect(obstacles.some(o => p.x > o.left && p.x < o.right && p.z > o.back && p.z < o.front)).toBe(false);
      }
    }
  });

  it('never overlaps two rooms', () => {
    for (let x = -30; x < 32; x += 0.5) for (let z = -30; z < 22; z += 0.5) {
      const p = { x: x + 0.013, z: z + 0.017 };
      const count = layout.rooms.filter(r => insideOutline(p, r.outline)).length + Number(inHall(p));
      expect(count).toBeLessThanOrEqual(1);
    }
  });

  it('only crosses between rooms at a doorway, from every spot to every other', () => {
    const spots = [layout.entrance, ...zonesOf(layout).flatMap(z => z.spots)];
    const places = (p: { x: number; z: number }) =>
      [...(inHall(p) ? ['hall'] : []), ...layout.rooms.filter(r => insideOutline(p, r.outline)).map(r => r.id)];
    const isDoor = (p: { x: number; z: number }) => layout.rooms.some(({ door: { from, to } }) =>
      Math.abs(Math.hypot(p.x - from.x, p.z - from.z) + Math.hypot(p.x - to.x, p.z - to.z) - Math.hypot(to.x - from.x, to.z - from.z)) < 1e-6);
    for (const a of spots) for (const b of spots) {
      const path = [a, ...pathThrough(a, b, layout), b];
      for (let i = 1; i < path.length; i++) {
        // Every straight leg must have a single room containing both its ends.
        const shared = places(path[i - 1]).filter(id => places(path[i]).includes(id));
        if (!shared.length) throw Error('left the building between ' + JSON.stringify([path[i - 1], path[i]]));
        if (places(path[i]).length > 1 && i < path.length - 1) expect(isDoor(path[i])).toBe(true);
      }
    }
  }, 20000);
});

describe('building rooms', () => {
  it('charges once, opens the routes, and refuses repeats, missing rooms and empty pockets', () => {
    const s = createGame(7);
    s.cash = 40_000;
    expect(build(s, 'training')).toBe('Build the Competition wing first.');
    expect(build(s, 'comp')).toBeNull();
    expect(s.cash).toBe(10_000);
    expect(s.today.building).toBe(30_000);
    expect(s.routes).toHaveLength(16);
    const before = encodeSave(s);
    expect(build(s, 'comp')).toBeTruthy();
    expect(build(s, 'tower')).toBe('Insufficient cash.');
    expect(build(s, 'pool' as RoomId)).toBeTruthy();
    expect(encodeSave(s)).toBe(before);
  });

  it('uses every room through a full day, with one climber per lane and nobody inside furniture', () => {
    const s = fullyBuilt();
    const used = new Set<string>();
    const obstacles = [...layout.obstacles, ...layout.rooms.flatMap(r => r.obstacles)];
    let busiest = 0;
    const cash = s.cash;
    for (let i = 0; i < 900 * TICKS_PER_MINUTE; i++) { // an hour past closing, to walk out
      tick(s, layout);
      busiest = Math.max(busiest, s.customers.length);
      const lanes = s.customers.flatMap(c => c.routeId ? [c.routeId] : []);
      if (new Set(lanes).size !== lanes.length) throw Error('duplicate reservation on tick ' + s.tick);
      for (const { position: { x, z }, zoneId, activity } of s.customers) {
        if (activity !== 'walking' && zoneId) used.add(zoneId);
        if (obstacles.some(o => x > o.left + 1e-6 && x < o.right - 1e-6 && z > o.back + 1e-6 && z < o.front - 1e-6)) throw Error('crossed furniture on tick ' + s.tick);
        if (!inHall({ x, z }) && !layout.rooms.some(r => insideOutline({ x, z }, r.outline))) throw Error('left the building on tick ' + s.tick);
      }
    }
    for (const zone of zonesOf(layout)) expect(used).toContain(zone.id);
    expect(busiest).toBeGreaterThan(BALANCE.maxCustomers);
    expect(s.customers).toHaveLength(0);
    expect(s.today.sales).toBeGreaterThan(0);
    expect(s.today.operations).toBe(BALANCE.dailyCost + ORDER.reduce((n, id) => n + ROOM_RULES[id].upkeep, 0));
    expect(s.cash).toBe(cash + s.today.income + s.today.sales - s.today.operations);
  });

  it('never sends anyone to a room that has not been built', () => {
    const s = openingDay(layout, 73);
    for (let i = 0; i < 300 * TICKS_PER_MINUTE; i++) {
      tick(s, layout);
      if (s.customers.some(c => !inHall(c.position))) throw Error('left the hall on tick ' + s.tick);
    }
  });

  it('continues identically after saving, whatever order the rooms were built in', () => {
    const s = openingDay(layout, 73);
    s.cash = 1_000_000;
    for (const id of ['tower', 'comp', 'cafe', 'training'] as RoomId[]) build(s, id);
    for (let i = 0; i < 600; i++) tick(s, layout);
    const restored = decodeSave(encodeSave(s));
    for (const game of [s, restored]) for (let i = 0; i < 900; i++) tick(game, layout);
    expect(restored).toEqual(s);
  });

  it('opens saves from before rooms existed, and rejects impossible rooms', () => {
    const old = JSON.parse(encodeSave(openingDay(layout, 73)));
    delete old.state.rooms;
    delete old.state.today.sales;
    delete old.state.today.building;
    expect(decodeSave(JSON.stringify(old))).toEqual(openingDay(layout, 73));
    for (const rooms of [['training'], ['cafe', 'cafe'], ['pool']]) {
      const bad = JSON.parse(encodeSave(createGame(1)));
      bad.state.rooms = rooms;
      expect(() => decodeSave(JSON.stringify(bad))).toThrow();
    }
  });

  it('trains people, makes them stronger, and never puts two on one station', () => {
    const s = createGame(5);
    s.cash = 1_000_000;
    build(s, 'comp');
    build(s, 'training');
    expect(s.routes.some(r => r.zoneId.startsWith('training'))).toBe(false);
    let sessions = 0;
    const training = new Map<number, number>();
    for (let i = 0; i < 400 * TICKS_PER_MINUTE; i++) {
      tick(s, layout);
      const busy = s.customers.filter(c => c.activity === 'training');
      const spots = busy.map(c => c.position.x + ',' + c.position.z);
      if (new Set(spots).size !== spots.length) throw Error('shared station on tick ' + s.tick);
      for (const [id, skill] of training) if (!busy.some(c => c.id === id)) {
        if (skill < 8 && !(s.profiles[id].skill > skill)) throw Error('no stronger on tick ' + s.tick);
        training.delete(id);
        sessions++;
      }
      for (const c of busy) if (!training.has(c.id)) training.set(c.id, s.profiles[c.id].skill);
    }
    expect(sessions).toBeGreaterThan(10);
  });

  it('opens saves from before a room was redesigned', () => {
    const s = createGame(5);
    s.cash = 1_000_000;
    build(s, 'comp');
    build(s, 'training');
    build(s, 'tower');
    for (let i = 0; i < 1200; i++) tick(s, layout);
    const old = JSON.parse(encodeSave(s)), before = old.state.routes.length;
    const at = old.state.routes.findIndex((r: { zoneId: string }) => r.zoneId.startsWith('tower'));
    old.state.routes.splice(at, 0, { ...old.state.routes[0], id: 'training-1:0', zoneId: 'training-1', name: 'Max Hang' });
    const climber = old.state.customers[0];
    Object.assign(climber, { zoneId: 'training-1', routeId: 'training-1:0', activity: 'climbing' });
    old.state.profiles[climber.id].project = 'training-1:0';
    const opened = decodeSave(JSON.stringify(old));
    expect(opened.routes).toHaveLength(before);
    expect(opened.customers[0]).toMatchObject({ zoneId: null, routeId: null, activity: 'walking' });
    expect(opened.profiles[climber.id].project).toBeNull();
    opened.customers = fitVisitors(opened.customers, layout, opened.routes);
    for (let i = 0; i < 1200; i++) tick(opened, layout);
  });
});

describe('hold inventory', () => {
  const buy = (s: GameState, holds: HoldId) => applyCommand(s, layout, { type: 'buyHolds', playerId: 'p1', holds });
  const reset = (s: GameState, holds: HoldId, i = 0) => applyCommand(s, layout, { type: 'resetRoute', playerId: 'p1',
    routeId: s.routes[i].id, version: s.routes[i].revision, grade: 3, colour: s.routes[i].colour, holds });
  const balanced = (s: GameState) => HOLD_IDS.every(id => freeSets(s, id) >= 0);

  it('describes every hold completely', () => {
    for (const id of HOLD_IDS) {
      const { name, about, price, grades: [low, high], parts } = holdType(id);
      expect(name && about).toBeTruthy();
      expect(price).toBeGreaterThan(0);
      expect(low >= 0 && low <= high && high <= 8).toBe(true);
      expect(parts.length).toBeGreaterThan(0);
    }
  });

  it('needs a free set, frees the old one, and charges for both holds and setting', () => {
    const s = createGame(3);
    const old = s.routes[0].holds, cash = s.cash;
    expect(reset(s, 'ball')).toMatch(/Buy another/);
    expect(s.cash).toBe(cash);
    expect(buy(s, 'ball')).toBeNull();
    const free = freeSets(s, old);
    expect(reset(s, 'ball')).toBeNull();
    expect(s.routes[0].holds).toBe('ball');
    expect(freeSets(s, 'ball')).toBe(0);
    expect(freeSets(s, old)).toBe(free + 1);
    expect(cash - s.cash).toBe(holdType('ball').price + BALANCE.resetCost);
    expect(s.today.resets).toBe(cash - s.cash);
    expect(reset(s, 'ball', 1)).toMatch(/Buy another/);
    s.cash = 0;
    expect(buy(s, 'jug')).toBe('Insufficient cash.');
    expect(buy(s, 'toString' as HoldId)).toBe('Unknown holds.');
  });

  it('comes with a set for every route in a new room', () => {
    const s = fullyBuilt();
    expect(balanced(s)).toBe(true);
    expect(decodeSave(encodeSave(s))).toEqual(s);
  });

  it('opens saves from before the inventory, and drops nothing already owned', () => {
    const old = JSON.parse(encodeSave(fullyBuilt()));
    delete old.state.holds;
    for (const r of old.state.routes) delete r.holds;
    expect(decodeSave(JSON.stringify(old))).toEqual(fullyBuilt());
    const s = createGame(1);
    s.cash = 1000;
    buy(s, 'volume');
    expect(decodeSave(encodeSave(s)).holds.volume).toBe(1);
  });
});
