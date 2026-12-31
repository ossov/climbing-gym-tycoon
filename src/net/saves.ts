import { initialRoutes } from '../sim/routes';
import { HOLD_COLOURS } from '../shared/palette';
import type { GameState } from '../shared/contract';
import { ROOM_IDS, ROOM_RULES, roomRoutes } from '../sim/rooms';

const format = 1;
const slot = 'highline.gym.1';
export function encodeSave(state: Readonly<GameState>) {
  return JSON.stringify({format,state});
}

export function decodeSave(json: string): GameState {
  const data = JSON.parse(json);
  const state: GameState = data?.state;
  // Saves from before expansion rooms have none, and no café or building totals.
  if(state) {
    state.rooms ??= [];
    for(const book of [state.today,...(Array.isArray(state.history)?state.history:[])])if(book){book.sales ??= 0;book.building ??= 0;}
  }
  const rooms=state?.rooms;
  if(!Array.isArray(rooms) || rooms.some((id,i)=>!ROOM_IDS.includes(id) || rooms.indexOf(id)!==i ||
    (ROOM_RULES[id].requires && !rooms.slice(0,i).includes(ROOM_RULES[id].requires!)))) {
    throw new Error('Incompatible or incomplete gym save');
  }
  const routes=[...initialRoutes(),...rooms.flatMap(roomRoutes)];
  if(data?.format !== format || !state || !Number.isSafeInteger(state.tick) || state.tick < 0 ||
    ![0,1,2,4].includes(state.speed) || !Number.isFinite(state.cash) || !Number.isInteger(state.rng) ||
    !Number.isSafeInteger(state.dayPassPrice) || !Array.isArray(state.routes) ||
    state.routes.length !== routes.length || !routes.every((r,i) => {
      const test=state.routes[i];
      return test?.id===r.id && test.zoneId===r.zoneId && test.name===r.name && test.lane===r.lane &&
        Number.isInteger(test.grade) && test.grade>=0 && test.grade<=8 && HOLD_COLOURS.some(c=>c===test.colour);
    }) || !state.profiles || !Array.isArray(state.customers) || !state.customers.every(c => {
      const profile=state.profiles[c.id];
      return !!profile && c.name===profile.name && Number.isFinite(profile.skill) &&
        Number.isFinite(c.position?.x) && Number.isFinite(c.position?.z) &&
        Number.isFinite(c.destination?.x) && Number.isFinite(c.destination?.z) &&
        Number.isFinite(c.direction?.x) && Number.isFinite(c.direction?.z) &&
        (!c.routeId||routes.some(r=>r.id===c.routeId));
    }) || !Array.isArray(state.events) || !Array.isArray(state.history) || !state.today) {
    throw new Error('Incompatible or incomplete gym save');
  }
  return state;
}

export function loadSolo(): GameState | null {
  try {
    const json=localStorage.getItem(slot);
    return json ? decodeSave(json) : null;
  } catch {
    return null;
  }
}

export function writeSolo(state: GameState): boolean {
  try {
    localStorage.setItem(slot,encodeSave(state));
    return true;
  } catch {return false;}
}
