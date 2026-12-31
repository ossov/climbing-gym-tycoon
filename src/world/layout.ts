import type { GymLayout, Vec2, WallZone } from '../shared/contract';
import { ROOMS } from './rooms';

export const HALL = { width: 28, depth: 20, door: 24.5 } as const;
export const centreX = HALL.width / 2;
export const centreZ = HALL.depth / 2;

// Shared centrelines for the two spectator benches and their sit poses.
// Both seats remain within the furniture footprints below.
export const spectatorBench={galleryZ:5.73-centreZ,railX:5.59-centreX,halfDepth:.343};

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
  width: HALL.width, depth: HALL.depth, entrance: { x: HALL.door, z: HALL.depth - .2 },
  rooms: ROOMS, // already centred
  obstacles: [
    { left:21.1, right:27.94, back:12.92, front:15.06 }, // reception
    { left:26.38, right:27.94, back:8.55, front:12.92 },
    { left:10.05, right:16, back:15.6, front:17.55 }, // sofa
    { left:11.45, right:14.64, back:13.96, front:15.48 },
    { left:8.06, right:9.87, back:13.2, front:16.85 },
    { left:4.91, right:5.95, back:11.18, front:15.47 },
    { left:15.32, right:19.18, back:5.05, front:6.12 },
    { left:6.9, right:10.8, back:5.05, front:6.12 },
    { left:23.1, right:27.81, back:5.05, front:6.12 },
    { left:26.33, right:27.9, back:.1, front:1.22 },
    { left:17.02, right:22.7, back:18.46, front:19.99 }, // rentals
    { left:1.75, right:6.66, back:18.24, front:19.47 },
  ],
  zones: [
    { id: 'desk', name: 'Front desk', kind: 'reception', x:24, z:13.9, width:6, depth:2,
      spots:[22.42,24.06,25.75].map(x=>({x,z:15.44})) },
    { id: 'lounge', name: 'The lounge', kind: 'rest', x:12.56, z:14.9, width:9, depth:6,
      spots:[{x:10.6,z:15.38},{x:15.41,z:15.38},{x:12.25,z:13.42},{x:14.1,z:13.42},{x:10.46,z:13.4}] },
    { id: 'rail', name: 'Rope benches', kind: 'rest', x:6, z:13, width:2, depth:6,
      spots:[11.85,13.26,14.75].map(z=>({x:6.28,z})) },
    { id: 'chalk', name: 'Chalk station', kind: 'rest', x:17.5, z:6.5, width:8, depth:2,
      spots:[14.25,15.95,17.65,19.44].map(x=>({x,z:6.53})) },
    { id: 'gallery', name: 'Slab benches', kind: 'rest', x:8.9, z:6.2, width:4, depth:2,
      spots:[7.52,8.92,10.3].map(x=>({x,z:6.46})) },
    { id: 'warmup', name: 'Warm-up bay', kind: 'rest', x:25.45, z:2.96, width:4.94, depth:5.67,
      spots:[23.78,25.07,26.36].map(x=>({x,z:3.02})) },
    wall('slab', 'Sunrise slab', 'boulder', 'slab', 2.8, 9.2, 5.3),
    wall('vert', 'Main face', 'boulder', 'vertical', 9.2, 15.6, 5.5),
    wall('cave', 'The cave', 'boulder', 'overhang', 15.6, 22, 5.65),
    wall('lead', 'Ridgeline', 'lead', 'overhang', 2.5, 7.1, 9.4),
    wall('rope', 'North face', 'topRope', 'vertical', 7.1, 11.7, 9.4),
    wall('auto', 'The spire', 'autobelay', 'vertical', 11.7, 16.3, 9.4),
  ],
};

const centre = ({ x, z }: { x: number; z: number }) =>
  ({ x: x - centreX, z: z - centreZ });
// In centred floor coordinates. Two places at each boulder and one in
// the narrower aisle beside each roped lane, away from the landing mats.
const waitingSpots:Record<string,Vec2[][]>={
  slab:[[{x:-8.88,z:-3.9},{x:-8.04,z:-3.88}],[{x:-6.18,z:-2.93},{x:-5.33,z:-2.93}]],
  vert:[[{x:-2.92,z:-3.49},{x:-2.1,z:-3.48}],[{x:-1.24,z:-3.49},{x:-.49,z:-3.12}]],
  cave:[[{x:2.42,z:-2.63},{x:3.28,z:-2.65}],[{x:6.39,z:-3.68},{x:7.19,z:-3.65}]],
  lead:[[{x:-8.65,z:-3.02}],[{x:-8.66,z:-2.15}]],
  rope:[[{x:-8.74,z:-1.21}],[{x:-8.7,z:.36}]],
  auto:[[{x:-7.07,z:2.22}],[{x:-7.13,z:4.58}]],
};
export const GYM_LAYOUT: GymLayout = {
  ...floor, entrance: centre(floor.entrance),
  obstacles: floor.obstacles.map(o=>({
    left:o.left-floor.width/2, right:o.right-floor.width/2,
    back:o.back-floor.depth/2, front:o.front-floor.depth/2,
  })),
  zones: floor.zones.map(zone => {
    const spots=zone.spots.map(centre);
    if(zone.kind==='wall'&&zone.discipline==='boulder'){
      // Off the mat, short of the benches. Leave the corner clear of the rope mats.
      const sidelines=spots.map(({x})=>{
        const mid=Math.max(5.35-centreX,x);
        return {watch:{x:mid+.48,z:4.97-centreZ},meet:{x:mid-.48,z:4.97-centreZ}};
      });
      return {...zone,...centre(zone),spots,sidelines,waitingSpots:waitingSpots[zone.id]};
    }
    if(zone.kind==='wall')return {...zone,...centre(zone),spots,waitingSpots:waitingSpots[zone.id]};
    return {...zone,...centre(zone),spots};
  }),
};
