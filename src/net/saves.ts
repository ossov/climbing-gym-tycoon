import { initialRoutes } from '../sim/routes';
import { HOLD_COLOURS } from '../shared/palette';
import type { GameState, Route } from '../shared/contract';
import { HOLD_IDS, isHold } from '../shared/holds';
import { holdsFor, setsInUse, STARTING_SPARES } from '../sim/holds';
import { ROOM_IDS, ROOM_RULES, roomRoutes } from '../sim/rooms';

const format = 1;
const slot = 'highline.gym.1';
export function encodeSave(state: Readonly<GameState>) {
  return JSON.stringify({format,state});
}

/** Rooms can be redesigned between versions. Keep the routes that still exist and add the new ones. */
function upgradeRooms(state:GameState,plan:Route[]) {
  const first=initialRoutes().length;
  const same=(a?:Route,b?:Route)=>!!a&&!!b&&a.id===b.id&&a.name===b.name&&a.zoneId===b.zoneId;
  if(state.routes.length===plan.length&&plan.every((r,i)=>i<first||same(state.routes[i],r)))return;
  const old=state.routes;
  state.routes=[...old.slice(0,first),...plan.slice(first).map(r=>old.find(o=>same(o,r))??r)];
  // Walls may have moved, so everyone works out their way again. Those on a lost route head home.
  const lost=(id:unknown)=>typeof id==='string'&&!state.routes.some(r=>r?.id===id&&old.includes(r));
  for(const c of Array.isArray(state.customers)?state.customers:[]){
    delete c.waypoints;
    if(lost(c.routeId))Object.assign(c,{zoneId:null,routeId:null,activity:'walking',ticksLeft:0,duration:0});
  }
  for(const p of Object.values(state.profiles??{}))if(lost(p.project))p.project=null;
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
  if(Array.isArray(state.routes))upgradeRooms(state,routes);
  // Saves from before the hold inventory get the usual holds on each route.
  if(Array.isArray(state.routes)){
    state.routes.forEach((r,i)=>{
      if(r&&!isHold(r.holds)&&routes[i])r.holds=routes[i].holds;
      if(r?.pending&&!isHold(r.pending.holds))r.pending.holds=r.holds;
    });
    const owned:Partial<GameState['holds']>=state.holds??holdsFor(routes,STARTING_SPARES);
    // Hold types added since the save start at none.
    state.holds=Object.fromEntries(HOLD_IDS.map(id=>{
      const count=owned[id]??0;
      if(!Number.isSafeInteger(count)||count<0)throw new Error('Incompatible or incomplete gym save');
      return [id,Math.max(count,setsInUse(state.routes.filter(Boolean),id))];
    })) as GameState['holds'];
  }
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
  let json:string|null=null;
  try {
    json=localStorage.getItem(slot);
    return json ? decodeSave(json) : null;
  } catch {
    // The new game will save over this one, so keep a copy.
    try {if(json)localStorage.setItem(slot+'.unreadable',json);} catch {/* Storage is full or blocked. */}
    return null;
  }
}

export function writeSolo(state: GameState): boolean {
  try {
    localStorage.setItem(slot,encodeSave(state));
    return true;
  } catch {return false;}
}
