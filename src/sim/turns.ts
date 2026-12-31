import type { Customer, GameState, GymLayout, Route } from '../shared/contract';
import { BALANCE } from './balance';
import { distance } from './relationships';
import { random } from './random';
import { lifeOf } from './gymLife/personality';

const rules=BALANCE.turns;

// Only the current setting can have a queue. Visiting the same wall
// after a reset must never revive an old place in line.
export function inLine(s:GameState,r:Route){
  if(r.pending)return [];
  return s.customers.filter(g=>g.waiting?.route===r.id&&g.waiting.revision===r.revision)
    .sort((a,b)=>a.waiting!.joined-b.waiting!.joined||a.id-b.id);
}

export function waitForRoute(s:GameState,layout:GymLayout,c:Customer,hasAlternative:boolean){
  const p=s.profiles[c.id];
  if(c.sideline||c.waiting||(!p.project&&hasAlternative))return;
  if(!hasAlternative&&random(s)>rules.patience+.69*(lifeOf(p).traits.patience-.5))return;
  let best,score=Infinity;
  for(const route of s.routes){
    if(route.pending||hasAlternative&&route.id!==p.project)continue;
    const gap=Math.abs(route.grade-p.skill);
    if(route.id!==p.project&&gap>rules.maxGradeGap)continue;
    const occupant=s.customers.find(g=>g.routeId===route.id);
    if(!occupant||occupant===c)continue;
    const wall=layout.zones.find(z=>z.id===route.zoneId);
    const places=wall?.kind==='wall'&&wall.waitingSpots?.[route.lane];
    if(!places)continue;
    const slot=places.findIndex(position=>!s.customers.some(g=>distance(g.destination,position)<.55));
    if(slot<0)continue;
    const ahead=inLine(s,route).length;
    const travel=distance(c.position,places[slot])/BALANCE.walkMetresPerTick;
    const remaining=occupant.activity==='walking'||occupant.brushing?100:occupant.ticksLeft;
    const cost=gap*25+ahead*90+Math.max(remaining,travel)-(route.id===p.project?85:0);
    if(cost<score){best={route,point:places[slot],slot};score=cost}
  }
  return best;
}

export function exertion(s:GameState,c:Customer){
  if(c.activity==='climbing'){
    const route=s.routes.find(r=>r.id===c.routeId)!;
    const hard=route.grade>=s.profiles[c.id].skill-1;
    const steep=route.zoneId==='cave'||route.zoneId==='lead';
    const effort=(hard?rules.hardEffort:rules.easyEffort)+(steep?rules.steepEffort:0);
    c.fatigue=Math.min(1,(c.fatigue??0)+effort/Math.max(1,c.duration));
  }else if(c.activity==='resting'&&!c.brushing&&c.visit?.intent!=='hangboard'&&c.fatigue){
    c.fatigue=Math.max(0,c.fatigue-rules.recoveryPerTick);
  }
}
