import { zonesOf, type Customer, type GymLayout, type Route, type Vec2 } from '../shared/contract';

const same = (a: Vec2, b: Vec2) => a.x === b.x && a.z === b.z;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

// Coordinates in the original 24 × 18 save are relative to its old centre.
// Retarget only obsolete reservations. Never mutate the simulation's snapshot.
export function fitVisitors(guests: Customer[], hall: GymLayout, routes: Route[]): Customer[] {
  const destinations = new Map(zonesOf(hall).map(z => [z.id, z.spots]));
  const overflow=(g:Customer)=>g.zoneId==='rail' && g.destination.z<0;
  const assigned=(g:Customer)=>g.zoneId ? destinations.get(g.zoneId) : [hall.entrance];
  const current=(g:Customer)=>assigned(g)?.some(p=>same(p,g.destination))||
    !!g.waiting&&hall.zones.some(z=>z.kind==='wall'&&z.id===g.zoneId&&
      z.waitingSpots?.some(row=>row.some(p=>same(p,g.destination))))||
    !!g.sideline&&hall.zones.some(z=>z.kind==='wall'&&z.id===g.zoneId&&
      z.sidelines?.some(pair=>same(pair[g.sideline!.role],g.destination)));
  // Current saves keep all their cached paths, including temporary aisle waits.
  if(guests.every(g=>current(g)||overflow(g)))return guests;
  const reserved=guests.filter(current).map(g=>g.destination);
  return guests.map(g => {
    const spots=assigned(g);
    if (!spots || current(g)) return g;
    const route=routes.find(r=>r.id===g.routeId);
    // Exiting visitors can all share the same door.
    let target:Vec2|undefined;
    if (!g.zoneId) target=hall.entrance;
    else if (overflow(g)) target=g.destination;
    else if (route) target=spots[route.lane];
    else target=spots.filter(p => !reserved.some(r => same(r,p)))
      .sort((a,b) => distance(a,g.destination)-distance(b,g.destination))[0];
    if (!target) return g;
    reserved.push(target);
    const {x,z}=g.position;
    const blocked=[...hall.obstacles,...hall.rooms.flatMap(r=>r.obstacles)].some(o => x>o.left && x<o.right && z>o.back && z<o.front);
    const position = g.activity==='walking' && !blocked ? g.position : {...target};
    const {waypoints: _previousPath, ...visitor}=g;
    return {...visitor, position, destination:{...target}};
  });
}
