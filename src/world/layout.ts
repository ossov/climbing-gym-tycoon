import type { GymLayout, WallZone } from '../shared/contract';

function wall(id: string, name: string, discipline: WallZone['discipline'], angle: WallZone['angle'],
  start: number, end: number, height: number): WallZone {
  const boulder = discipline === 'boulder';
  const mid = (start + end) / 2;
  const span = end - start;
  const point = (along: number, out: number) => boulder ? { x: along, z: out } : { x: out, z: along };
  return {
    id, name, kind: 'wall', angle, discipline, height, facing: boulder ? '+z' : '+x',
    ...point(mid, 2.2), width: boulder ? span : 4.4, depth: boulder ? 4.4 : span,
    spots: [0.25, 0.75].map(f => point(start + f * span, angle === 'overhang' ? 2.2 : 1.35)),
  };
}

// Author positions from the back corner, then centre once for the simulation.
const floor: GymLayout = {
  width: 24, depth: 18, entrance: { x: 20.5, z: 17.8 },
  // Keep a little clearance around counters, benches, table and sofa.
  obstacles: [
    { left:17.1, right:23.95, back:10.92, front:13.06 },
    { left:22.38, right:23.93, back:6.55, front:10.91 },
    { left:8.92, right:14.58, back:13.48, front:15.56 },
    { left:10.25, right:13.4, back:11.94, front:13.47 },
    { left:4.91, right:5.87, back:11.18, front:15.47 },
    { left:15.32, right:19.18, back:5.05, front:5.82 },
    { left:1.18, right:6.65, back:16.46, front:17.98 },
  ],
  zones: [
    { id: 'desk', name: 'Front desk', kind: 'reception', x: 20, z: 11.9, width: 5, depth: 2,
      spots: [18.6, 20.1, 21.6].map(x => ({ x, z: 13.3 })) },
    { id: 'lounge', name: 'The lounge', kind: 'rest', x: 11.8, z: 12, width: 6, depth: 5,
      spots: [{ x: 10, z: 11.5 }, { x: 11.7, z: 11.5 }, { x: 13.3, z: 11.5 }, { x: 14.7, z: 12.8 }, { x: 9.2, z: 13 }] },
    { id: 'rail', name: 'Warm-up area', kind: 'rest', x: 6, z: 14, width: 3, depth: 6,
      spots: [10.6, 12.5, 14.6].map(z => ({ x: 6.25, z })) },
    { id: 'chalk', name: 'Chalk station', kind: 'rest', x: 18, z: 6.5, width: 7, depth: 2,
      spots: [14, 16, 19.5, 21.5].map(x => ({ x, z: 6 })) },
    wall('slab', 'Sunrise slab', 'boulder', 'slab', 2.8, 9.2, 5.3),
    wall('vert', 'Main face', 'boulder', 'vertical', 9.2, 15.6, 5.5),
    wall('cave', 'The cave', 'boulder', 'overhang', 15.6, 22, 5.65),
    wall('lead', 'Ridgeline', 'lead', 'overhang', 2.5, 7.1, 7.5),
    wall('rope', 'North face', 'topRope', 'vertical', 7.1, 11.7, 7.5),
    wall('auto', 'The spire', 'autobelay', 'vertical', 11.7, 16.3, 7.5),
  ],
};

const centre = ({ x, z }: { x: number; z: number }) =>
  ({ x: x - floor.width / 2, z: z - floor.depth / 2 });
export const GYM_LAYOUT: GymLayout = {
  ...floor, entrance: centre(floor.entrance),
  obstacles: floor.obstacles.map(o=>({
    left:o.left-floor.width/2, right:o.right-floor.width/2,
    back:o.back-floor.depth/2, front:o.front-floor.depth/2,
  })),
  zones: floor.zones.map(zone => ({ ...zone, ...centre(zone), spots: zone.spots.map(centre) })),
};
