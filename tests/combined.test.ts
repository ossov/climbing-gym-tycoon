import { expect, it } from 'vitest';
import { zonesOf, type Customer } from '../src/shared/contract';
import { applyCommand, openingDay } from '../src/sim/game';
import { visitorLimit } from '../src/sim/rooms';
import { GYM_LAYOUT as layout } from '../src/world/layout';
import { crowd } from '../src/world/orbit/climber';
import { wallBank } from '../src/world/orbit/wall';
import { visitorPose } from '../src/world/orbit/visitor';
import { guestDesign } from '../src/world/characters/cast';
import { Vector3 } from 'three';

it('grows the live crowd with the floor plan and animates every route and training station', () => {
  const s=openingDay(layout,73);
  const banks=layout.zones.filter(z=>z.kind==='wall').map(wallBank);
  const guests=crowd(banks);
  guests.draw(s,s.tick,0,()=>{});
  const original=s.customers[0];
  s.cash=120000;
  for(const room of ['kids','cafe','garden','comp','training','tower'] as const){
    expect(applyCommand(s,layout,{type:'buildRoom',room,playerId:'p1'})).toBeNull();
  }
  const zones=zonesOf(layout,s.rooms);
  for(const z of zones)if(z.kind==='wall'&&!banks.some(b=>b.zone.id===z.id))banks.push(wallBank(z));
  for(const route of s.routes){
    const bank=banks.find(b=>b.zone.id===route.zoneId)!;
    bank.sync(route);
    const lane=bank.lanes.get(route.id)!;
    expect(lane.grips).toHaveLength(lane.holds.length);
  }
  const stations=zones.flatMap(z=>z.kind==='training'?z.spots.map(point=>({z,point})):[]);
  s.customers=Array.from({length:visitorLimit(s)},(_,i):Customer=>{
    const id=1000+i,route=s.routes[i],station=stations[i-s.routes.length];
    s.profiles[id]={...s.profiles[original.id],id,look:70+i};
    const wall=banks.find(b=>b.zone.id===route?.zoneId)?.zone;
    const point=wall?.spots[route.lane]??station?.point??layout.entrance;
    const turn=station?.z.turn??0;
    return {...original,id,activity:route?'climbing':station?'training':'walking',
      routeId:route?.id??null,zoneId:wall?.id??station?.z.id??null,
      direction:{x:Math.sin(turn),z:Math.cos(turn)},position:point,destination:point,
      ticksLeft:51,duration:100,completes:true};
  });
  const before=JSON.stringify(s);
  const ids=new Set<number>();
  guests.draw(s,s.tick+10,.016,(g,feet,head)=>{
    ids.add(g.id);
    if(g.activity==='climbing')expect(head.y).toBeGreaterThan(1.8);
    expect([...feet,...head].every(Number.isFinite)).toBe(true);
    if(g.activity==='training'){
      const pose=visitorPose(g,guestDesign(s.profiles[g.id]),s.tick,new Vector3());
      expect(pose.technique).toBe('training');
      if(g.zoneId==='training-squatRack')expect(pose.load).toBe('barbell');
      if(g.zoneId==='training-bench'||g.zoneId==='training-dumbbells')expect(pose.load).toBe('dumbbells');
    }
  });
  expect(ids.size).toBe(88);
  expect(JSON.stringify(s)).toBe(before);
},20000);
