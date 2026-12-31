import type { Footprint, Vec2 } from '../shared/contract';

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
