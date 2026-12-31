import type { Vec2, WallZone } from '../shared/contract';

// Folded climbing walls, like those in real bouldering gyms: one continuous
// surface of flat facets that change angle along the wall and on the way up.

/** How far the wall stands out from its foot line: at the floor, then [height, out] three times. */
export type Profile = [number, number, number, number, number, number, number];
/**
 * One fold line. `at` counts walls along the run: 1 is the corner between the first and second.
 * `paint` colours the facets up to the next fold, bottom to top, two letters per level.
 */
export interface Fold { at: number; profile: Profile; paint: string }
export interface FoldedRun {
  colours: Record<string, string>;
  folds: Fold[];
  /** The last wall joins the first, as on an island. */
  closed?: boolean;
  /** Height of a coloured band along the top. */
  banner?: number;
}
export type Point3 = [x: number, y: number, z: number];
export interface Facet { points: [Point3, Point3, Point3]; colour: string }
/** A wall's surface in its own space: x along it, y up, z out. */
export interface Relief {
  facets: Facet[];
  /** The top edge from left to right, and the same line at the back of the wall. */
  top: Point3[];
  back: Point3[];
  /** The wall's two side edges, from the floor up. */
  sides: [Point3[], Point3[]];
  /** Outlines of the exposed ends of a run. */
  ends: Point3[][];
  banner: number;
}

interface Placed { zone: WallZone; from: Vec2; to: Vec2 }
const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.z * b.z;

export function foldWalls({ colours, folds, closed, banner = 0 }: FoldedRun, walls: Placed[]): [string, Relief][] {
  const normals = walls.map(({ zone }) => ({ x: Math.sin(zone.turn!), z: Math.cos(zone.turn!) }));
  return walls.map(({ zone, from, to }, i) => {
    const normal = normals[i], along = { x: normal.z, z: -normal.x };
    const local = (p: Vec2) => dot({ x: p.x - zone.x, z: p.z - zone.z }, along);
    /** Sideways shift per metre out, so both walls at a corner meet on one line. */
    const mitre = (end: number) => {
      const n = normals[closed ? (i + end + walls.length) % walls.length : i + end];
      return n ? dot(n, along) / (1 + dot(n, normal)) : 0;
    };
    const mine = folds.filter(f => f.at >= i && f.at <= i + 1);
    if (closed && i === walls.length - 1) mine.push({ ...folds[0], at: walls.length });
    const columns = mine.map(({ at, profile: [foot, ...rest] }) => {
      const t = at - i, x = local({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
      const lean = t === 0 ? mitre(-1) : t === 1 ? mitre(1) : 0;
      const levels = [[0, foot], [rest[0], rest[1]], [rest[2], rest[3]], [rest[4], rest[5]]];
      return { x, points: levels.map(([y, out]): Point3 => [x + out * lean, y, out]) };
    });
    const facets: Facet[] = [];
    for (let c = 0; c + 1 < columns.length; c++) for (let level = 0; level < 3; level++) {
      const a = columns[c].points[level], b = columns[c + 1].points[level];
      const e = columns[c + 1].points[level + 1], d = columns[c].points[level + 1];
      const [low, high] = mine[c].paint.slice(level * 2, level * 2 + 2);
      // Alternate the diagonals so the facets make large kites, not a grid.
      if ((c + level) % 2) facets.push({ points: [a, b, d], colour: colours[low] }, { points: [b, e, d], colour: colours[high] });
      else facets.push({ points: [a, b, e], colour: colours[low] }, { points: [a, e, d], colour: colours[high] });
    }
    const ends = closed ? [] : [...(i === 0 ? [columns[0]] : []), ...(i === walls.length - 1 ? [columns[columns.length - 1]] : [])]
      .map(({ x, points }) => [[x, 0, 0] as Point3, ...points, [x, points[3][1], 0] as Point3]);
    return [zone.id, {
      facets, ends, banner,
      sides: [columns[0].points, columns[columns.length - 1].points],
      top: columns.map(c => c.points[3]),
      back: columns.map(({ x, points }): Point3 => [x, points[3][1], 0]),
    }];
  });
}

/** Where the surface is at a place on the wall, and which way it leans there. */
export function surfaceAt({ facets }: Relief, x: number, y: number) {
  let best = -Infinity, found = { z: 0, pitch: 0, yaw: 0 };
  for (const { points: [a, b, c] } of facets) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    const v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area;
    const w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
    const inside = Math.min(1 - v - w, v, w);
    if (inside <= best) continue;
    best = inside;
    const across = ((b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1])) / area;
    const rise = ((c[2] - a[2]) * (b[0] - a[0]) - (b[2] - a[2]) * (c[0] - a[0])) / area;
    found = { z: a[2] + v * (b[2] - a[2]) + w * (c[2] - a[2]), yaw: Math.atan2(-across, 1), pitch: Math.atan2(rise, Math.hypot(1, across)) };
  }
  return found;
}

/** The left and right limits of a wall at some height. Corners lean, so these change on the way up. */
export function edgesAt({ sides }: Relief, y: number) {
  return sides.map(points => {
    const i = Math.max(1, points.findIndex(p => p[1] >= y)), a = points[i - 1], b = points[i];
    return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1])));
  }).sort((a, b) => a - b) as [number, number];
}

/** Height of the top edge above a place on the wall. */
export function topAt({ top }: Relief, x: number) {
  const rising = top[0][0] < top[top.length - 1][0] ? top : [...top].reverse();
  const i = Math.max(1, rising.findIndex(p => p[0] >= x)), [a, b] = [rising[i - 1], rising[i]];
  return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0])));
}
