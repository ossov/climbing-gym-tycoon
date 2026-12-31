import type { GameState, Route, Setting } from '../shared/contract';
import { HOLD_COLOURS, gradeLabel } from '../shared/palette';
import { isHold, type HoldId } from '../shared/holds';
import { BALANCE } from './balance';
import { record } from './finance';
import { forgetSetting } from './gymLife/memories';
import { freeSets } from './holds';

const zones = ['slab', 'vert', 'cave', 'lead', 'rope', 'auto'];
const names = ['Morning Sun', 'Soft Step', 'Two Taps', 'Topo Tango', 'Wild Honey', 'Steep Tea',
  'Gale Force', 'Sky Hook', 'High Tide', 'Easy Rider', 'Paper Trail', 'Last Light'];

const holds: HoldId[] = ['jug', 'edge', 'horn', 'sidepull', 'pinch', 'sloper', 'crimp', 'tufa', 'edge', 'jug', 'jug', 'pocket'];

export function initialRoutes(): Route[] {
  return names.map((name, i) => {
    const zoneId = zones[Math.floor(i / 2)];
    const lane = i % 2;
    return {
      id: zoneId + lane, zoneId, name, lane, revision: 0, attempts: 0, sends: 0, pending: null,
      grade: [0, 2, 1, 4, 3, 6, 7, 5, 3, 1, 0, 4][i],
      colour: HOLD_COLOURS[[2, 0, 1, 4, 3, 5, 1, 5, 2, 0, 3, 1][i]],
      holds: holds[i],
    };
  });
}

export function finishResets(state: GameState) {
  for (const r of state.routes) {
    if (!r.pending || state.customers.some(c => c.routeId === r.id)) continue;
    for (const p of Object.values(state.profiles)) forgetSetting(p,r,state.tick);
    for(const crew of state.social?.crews??[])if(crew.project?.route===r.id)delete crew.project;
    Object.assign(r, r.pending);
    r.pending = null;
    r.sends = r.attempts = 0;
    record(state, 'notice', r.name + ' reopened at ' + gradeLabel(r.zoneId, r.grade));
  }
}

export function resetRoute(state: GameState, id: string, revision: number, { grade, colour, holds }: Omit<Setting, 'holds'> & Partial<Setting>, actor: string) {
  const route = state.routes.find(r => r.id === id);
  if (!route || route.revision !== revision || route.pending) return 'Route changed. Choose a fresh setting.';
  if (!Number.isInteger(grade) || grade < 0 || grade > 8 ||
      !HOLD_COLOURS.some(c => c === colour)) return 'Invalid grade or hold colour.';
  const chosen = holds ?? route.holds;
  if (!isHold(chosen)) return 'Unknown holds.';
  if (chosen !== route.holds && freeSets(state, chosen) < 1) return 'No free set of these holds. Buy another first.';
  if (state.cash < BALANCE.resetCost) return 'Insufficient cash.';
  state.cash -= BALANCE.resetCost;
  state.today.resets += BALANCE.resetCost;
  route.revision++;
  route.pending = { grade, colour, holds: chosen };
  record(state, 'spend', actor + ' reset ' + route.name + ' · $' + BALANCE.resetCost);
  finishResets(state);
  return null;
}
