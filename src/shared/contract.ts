/**
 * The contract between the simulation, the world and the UI.
 * Both sides depend on this file. Change it in its own small PR (see AGENTS.md).
 *
 * Units: metres. x and z are the floor, y is up, the origin is the room's centre.
 */

export interface Vec2 {
  x: number;
  z: number;
}

// ---------- Gym layout: written by the world, read by the simulation ----------

export type WallAngle = 'slab' | 'vertical' | 'overhang';
export type Discipline = 'boulder' | 'topRope' | 'lead' | 'autobelay';

interface ZoneBase {
  id: string;
  name: string;
  /** Centre of the zone's floor area. */
  x: number;
  z: number;
  width: number;
  depth: number;
  /** Places a person can stand. Must not be empty. */
  spots: Vec2[];
}

export interface WallZone extends ZoneBase {
  kind: 'wall';
  angle: WallAngle;
  discipline: Discipline;
  height: number;
  /** Direction the climbing surface faces. */
  facing: '+x' | '+z';
}

export interface FloorZone extends ZoneBase {
  kind: 'reception' | 'rest';
}

export type Zone = WallZone | FloorZone;

export interface GymLayout {
  width: number;
  depth: number;
  entrance: Vec2;
  zones: Zone[];
}

// ---------- Game state: written only by the simulation. Must stay plain JSON. ----------

export type Activity = 'walking' | 'checkingIn' | 'climbing' | 'resting';

export interface Customer {
  id: number;
  name: string;
  position: Vec2;
  destination: Vec2;
  /** Zone they are in or walking to; null when heading for the exit. */
  zoneId: string | null;
  activity: Activity;
  /** Ticks left in the current activity. */
  ticksLeft: number;
  climbsLeft: number;
}

export type Speed = 0 | 1 | 2 | 4;

export interface GameState {
  tick: number;
  rng: number;
  /** 0 is paused. */
  speed: Speed;
  cash: number;
  dayPassPrice: number;
  nextCustomerId: number;
  customers: Customer[];
}

// ---------- Commands: the only way a player changes the game ----------

export type PlayerId = 'p1' | 'p2';

export type Command =
  | { type: 'setSpeed'; playerId: PlayerId; speed: Speed }
  | { type: 'setDayPassPrice'; playerId: PlayerId; price: number };

// ---------- World view: implemented by src/world ----------

export interface WorldView {
  /** Called every frame. Must not modify the state. */
  render(state: Readonly<GameState>, deltaSeconds: number): void;
  /** Called with a customer id on click, or null when empty space is clicked. */
  onSelectCustomer(listener: (id: number | null) => void): void;
}

export type CreateWorld = (container: HTMLElement, layout: GymLayout) => WorldView;
