import type { GymLayout, Vec2 } from '../shared/contract';

/** Evenly spaced standing spots along a line. */
function row(from: Vec2, to: Vec2, count: number): Vec2[] {
  return Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 0.5 : i / (count - 1);
    return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
  });
}

// Walls sit on the two far edges so the isometric camera is never blocked.
export const GYM_LAYOUT: GymLayout = {
  width: 28,
  depth: 22,
  entrance: { x: 13, z: 8 },
  zones: [
    { id: 'reception', kind: 'reception', name: 'Reception', x: 9, z: 7, width: 4, depth: 3, spots: row({ x: 8, z: 5 }, { x: 10, z: 5 }, 3) },
    { id: 'rest', kind: 'rest', name: 'Resting area', x: 3, z: 3, width: 6, depth: 4, spots: [...row({ x: 1, z: 2 }, { x: 5, z: 2 }, 4), ...row({ x: 1, z: 4 }, { x: 5, z: 4 }, 4)] },

    { id: 'boulder-slab', kind: 'wall', name: 'Slab boulders', angle: 'slab', discipline: 'boulder', height: 4.5, facing: '+z', x: -6, z: -9, width: 6, depth: 4, spots: row({ x: -8, z: -8 }, { x: -4, z: -8 }, 3) },
    { id: 'boulder-vertical', kind: 'wall', name: 'Vertical boulders', angle: 'vertical', discipline: 'boulder', height: 4.5, facing: '+z', x: 1, z: -9, width: 6, depth: 4, spots: row({ x: -1, z: -8 }, { x: 3, z: -8 }, 3) },
    { id: 'boulder-overhang', kind: 'wall', name: 'Overhang boulders', angle: 'overhang', discipline: 'boulder', height: 4.5, facing: '+z', x: 8, z: -9, width: 6, depth: 4, spots: row({ x: 6, z: -7.5 }, { x: 10, z: -7.5 }, 3) },

    { id: 'lead', kind: 'wall', name: 'Lead wall', angle: 'overhang', discipline: 'lead', height: 10, facing: '+x', x: -12, z: -3, width: 4, depth: 4, spots: row({ x: -10, z: -4 }, { x: -10, z: -2 }, 2) },
    { id: 'top-rope', kind: 'wall', name: 'Top rope wall', angle: 'vertical', discipline: 'topRope', height: 10, facing: '+x', x: -12, z: 2, width: 4, depth: 4, spots: row({ x: -11, z: 1 }, { x: -11, z: 3 }, 2) },
    { id: 'autobelay', kind: 'wall', name: 'Autobelay wall', angle: 'vertical', discipline: 'autobelay', height: 10, facing: '+x', x: -12, z: 7, width: 4, depth: 4, spots: row({ x: -11, z: 6 }, { x: -11, z: 8 }, 2) },
  ],
};
