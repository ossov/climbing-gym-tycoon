import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { zonesOf, type Customer, type WallZone } from '../src/shared/contract';
import { HOLD_IDS, holdType } from '../src/shared/holds';
import { openingDay } from '../src/sim/game';
import { initialRoutes } from '../src/sim/routes';
import { ROOM_IDS, roomRoutes } from '../src/sim/rooms';
import { makeLook } from '../src/world/characters/style';
import { edgesAt, surfaceAt, topAt, type Point3 } from '../src/world/folds';
import { GYM_LAYOUT } from '../src/world/layout';
import { poseFor } from '../src/world/orbit/pose';
import { wallBank } from '../src/world/orbit/wall';
import { RELIEFS } from '../src/world/rooms';

const walls = zonesOf(GYM_LAYOUT).filter((z): z is WallZone => z.kind === 'wall');
const folded = walls.filter(w => RELIEFS.has(w.id));
const routes = [...initialRoutes(), ...ROOM_IDS.flatMap(roomRoutes)];
const up = new Vector3(0, 1, 0);
const world = (w: WallZone, [x, y, z]: Point3) => new Vector3(x, y, z).applyAxisAngle(up, w.turn!).add(new Vector3(w.x, 0, w.z));

// Every pose copies this same visitor. Simulate opening day once for all wall samples.
const guest = openingDay(GYM_LAYOUT, 73).customers[0];

/** The longest arm or leg while climbing each route, in body units. */
function reach(w: WallZone, revision: number, holds?: (typeof HOLD_IDS)[number]) {
  const bank = wallBank(w);
  let arm = 0, leg = 0;
  for (const base of routes.filter(r => r.zoneId === w.id)) {
    const route = { ...base, revision, holds: holds ?? base.holds };
    bank.sync(route);
    for (const kind of ['Comp kid', 'Veteran', 'Beginner'] as const) for (let left = 100; left >= 0; left -= 2) {
      const g: Customer = { ...guest, activity: 'climbing', routeId: route.id, zoneId: w.id, duration: 100, ticksLeft: left, completes: true };
      const p = poseFor(g, makeLook(kind, 76), 0, new Vector3(), bank);
      if (p.climbing < 1) continue;
      for (const hand of p.hands) arm = Math.max(arm, hand.distanceTo(p.chest));
      for (const foot of p.feet) leg = Math.max(leg, foot.distanceTo(p.hip));
    }
  }
  return { arm, leg };
}

describe('folded walls', () => {
  it('shapes the boulder garden and the competition wall', () => {
    expect(folded.map(w => w.id.split('-')[0]).filter(r => r === 'garden')).toHaveLength(12);
    expect(folded.filter(w => w.style === 'comp')).toHaveLength(3);
  });

  it('joins every wall to its neighbours without a gap', () => {
    const corners = folded.flatMap(w => {
      const { facets } = RELIEFS.get(w.id)!;
      const xs = facets.flatMap(f => f.points.map(p => p[0]));
      const floor = facets.flatMap(f => f.points).filter(p => p[1] === 0);
      const edges = [Math.min(...floor.map(p => p[0])), Math.max(...floor.map(p => p[0]))];
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(2);
      return edges.map(x => world(w, floor.find(p => p[0] === x)!));
    });
    // Three runs: a closed island, and two with a pair of free ends each.
    const loose = corners.filter((p, i) => !corners.some((q, j) => i !== j && p.distanceTo(q) < 1e-6));
    expect(loose).toHaveLength(4);
  });

  it('keeps every hold on the wall, whatever the reset or the holds', () => {
    for (const w of folded) for (const holds of HOLD_IDS) for (const revision of [0, 1, 2]) {
      const relief = RELIEFS.get(w.id)!, bank = wallBank(w);
      for (const route of routes.filter(r => r.zoneId === w.id)) {
        bank.sync({ ...route, holds, revision });
        for (const hold of bank.lanes.get(route.id)!.holds) {
          const p = bank.mesh.worldToLocal(hold.clone());
          const [left, right] = edgesAt(relief, p.y);
          expect(p.x).toBeGreaterThan(left);
          expect(p.x).toBeLessThan(right);
          expect(p.y).toBeLessThan(topAt(relief, p.x));
          expect(Math.abs(p.z - surfaceAt(relief, p.x, p.y).z)).toBeLessThan(holdType(holds).big ? 1.1 : 0.2);
        }
      }
    }
  });

  it('never stretches climbers much further than the flat walls do', () => {
    const flat = walls.filter(w => !RELIEFS.has(w.id)).flatMap(w => [reach(w, 0), reach(w, 0, 'ball')]);
    const most = { arm: Math.max(...flat.map(r => r.arm)), leg: Math.max(...flat.map(r => r.leg)) };
    const rows = folded.flatMap(w => [0, 1, 2, 3].map(v => ({ id: w.id, v, ...reach(w, v) })));
    for (const r of rows) {
      expect(r.arm).toBeLessThan(most.arm * 1.15);
      expect(r.leg).toBeLessThan(most.leg * 1.15);
    }
  });
});
