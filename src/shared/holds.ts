// The hold inventory: every type of climbing hold in the game.
//
// To add a hold, add one entry to HOLDS. The shop, route setting, saves, menu
// pictures and 3D walls all read this list. Never rename or remove an id that
// has shipped, because saved gyms refer to it.

export interface HoldPart {
  shape: 'dome' | 'globe' | 'rock' | 'box' | 'wedge' | 'disc' | 'ring';
  /** Position and size for a hold one unit wide: x across, y up, z out from the wall. */
  at: [x: number, y: number, z: number];
  size: [width: number, height: number, depth: number];
  /** Lightens (above 0) or darkens the route's colour, up to about 90 either way. */
  shade?: number;
}

export interface HoldType {
  name: string;
  about: string;
  /** Cost of one set, enough for one route. */
  price: number;
  /** Grades it suits best, from 0 to 8. */
  grades: [easiest: number, hardest: number];
  /** The kind of climber who seeks it out. */
  favours: 'Beginner' | 'Gym bro' | 'Comp kid' | 'Regular' | 'Veteran';
  /** Macros and volumes: fewer, much larger pieces, each held in two places. */
  big?: boolean;
  parts: HoldPart[];
}

export const HOLDS = {
  jug: {
    name: 'Jugs', about: 'Big, deep holds your whole hand wraps around.', price: 180, grades: [0, 3], favours: 'Beginner',
    parts: [{ shape: 'globe', at: [0, -0.04, 0.2], size: [1.1, 0.72, 0.8] },
      { shape: 'box', at: [0, 0.2, 0.42], size: [0.62, 0.14, 0.3], shade: -60 }],
  },
  edge: {
    name: 'Edges', about: 'Flat ledges, a finger pad or two deep.', price: 160, grades: [1, 5], favours: 'Regular',
    parts: [{ shape: 'box', at: [0, 0, 0.17], size: [1.1, 0.36, 0.42] },
      { shape: 'box', at: [0, 0.19, 0.2], size: [0.94, 0.06, 0.3], shade: 40 }],
  },
  crimp: {
    name: 'Crimps', about: 'Tiny edges for fingertips only.', price: 150, grades: [4, 8], favours: 'Veteran',
    parts: [{ shape: 'box', at: [0, -0.02, 0.1], size: [0.84, 0.2, 0.28] },
      { shape: 'box', at: [0, 0.09, 0.13], size: [0.7, 0.05, 0.2], shade: 45 }],
  },
  sloper: {
    name: 'Slopers', about: 'Smooth and rounded, held by friction alone.', price: 240, grades: [3, 8], favours: 'Comp kid',
    parts: [{ shape: 'dome', at: [0, 0, 0.12], size: [1.4, 1.1, 0.72] }],
  },
  pinch: {
    name: 'Pinches', about: 'Squeezed between thumb and fingers.', price: 200, grades: [2, 7], favours: 'Gym bro',
    parts: [{ shape: 'globe', at: [0, 0, 0.22], size: [0.46, 1.2, 0.74] },
      { shape: 'box', at: [0, 0, 0.52], size: [0.12, 0.8, 0.16], shade: 45 }],
  },
  pocket: {
    name: 'Pockets', about: 'Holes that fit two or three fingers.', price: 190, grades: [3, 8], favours: 'Veteran',
    parts: [{ shape: 'globe', at: [0, 0, 0.16], size: [1.05, 0.9, 0.62] },
      { shape: 'dome', at: [0, 0.02, 0.4], size: [0.44, 0.3, 0.2], shade: -90 }],
  },
  sidepull: {
    name: 'Sidepulls', about: 'Pulled sideways while leaning away. Pushed outwards, it’s a gaston.', price: 180, grades: [2, 6], favours: 'Regular',
    parts: [{ shape: 'globe', at: [-0.05, 0, 0.18], size: [0.6, 1.15, 0.64] },
      { shape: 'box', at: [0.17, 0, 0.36], size: [0.12, 0.7, 0.24], shade: -60 }],
  },
  undercling: {
    name: 'Underclings', about: 'Gripped from below and pulled up on.', price: 180, grades: [2, 6], favours: 'Veteran',
    parts: [{ shape: 'globe', at: [0, 0.06, 0.2], size: [1.1, 0.68, 0.74] },
      { shape: 'box', at: [0, -0.2, 0.38], size: [0.66, 0.14, 0.26], shade: -60 }],
  },
  horn: {
    name: 'Horns', about: 'Friendly spikes to grab like a handle.', price: 170, grades: [0, 3], favours: 'Beginner',
    parts: [{ shape: 'globe', at: [0, -0.12, 0.16], size: [0.8, 0.62, 0.5] },
      { shape: 'globe', at: [0, 0.18, 0.4], size: [0.36, 0.72, 0.44], shade: 25 }],
  },
  tufa: {
    name: 'Tufas', about: 'Long ribs, like the ones on limestone cliffs.', price: 260, grades: [3, 7], favours: 'Gym bro',
    parts: [{ shape: 'globe', at: [-0.08, 0, 0.2], size: [0.34, 1.7, 0.64] },
      { shape: 'globe', at: [0.16, -0.3, 0.14], size: [0.28, 1, 0.42], shade: -25 }],
  },
  jib: {
    name: 'Jibs', about: 'Tiny screw-on chips. Trust your feet.', price: 90, grades: [5, 8], favours: 'Veteran',
    parts: [{ shape: 'rock', at: [0, 0, 0.09], size: [0.46, 0.38, 0.32] }],
  },
  ball: {
    name: 'Round macros', about: 'Huge half-spheres to press, hug and jump to.', price: 520, grades: [2, 7], favours: 'Comp kid', big: true,
    parts: [{ shape: 'dome', at: [0, 0, 0.1], size: [1.05, 1.05, 0.9] }],
  },
  dual: {
    name: 'Dual-texture macros', about: 'Grippy in the middle, glassy at the rim.', price: 640, grades: [4, 8], favours: 'Comp kid', big: true,
    parts: [{ shape: 'disc', at: [0, 0, 0.07], size: [1.15, 1.15, 0.16], shade: 70 },
      { shape: 'dome', at: [0, 0, 0.12], size: [0.92, 0.92, 0.72] }],
  },
  donut: {
    name: 'Donuts', about: 'Giant rings with a hole to grab through.', price: 580, grades: [1, 5], favours: 'Beginner', big: true,
    parts: [{ shape: 'ring', at: [0, 0, 0.16], size: [1.1, 1.1, 1.3] }],
  },
  volume: {
    name: 'Volumes', about: 'Large pyramids that change the shape of the wall.', price: 450, grades: [3, 8], favours: 'Regular', big: true,
    parts: [{ shape: 'wedge', at: [0, 0, 0.24], size: [1.35, 1.35, 0.5] }],
  },
} satisfies Record<string, HoldType>;

export type HoldId = keyof typeof HOLDS;
export const HOLD_IDS = Object.keys(HOLDS) as HoldId[];
export const holdType = (id: HoldId): HoldType => HOLDS[id];
export const isHold = (id: unknown): id is HoldId => typeof id === 'string' && Object.hasOwn(HOLDS, id);
