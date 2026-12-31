import type { Equipment, Footprint, RoomId, RoomPlan, Vec2, WallZone } from '../shared/contract';
import { foldWalls, type Fold, type FoldedRun, type Profile, type Relief } from './folds';

// The six expansion rooms. Every game has the same rooms in the same places.
// Written in metres from the main hall's back left corner, then centred on the
// hall. Each outline must stay convex: visitors walk straight lines inside it.

type Point = [number, number];
const HALL_CENTRE = { x: 14, z: 10 };
const at = ([x, z]: Point): Vec2 => ({ x: x - HALL_CENTRE.x, z: z - HALL_CENTRE.z });
const box = (left: number, back: number, right: number, front: number): Footprint => ({
  left: left - HALL_CENTRE.x, right: right - HALL_CENTRE.x,
  back: back - HALL_CENTRE.z, front: front - HALL_CENTRE.z,
});

interface WallSpec {
  name: string;
  from: Point;
  to: Point;
  lanes: number;
  angle: WallZone['angle'];
  height: number;
  discipline?: WallZone['discipline'];
  style?: WallZone['style'];
  /** A point the climbing side looks at. Defaults to the middle of the room. */
  towards?: Point;
}

interface RoomSpec {
  id: RoomId;
  name: string;
  via: RoomId | null;
  outline: Point[];
  door: [Point, Point];
  glass: [Point, Point][];
  walls: WallSpec[];
  /** Joins consecutive walls, starting at index `first`, into one folded surface. */
  folded?: { first: number; count: number; run: FoldedRun }[];
  rest: { name: string; spots: Point[] };
  islands?: { outline: Point[]; height: number }[];
  stations?: { name: string; equipment: Equipment; turn: number; spots: Point[] }[];
  obstacles: Footprint[];
}

function wall(id: string, spec: WallSpec, middle: Vec2): WallZone {
  const from = at(spec.from), to = at(spec.to);
  const x = (from.x + to.x) / 2, z = (from.z + to.z) / 2;
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  let nx = -(to.z - from.z) / length, nz = (to.x - from.x) / length;
  const target = spec.towards ? at(spec.towards) : middle;
  if (nx * (target.x - x) + nz * (target.z - z) < 0) { nx = -nx; nz = -nz; }
  const out = spec.angle === 'overhang' ? 2.2 : 1.35;
  return {
    id, name: spec.name, kind: 'wall', angle: spec.angle, discipline: spec.discipline ?? 'boulder',
    height: spec.height, style: spec.style, facing: '+z', turn: Math.atan2(nx, nz), x, z, width: length - 0.12, depth: 4,
    spots: Array.from({ length: spec.lanes }, (_, lane) => {
      const along = ((lane + 0.5) / spec.lanes - 0.5) * (length - 0.12);
      return { x: x + along * nz + out * nx, z: z - along * nx + out * nz };
    }),
  };
}

/** The shape of every folded wall, by zone id. Other walls are flat panels. */
export const RELIEFS = new Map<string, Relief>();

function room(spec: RoomSpec): RoomPlan {
  const outline = spec.outline.map(at);
  const middle = {
    x: outline.reduce((n, p) => n + p.x, 0) / outline.length,
    z: outline.reduce((n, p) => n + p.z, 0) / outline.length,
  };
  const walls = spec.walls.map((w, i) => wall(spec.id + '-' + (i + 1), w, middle));
  for (const { first, count, run } of spec.folded ?? []) {
    const placed = walls.slice(first, first + count)
      .map((zone, i) => ({ zone, from: at(spec.walls[first + i].from), to: at(spec.walls[first + i].to) }));
    for (const [id, relief] of foldWalls(run, placed)) RELIEFS.set(id, relief);
  }
  return {
    id: spec.id, name: spec.name, via: spec.via, outline,
    door: { from: at(spec.door[0]), to: at(spec.door[1]) },
    glass: spec.glass.map(([from, to]) => ({ from: at(from), to: at(to) })),
    obstacles: spec.obstacles,
    islands: spec.islands?.map(({ outline: ring, height }) => ({ outline: ring.map(at), height })),
    zones: [
      ...walls,
      ...(spec.stations ?? []).map(({ name, equipment, turn, spots }) => {
        const points = spots.map(at);
        const mean = (key: 'x' | 'z') => points.reduce((n, p) => n + p[key], 0) / points.length;
        return { id: spec.id + '-' + equipment, name, kind: 'training' as const, equipment, turn, x: mean('x'), z: mean('z'),
          width: 2, depth: 2, spots: points };
      }),
      { id: spec.id + '-rest', name: spec.rest.name, kind: 'rest', ...middle, width: 4, depth: 4, spots: spec.rest.spots.map(at) },
    ],
  };
}

// The boulder garden's island: a ring of eight walls, close to round.
const ISLAND_AT: Point = [15, -9];
const ISLAND_HEIGHT = 4.2;
const ISLAND = Array.from({ length: 8 }, (_, i): Point => {
  const turn = (i + 0.5) * Math.PI / 4;
  return [ISLAND_AT[0] + 3.3 * Math.cos(turn), ISLAND_AT[1] + 3.3 * Math.sin(turn)];
});

const fold = (at: number, paint: string, ...profile: Profile): Fold => ({ at, paint, profile });

// Shapes and colours drawn from photos of modern bouldering gyms. The island is
// a leaning, angular boulder: easy slabs to the south, a prow to the north west.
const ISLAND_FOLDS: FoldedRun = {
  closed: true,
  colours: { w: '#efece2', m: '#8fc9bd', t: '#4f9c98', n: '#2f4a63', o: '#ee8a4a' },
  folds: [
    fold(0, 'nwwwww', .1, 1.2, .35, 2.6, .3, 3.9, -.2),
    fold(.5, 'nnwwwm', .3, 1.3, .15, 2.6, -.2, 3.6, -.7),
    fold(1, 'nwwmmm', .5, 1.2, .4, 2.4, 0, 3.4, -.5),
    fold(1.5, 'wwwwmw', .2, 1.1, 0, 2.4, -.4, 3.3, -.9),
    fold(2, 'wmmmww', .4, 1.3, .5, 2.6, .2, 3.7, -.2),
    fold(2.5, 'mmmttt', 0, 1.2, .1, 2.6, .2, 3.9, .1),
    fold(3, 'mttttn', -.2, 1.2, .3, 2.7, .6, 4.2, .6),
    fold(3.5, 'tnnnno', -.3, 1.2, .1, 2.8, .8, 4.4, 1),
    fold(4, 'nnnoon', -.4, 1.1, .4, 2.8, 1.1, 4.7, 1.2),
    fold(4.5, 'nnonnn', -.2, 1.3, .2, 2.9, .9, 4.6, 1),
    fold(5, 'nwwwwn', -.3, 1.2, .3, 2.7, .9, 4.5, .9),
    fold(5.5, 'wwwmww', 0, 1.2, 0, 2.7, .5, 4.2, .7),
    fold(6, 'wmmmmw', .1, 1.2, .5, 2.7, .6, 4.1, .4),
    fold(6.5, 'mmttmm', 0, 1.2, .1, 2.6, .1, 4, .1),
    fold(7, 'mttwww', .2, 1.3, .4, 2.7, .4, 4.1, 0),
    fold(7.5, 'nnwwww', .1, 1.2, 0, 2.6, .2, 4, 0),
  ],
};
// The back wall runs unbroken from steep waves on the left to slabs on the right.
const GARDEN_FOLDS: FoldedRun = {
  colours: { w: '#efece2', m: '#8fc9bd', t: '#4f9c98', n: '#2f4a63', o: '#ee8a4a', p: '#e6c08c' },
  folds: [
    fold(0, 'wwwwwm', .2, 1.4, .25, 3.4, .5, 4.6, .9),
    fold(.3, 'nwwmmm', .15, 1.2, .5, 3, 1.6, 5.2, 2.2),
    fold(.5, 'nnmmmt', .5, 1.6, .3, 3.4, .9, 5.6, 1.7),
    fold(.78, 'nnnttt', .15, 1, .6, 3.4, 2, 5.6, 2.5),
    fold(1, 'nnnnto', .2, 1.3, .5, 3.2, 1.5, 5.6, 2.1),
    fold(1.3, 'nnnoon', .15, 1.1, .4, 3.2, 1.8, 5.4, 2.6),
    fold(1.65, 'nnoonn', .2, 1.5, .6, 3.3, 1.8, 5.2, 2.5),
    fold(1.85, 'nwwwwp', .7, 1.6, .9, 3.2, 1.3, 5.2, 1.5),
    fold(2, 'wwwwpp', .9, 1.6, .8, 3.2, .7, 5, .6),
    fold(2.35, 'pwwwww', 1.3, 1.6, 1, 3.3, .55, 4.8, .2),
    fold(2.6, 'pppwww', 1, 1.4, .95, 3.1, .7, 4.6, .3),
    fold(2.8, 'ppppwm', 1.4, 1.8, 1.15, 3.2, .6, 4.4, .25),
    fold(3, 'pwwmmm', 1, 1.6, .75, 3.2, .5, 4.6, .3),
    fold(3.3, 'wwwwmw', 1.4, 1.7, 1.1, 3.2, .6, 5, .25),
    fold(3.55, 'twwwww', 1, 1.5, .9, 3, .65, 4.7, .3),
    fold(3.8, 'ttmwww', 1.4, 1.7, 1, 3.2, .5, 4.4, .25),
    fold(4, '', .6, 1.6, .5, 3.2, .35, 4.2, .2),
  ],
};
// A competition wall is one wide, pale stage backdrop with a few huge facets.
const COMP_FOLDS: FoldedRun = {
  banner: .75,
  colours: { l: '#d5d8d6', g: '#bcc2c3', d: '#353d47', b: '#3565a8' },
  folds: [
    fold(0, 'dlllll', .3, 1.9, .3, 3.8, .3, 5.4, .3),
    fold(.5, 'lllggg', .2, 1.7, .6, 3.6, .5, 5.6, .9),
    fold(1, 'dllllg', .3, 1.9, .5, 3.9, 1.2, 5.8, 1.5),
    fold(1.4, 'ddllll', .2, 1.6, .5, 3.4, 1.4, 5.8, 2.2),
    fold(1.7, 'ddddgg', .3, 2, .8, 4, 1.7, 5.8, 2.1),
    fold(2, 'glllll', .7, 1.8, .8, 3.8, 1.1, 5.8, 1.2),
    fold(2.45, 'llllgl', 1.5, 2, 1.1, 3.8, .6, 5.8, .3),
    fold(2.7, 'ldllll', 1, 2, .95, 4, .6, 5.8, .3),
    fold(3, '', 1.3, 1.8, .9, 3.8, .4, 5.6, .2),
  ],
};

export const ROOMS: RoomPlan[] = [
  room({
    id: 'kids', name: 'Kids’ corner', via: null,
    outline: [[28, 13], [36, 13], [39, 16], [39, 19], [36, 22], [30, 22], [28, 20]],
    door: [[28, 15.6], [28, 17.2]],
    glass: [[[28, 13], [36, 13]], [[39, 19], [36, 22]], [[36, 22], [30, 22]], [[30, 22], [28, 20]]],
    walls: [
      { name: 'Little slab', from: [36, 13], to: [39, 16], lanes: 2, angle: 'slab', height: 3.6 },
      { name: 'Animal wall', from: [39, 16], to: [39, 19], lanes: 1, angle: 'vertical', height: 3.6 },
    ],
    rest: { name: 'Kids’ corner', spots: [[30, 14.6], [31.4, 19.4], [33.6, 20.6]] },
    obstacles: [box(31.6, 15.6, 33.4, 17)],
  }),
  room({
    id: 'cafe', name: 'Café', via: null,
    outline: [[3, 20], [17, 20], [17, 25], [13, 29], [7, 29], [3, 25]],
    door: [[10.4, 20], [12.5, 20]],
    glass: [[[17, 20], [17, 25]], [[17, 25], [13, 29]], [[13, 29], [7, 29]], [[7, 29], [3, 25]], [[3, 25], [3, 20]]],
    walls: [],
    rest: {
      name: 'Café',
      spots: [[5.5, 25], [7.7, 25], [8.9, 26.2], [11.1, 26.2], [12.5, 24.2], [14.7, 24.2], [6.2, 22.6], [8.2, 22.6]],
    },
    obstacles: [box(5, 21, 9.5, 22), box(6, 24.4, 7.2, 25.6), box(9.4, 25.6, 10.6, 26.8), box(13, 23.6, 14.2, 24.8)],
  }),
  room({
    id: 'garden', name: 'Boulder garden', via: null,
    outline: [[3, 0], [3, -10], [9, -18], [23, -18], [29, -12], [29, 0]],
    door: [[22.6, 0], [24.6, 0]],
    glass: [[[3, 0], [3, -10]], [[29, -12], [29, 0]]],
    walls: [
      ...ISLAND.map((from, i): WallSpec => {
        const to = ISLAND[(i + 1) % ISLAND.length];
        // Every face looks away from the middle of the island.
        const towards: Point = [from[0] + to[0] - ISLAND_AT[0], from[1] + to[1] - ISLAND_AT[1]];
        return { name: 'Island ' + ['south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east'][i],
          from, to, towards, lanes: 1, angle: 'vertical', height: ISLAND_HEIGHT };
      }),
      { name: 'The wave', from: [3, -10], to: [9, -18], lanes: 2, angle: 'overhang', height: 5.6 },
      { name: 'The big roof', from: [9, -18], to: [16, -18], lanes: 2, angle: 'overhang', height: 5.6 },
      { name: 'Long slab', from: [16, -18], to: [23, -18], lanes: 2, angle: 'slab', height: 5 },
      { name: 'Corner slab', from: [23, -18], to: [29, -12], lanes: 2, angle: 'slab', height: 5 },
    ],
    folded: [{ first: 0, count: 8, run: ISLAND_FOLDS }, { first: 8, count: 4, run: GARDEN_FOLDS }],
    islands: [{ outline: ISLAND, height: ISLAND_HEIGHT }],
    rest: { name: 'Boulder garden', spots: [[5.5, -2.5], [8.5, -2.2], [12, -2], [18.5, -2.2], [26, -3], [26.5, -7], [5, -7]] },
    obstacles: [box(11.9, -10.35, 18.1, -7.65), box(13.65, -12.1, 16.35, -5.9), box(12.8, -11.2, 17.2, -6.8)],
  }),
  room({
    id: 'comp', name: 'Competition wing', via: null,
    outline: [[28, 0], [41, 0], [43, 4], [43, 9], [39, 13], [28, 13]],
    door: [[28, 2.75], [28, 4.7]],
    glass: [[[28, 0], [41, 0]], [[39, 13], [28, 13]]],
    walls: [
      { name: 'Qualifier', from: [41, 0], to: [43, 4], lanes: 1, angle: 'vertical', height: 5.8, style: 'comp' },
      { name: 'Finals wall', from: [43, 4], to: [43, 9], lanes: 1, angle: 'overhang', height: 5.8, style: 'comp' },
      { name: 'Coordination slab', from: [43, 9], to: [39, 13], lanes: 2, angle: 'slab', height: 5.8, style: 'comp' },
    ],
    folded: [{ first: 0, count: 3, run: COMP_FOLDS }],
    rest: { name: 'Competition stands', spots: [[31, 3], [31.5, 9.2], [34.3, 6.5], [33.8, 11.2], [36.4, 2.6]] },
    obstacles: [box(30, 5.2, 33.5, 8)],
  }),
  room({
    id: 'training', name: 'Training room', via: 'comp',
    outline: [[29, 0], [29, -10], [38, -10], [41, -6], [41, 0]],
    door: [[34, 0], [36, 0]],
    glass: [[[29, 0], [29, -10]], [[29, -10], [38, -10]], [[38, -10], [41, -6]], [[41, -6], [41, 0]], [[41, 0], [29, 0]]],
    walls: [],
    stations: [
      { name: 'Hangboards', equipment: 'hangboard', turn: Math.PI, spots: [[30.3, -9.1], [31.9, -9.1], [33.5, -9.1]] },
      { name: 'Pull-up bars', equipment: 'pullUpBar', turn: Math.PI, spots: [[35.4, -8.7], [37.1, -8.7]] },
      { name: 'Squat racks', equipment: 'squatRack', turn: Math.PI / 2, spots: [[39.3, -4.9], [39.3, -2.4]] },
      { name: 'Dumbbells', equipment: 'dumbbells', turn: -Math.PI / 2, spots: [[30.6, -6.1], [30.6, -4.5], [30.6, -2.9]] },
      { name: 'Weight benches', equipment: 'bench', turn: 0, spots: [[33.6, -3.9], [36.2, -3.9]] },
    ],
    rest: { name: 'Training room', spots: [[32, -1.3], [37.6, -0.9]] },
    obstacles: [
      box(29.4, -9.6, 34.4, -9.35), box(34.62, -8.8, 34.78, -8.6), box(36.1, -8.8, 36.4, -8.6), box(37.72, -8.8, 37.88, -8.6),
      box(39.7, -5.6, 40, -1.7), box(29.2, -6.9, 29.8, -2.1), box(33.3, -5.3, 33.9, -4.2), box(35.9, -5.3, 36.5, -4.2),
    ],
  }),
  room({
    id: 'tower', name: 'Rope tower', via: null,
    outline: [[0, 9], [-4, 6], [-9, 6], [-13, 10], [-13, 16], [-9, 20], [0, 20]],
    door: [[0, 17.1], [0, 19.2]],
    glass: [[[0, 9], [-4, 6]], [[-9, 20], [0, 20]]],
    walls: [
      { name: 'Tower north', from: [-4, 6], to: [-9, 6], lanes: 2, angle: 'vertical', height: 12, discipline: 'topRope' },
      { name: 'Tower prow', from: [-9, 6], to: [-13, 10], lanes: 1, angle: 'overhang', height: 12, discipline: 'lead' },
      { name: 'Tower west', from: [-13, 10], to: [-13, 16], lanes: 2, angle: 'vertical', height: 12, discipline: 'autobelay' },
      { name: 'Tower roof', from: [-13, 16], to: [-9, 20], lanes: 1, angle: 'overhang', height: 12, discipline: 'lead' },
    ],
    rest: { name: 'Rope tower', spots: [[-4, 11], [-4, 14], [-5.5, 17.6], [-7, 13]] },
    obstacles: [box(-3.2, 11.4, -2.2, 14.6)],
  }),
];
