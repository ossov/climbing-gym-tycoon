import type { Footprint, GymLayout, RoomPlan, Vec2 } from '../shared/contract';

// Clip the line segment to each open rectangle. Along an edge is walkable.
function clear(a: Vec2, b: Vec2, objects: Footprint[]) {
  return !objects.some(o => {
    let near = 0, far = 1;
    function overlaps(from: number, to: number, low: number, high: number) {
      if (from === to) return from > low && from < high;
      const t0 = (low - from) / (to - from), t1 = (high - from) / (to - from);
      near = Math.max(near, Math.min(t0, t1));
      far = Math.min(far, Math.max(t0, t1));
      return far - near > 1e-8;
    }
    return overlaps(a.x, b.x, o.left, o.right) && overlaps(a.z, b.z, o.back, o.front);
  });
}

// Shortest path over visible corners. Compute once per trip, not per tick.
// The destination is kept separately so it stays reserved during a detour.
export function pathAround(a: Vec2, b: Vec2, objects: Footprint[]): Vec2[] {
  if (clear(a, b, objects)) return [];
  const points = [a, b, ...objects.flatMap(o =>
    [o.left, o.right].flatMap(x => [o.front, o.back].map(z => ({x,z}))))];
  const distances = points.map(() => Infinity);
  const previous = points.map(() => -1);
  const visited = new Set<number>();
  distances[0] = 0;
  for (;;) {
    let next = -1;
    for (let i=0; i<points.length; i++) {
      if (!visited.has(i) && distances[i] < (next < 0 ? Infinity : distances[next])) next=i;
    }
    if (next===1 || next===-1) break;
    visited.add(next);
    const p = points[next];
    points.forEach((q, i) => {
      const score = distances[next]+Math.hypot(p.x-q.x,p.z-q.z);
      if (!visited.has(i) && score < distances[i] && clear(p, q, objects)) {
        previous[i]=next;
        distances[i]=score;
      }
    });
  }
  const via: Vec2[]=[];
  for (let i=previous[1]; i>0; i=previous[i]) via.unshift(points[i]);
  return via;
}

/** Inside or on the edge of a convex outline, whichever way round it is listed. */
export function insideOutline(p: Vec2, outline: Vec2[]) {
  let side = 0;
  return outline.every((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const cross = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    if (Math.abs(cross) < 1e-6) return true;
    side ||= Math.sign(cross);
    return Math.sign(cross) === side;
  });
}

const roomAt = (p: Vec2, layout: GymLayout) => {
  const inHall = Math.abs(p.x) <= layout.width / 2 && Math.abs(p.z) <= layout.depth / 2;
  return inHall ? undefined : layout.rooms.find(r => insideOutline(p, r.outline));
};

/** The rooms from this one back to the main hall. */
function wayOut(room: RoomPlan | undefined, layout: GymLayout) {
  const chain: RoomPlan[] = [];
  for (let r = room; r; r = layout.rooms.find(next => next.id === r!.via)) chain.push(r);
  return chain;
}

/** Where to cross a doorway on the way to a target, keeping clear of the frame. */
function crossing({ door }: RoomPlan, from: Vec2, to: Vec2): Vec2 {
  const dx = door.to.x - door.from.x, dz = door.to.z - door.from.z;
  const px = to.x - from.x, pz = to.z - from.z;
  const cross = dx * pz - dz * px;
  const t = Math.abs(cross) < 1e-9 ? 0.5 : ((from.x - door.from.x) * pz - (from.z - door.from.z) * px) / cross;
  const along = Math.max(0.25, Math.min(0.75, t));
  return { x: door.from.x + dx * along, z: door.from.z + dz * along };
}

/** Waypoints between any two places in the gym, through doorways and around furniture. */
export function pathThrough(a: Vec2, b: Vec2, layout: GymLayout): Vec2[] {
  const out = wayOut(roomAt(a, layout), layout), back = wayOut(roomAt(b, layout), layout);
  // Rooms on both chains are never left, so their doors aren't crossed.
  const leaving = out.filter(r => !back.includes(r)), entering = back.filter(r => !out.includes(r)).reverse();
  const doors = [...leaving, ...entering];
  // Each leg stays in one room: the one being left, then what it opens into.
  const legs = [
    ...leaving.map(r => r.obstacles),
    out.find(r => back.includes(r))?.obstacles ?? layout.obstacles,
    ...entering.map(r => r.obstacles),
  ];
  const via: Vec2[] = [];
  let from = a;
  legs.forEach((obstacles, i) => {
    const to = i < doors.length ? crossing(doors[i], from, b) : b;
    via.push(...pathAround(from, to, obstacles));
    if (i < doors.length) via.push(to);
    from = to;
  });
  return via;
}
