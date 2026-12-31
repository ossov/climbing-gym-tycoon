import type { GameState, Route, Setting } from '../shared/contract';
import { HOLD_COLOURS, gradeLabel } from '../shared/palette';
import { BALANCE } from './balance';
import { record } from './finance';
import { forgetSetting } from './gymLife/memories';

const zones = ['slab', 'vert', 'cave', 'lead', 'rope', 'auto'];
const names = ['Morning Sun', 'Soft Step', 'Two Taps', 'Topo Tango', 'Wild Honey', 'Steep Tea',
  'Gale Force', 'Sky Hook', 'High Tide', 'Easy Rider', 'Paper Trail', 'Last Light'];

export function initialRoutes(): Route[] {
  return names.map((name, i) => {
    const zoneId = zones[Math.floor(i / 2)];
    const lane = i % 2;
    return {
      id: zoneId + lane, zoneId, name, lane, revision: 0, attempts: 0, sends: 0, pending: null,
      grade: [0, 2, 1, 4, 3, 6, 7, 5, 3, 1, 0, 4][i],
      colour: HOLD_COLOURS[[2, 0, 1, 4, 3, 5, 1, 5, 2, 0, 3, 1][i]],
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

export function resetRoute(state: GameState, id: string, revision: number, next: Setting, actor: string) {
  const route = state.routes.find(r => r.id === id);
  if (!route || route.revision !== revision || route.pending) return 'Route changed. Choose a fresh setting.';
  if (!Number.isInteger(next.grade) || next.grade < 0 || next.grade > 8 ||
      !HOLD_COLOURS.some(c => c === next.colour)) return 'Invalid grade or hold colour.';
  if (state.cash < BALANCE.resetCost) return 'Insufficient cash.';
  state.cash -= BALANCE.resetCost;
  state.today.resets += BALANCE.resetCost;
  route.revision++;
  route.pending = { grade: next.grade, colour: next.colour };
  record(state, 'spend', actor + ' reset ' + route.name + ' · $' + BALANCE.resetCost);
  finishResets(state);
  return null;
}
