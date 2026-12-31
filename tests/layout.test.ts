import { describe, expect, it } from 'vitest';
import { GYM_LAYOUT } from '../src/world/layout';

describe('gym layout', () => {
  const { zones, width, depth, entrance } = GYM_LAYOUT;

  it('has unique zone ids', () => {
    expect(new Set(zones.map((z) => z.id)).size).toBe(zones.length);
  });

  it('has everything the simulation needs', () => {
    for (const kind of ['reception', 'rest', 'wall']) expect(zones.some((z) => z.kind === kind)).toBe(true);
    const walls = zones.filter((z) => z.kind === 'wall');
    for (const angle of ['slab', 'vertical', 'overhang']) expect(walls.some((w) => w.angle === angle)).toBe(true);
    for (const type of ['boulder', 'topRope', 'lead', 'autobelay']) expect(walls.some((w) => w.discipline === type)).toBe(true);
  });

  it('keeps the entrance and all standing spots inside the room', () => {
    for (const zone of zones) expect(zone.spots.length).toBeGreaterThan(0);
    for (const spot of [entrance, ...zones.flatMap((z) => z.spots)]) {
      expect(Math.abs(spot.x)).toBeLessThanOrEqual(width / 2);
      expect(Math.abs(spot.z)).toBeLessThanOrEqual(depth / 2);
    }
  });
});
