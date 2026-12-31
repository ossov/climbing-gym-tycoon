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
  /**
   * For walls at any other angle: radians around y, where 0 faces +z and a quarter turn faces +x.
   * When set, it replaces `facing`, x and z are the middle of the wall's foot, and width is its length.
   */
  turn?: number;
  /** Competition walls are smooth and pale, with large volumes. */
  style?: 'comp';
}

export type Equipment = 'pullUpBar' | 'hangboard' | 'squatRack' | 'dumbbells' | 'bench';

export interface FloorZone extends ZoneBase {
  kind: 'reception' | 'rest' | 'training';
  /** What visitors use at every spot of a training zone. */
  equipment?: Equipment;
  /** Which way they face while training, as for `WallZone.turn`. */
  turn?: number;
}

export type Zone = WallZone | FloorZone;

export interface GymLayout {
  width: number;
  depth: number;
  entrance: Vec2;
  /** Zones and furniture of the main hall, which every game starts with. */
  zones: Zone[];
  obstacles: Footprint[];
  /** Every expansion room, built or not. `GameState.rooms` says which are open. */
  rooms: RoomPlan[];
}

export type RoomId = 'kids' | 'cafe' | 'garden' | 'training' | 'tower' | 'comp';

export interface Edge { from: Vec2; to: Vec2 }

export interface RoomPlan {
  id: RoomId;
  name: string;
  /** Floor corners in order. Must be convex, because visitors walk straight lines inside a room. */
  outline: Vec2[];
  /** The only way in, on the edge shared with `via`. */
  door: Edge;
  /** The room this one is entered from; null is the main hall. */
  via: RoomId | null;
  /** Free-standing boulders with walls all the way round. */
  islands?: { outline: Vec2[]; height: number }[];
  /** Outer edges without a climbing wall. */
  glass: Edge[];
  zones: Zone[];
  obstacles: Footprint[];
}

/** Zones in the main hall and the given rooms. Leave out `rooms` for every zone in the plan. */
export function zonesOf(layout: GymLayout, rooms?: readonly RoomId[]): Zone[] {
  return [...layout.zones, ...layout.rooms.filter((r) => !rooms || rooms.includes(r.id)).flatMap((r) => r.zones)];
}

export interface Footprint { left: number; right: number; back: number; front: number }

// ---------- Game state: written only by the simulation. Must stay plain JSON. ----------

export type Activity = 'walking' | 'checkingIn' | 'climbing' | 'resting' | 'training' | 'landing' | 'celebrating';
export type Archetype = 'Beginner' | 'Gym bro' | 'Comp kid' | 'Regular' | 'Veteran';

export interface Profile {
  id: number;
  name: string;
  kind: Archetype;
  look: number;
  skill: number;
  visits: number;
  sends: number;
  satisfaction: number;
  project: string | null;
  lastVisit: number;
}

export interface Setting {
  grade: number;
  colour: string;
  /** An id from HOLDS in `holds.ts`. */
  holds: import('./holds').HoldId;
}
export interface Route extends Setting {
  id: string;
  name: string;
  zoneId: string;
  lane: number;
  revision: number;
  attempts: number;
  sends: number;
  pending: Setting | null;
}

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
  routeId: string | null;
  duration: number;
  direction: Vec2;
  waypoints?: Vec2[];
  paidPrice: number;
  completes: boolean;
  speech: string;
  speechUntil: number;
}

export type Speed = 0 | 1 | 2 | 4;

export interface DayBook {
  day: number;
  admissions: number;
  income: number;
  resets: number;
  operations: number;
  /** Café takings. */
  sales: number;
  /** One-off spending on new rooms. */
  building: number;
  sends: number;
}

export interface GymEvent {
  id: number;
  tick: number;
  text: string;
  type: 'spend' | 'send' | 'income' | 'notice';
}

export interface GameState {
  tick: number;
  rng: number;
  /** 0 is paused. */
  speed: Speed;
  cash: number;
  dayPassPrice: number;
  nextCustomerId: number;
  customers: Customer[];
  profiles: Record<number, Profile>;
  routes: Route[];
  /** Open expansion rooms, in the order they were built. */
  rooms: RoomId[];
  /** Sets of each hold the gym owns, including those on the walls. */
  holds: Record<import('./holds').HoldId, number>;
  today: DayBook;
  history: DayBook[];
  events: GymEvent[];
  eventId: number;
  priceVersion: number;
  clockVersion: number;
}

// ---------- Commands: the only way a player changes the game ----------

export type PlayerId = 'p1' | 'p2';

export type Command =
  | { type: 'setSpeed'; playerId: PlayerId; speed: Speed; version?: number }
  | { type: 'setDayPassPrice'; playerId: PlayerId; price: number; version?: number }
  | { type: 'resetRoute'; playerId: PlayerId; routeId: string; version: number; grade: number; colour: string;
      /** Leave out to reuse the holds already there. */
      holds?: import('./holds').HoldId }
  | { type: 'buyHolds'; playerId: PlayerId; holds: import('./holds').HoldId }
  | { type: 'buildRoom'; playerId: PlayerId; room: RoomId };

// ---------- World view: implemented by src/world ----------

export interface WorldView {
  /** Called every frame. Must not modify the state. */
  render(state: Readonly<GameState>, deltaSeconds: number): void;
  /** Called with a customer id on click, or null when empty space is clicked. */
  onSelectCustomer(listener: (id: number | null) => void): void;
  onSelectRoute(listener: (id: string) => void): void;
  focusCustomer(id: number | null): void;
  focusRoute(id: string | null): void;
  zoom(factor: number): void;
  recenter(): void;
  setDialogue(visible: boolean): void;
}

export type CreateWorld = (container: HTMLElement, layout: GymLayout) => WorldView;
