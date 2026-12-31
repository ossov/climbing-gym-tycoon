import { Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { zonesOf, type WallZone } from '../src/shared/contract';
import { initialRoutes } from '../src/sim/routes';
import { ROOM_IDS, roomRoutes } from '../src/sim/rooms';
import { GYM_LAYOUT } from '../src/world/layout';
import { attachLine, behindWall, parkLine, wallBank } from '../src/world/orbit/wall';

const routes = [...initialRoutes(), ...ROOM_IDS.flatMap(roomRoutes)];
const roped = zonesOf(GYM_LAYOUT).filter((z): z is WallZone => z.kind === 'wall' && z.discipline !== 'boulder');

/** World positions of both ends of a rope. */
function ends(rope: Mesh) {
  rope.updateWorldMatrix(true, false);
  return [-0.5, 0.5].map(y => rope.localToWorld(new Vector3(0, y, 0)));
}
const touches = (rope: Mesh, p: Vector3) => ends(rope).some(end => end.distanceTo(p) < 0.01);

describe('ropes', () => {
  it.each(roped.map(w => [w.name, w] as const))('%s has one rope per climber that follows them', (_, zone) => {
    const bank = wallBank(zone);
    for (const route of routes.filter(r => r.zoneId === zone.id)) {
      bank.sync(route);
      const lane = bank.lanes.get(route.id)!, rope = lane.belay!;
      const low = lane.foot.clone().lerp(lane.anchor, 0.2), high = lane.foot.clone().lerp(lane.anchor, 0.8);
      attachLine(bank, lane, low, true);
      expect(touches(rope, low)).toBe(true);
      const before = rope.scale.y;
      attachLine(bank, lane, high, true);
      expect(touches(rope, high)).toBe(true);
      const lead = zone.discipline === 'lead';
      expect(touches(rope, lead ? lane.foot : lane.anchor)).toBe(true);
      // Retracts on the way up, except on lead, where the climber drags it along.
      expect(rope.scale.y > before).toBe(lead);
      attachLine(bank, lane, high, false);
      expect(touches(rope, lane.anchor)).toBe(true);
      parkLine(bank, lane);
      expect(lead ? rope.scale.y === 0 : touches(rope, lane.foot)).toBe(true);
    }
  });
});

describe('solid walls', () => {
  it('hide what is behind them only while they are opaque', () => {
    const bank = wallBank(GYM_LAYOUT.zones.find((z): z is WallZone => z.id === 'auto')!);
    bank.mesh.updateMatrixWorld();
    const middle = bank.mesh.position.clone().setY(3), eye = bank.normal.clone();
    const behind = middle.clone().addScaledVector(eye, -4), front = middle.clone().addScaledVector(eye, 1);
    bank.fade.update(eye, 1);
    expect(behindWall([bank], behind, eye)).toBe(true);
    expect(behindWall([bank], front, eye)).toBe(false);
    expect(behindWall([bank], behind.clone().setY(20), eye)).toBe(false);
    bank.fade.update(eye.clone().negate(), 1);
    expect(behindWall([bank], front, eye.clone().negate())).toBe(false);
  });
});
