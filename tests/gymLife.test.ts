import { describe, expect, it } from 'vitest';
import { encodeSave, decodeSave } from '../src/net/saves';
import { demandAt, noteArrival, routineLines, scheduledGuest } from '../src/sim/attendance';
import { BALANCE } from '../src/sim/balance';
import { tick, openingDay } from '../src/sim/game';
import { updateTalk } from '../src/sim/dialogue';
import { inLine } from '../src/sim/turns';
import { resetRoute } from '../src/sim/routes';
import { meet, rememberAttempt } from '../src/sim/relationships';
import { GYM_LAYOUT as layout } from '../src/world/layout';
import { fitVisitors } from '../src/world/restore';
import { guestDesign } from '../src/world/characters/cast';
import { v } from '../src/world/characters/form';
import { caption, conversation } from '../src/world/orbit/social';
import { holdPhone, watch } from '../src/world/orbit/spectators';
import { visitorPose } from '../src/world/orbit/visitor';
import { wallBank } from '../src/world/orbit/wall';

function pair(){
  const s=openingDay(layout,73);
  s.customers=s.customers.slice(0,2);
  s.dayPassPrice=BALANCE.priceNobodyPays;
  s.social={bonds:{},nextTalk:0};
  const [a,b]=s.customers;
  const spots=layout.zones.find(z=>z.id==='gallery')!.spots;
  for(const [i,g] of s.customers.entries()){
    delete g.sideline;delete g.waiting;delete g.brushing;delete g.waypoints;
    delete g.exception;delete g.discussedRoutine;delete g.visit;
    Object.assign(g,{position:{...spots[i]},destination:{...spots[i]},zoneId:'gallery',routeId:null,
      ticksLeft:60,duration:60,activity:'resting',climbsLeft:3,speechUntil:0});
  }
  const route=s.routes.find(r=>r.id==='vert0')!;
  const wall=layout.zones.find(z=>z.id==='vert')!;
  if(wall.kind!=='wall')throw Error('expected a wall');
  return {s,a,b,route,wall};
}

describe('visit routines and dialogue',()=>{
  it('brings in more visitors on a weekday evening than in the morning',()=>{
    expect(demandAt(1,18)).toBeGreaterThan(demandAt(1,10));
    expect(demandAt(7,11)).toBeGreaterThan(demandAt(1,11));
    const {s}=pair();
    s.customers=[];s.dayPassPrice=BALANCE.dayPassPrice;
    let morning=0,rush=0;
    while(s.tick<7200){
      tick(s,layout);
      if(s.tick>=1200&&s.tick<2400)morning+=s.customers.length;
      if(s.tick>=6000)rush+=s.customers.length;
    }
    expect(rush).toBeGreaterThan(morning);
  });

  it('learns a Sunday from actual visits, keeps the time in a save, and answers once on a day off',()=>{
    const {s,a,b}=pair(),p=s.profiles[b.id];
    delete p.routine;p.kind='Regular';
    s.tick=6*14400+1200;
    noteArrival(s,p,b);p.lastVisit=s.tick;
    expect(p.routine).toMatchObject({weekday:6,minute:600,usualVisits:1});
    expect(scheduledGuest(s,[p])).toBeUndefined();
    s.tick+=7*14400;
    expect(Array.from({length:10},()=>scheduledGuest(s,[p]))).toContain(p);
    noteArrival(s,p,b);p.lastVisit=s.tick;
    s.tick+=14400+2400;
    noteArrival(s,p,b);
    expect(b.exception).toBe('dayOff');
    const copy=decodeSave(encodeSave(s));
    updateTalk(copy,false);
    expect(copy.social?.chat?.ids).toEqual([a.id,b.id]);
    expect(copy.social?.chat?.lines).toEqual(['you climb here often?', 'yeah, usually sundays. got today off']);
    expect(routineLines(copy,copy.customers[1],false)).toBeUndefined();
    expect(copy.profiles[b.id].routine).toMatchObject({minute:600,usualVisits:2});
  });

  it('ends speech as soon as the speaker leaves the break and skips recent dialogue',()=>{
    const {s}=pair();
    updateTalk(s,false);
    const chat=s.social!.chat!;
    const speaker=s.customers.find(g=>g.id===chat.ids[0])!;
    s.tick++;
    updateTalk(s,false);
    expect(caption(s,conversation(s))?.text).toBe(chat.lines[0]);
    speaker.activity='climbing';speaker.routeId='slab0';
    expect(caption(s,conversation(s))).toBeUndefined();
    updateTalk(s,false);
    expect(s.social?.chat).toBeUndefined();
    expect(caption(s)).toBeUndefined();
    speaker.activity='resting';speaker.routeId=null;
    s.tick=1500; s.social!.bonds={};
    updateTalk(s,false);
    expect(s.social!.chat!.lines[0]).not.toBe(chat.lines[0]);
  });
});

describe('turns and gestures',()=>{
  function queued(){
    const context=pair();
    const {s,route:r,wall}=context;
    for(const [i,g] of s.customers.entries()){
      const spot=wall.waitingSpots![0][i];
      g.waiting={joined:s.tick-10-i,route:r.id,revision:r.revision,slot:i};
      g.zoneId=r.zoneId;g.position={...spot};g.destination={...spot};
    }
    return context;
  }

  it('respects arrival order across saves, and releases everyone when a route is reset',()=>{
    const {s,a,b,route:r}=queued();
    expect(inLine(s,r)).toEqual([b,a]);
    expect(fitVisitors(s.customers,layout,s.routes)).toBe(s.customers);
    const copy=decodeSave(encodeSave(s));
    tick(s,layout);tick(copy,layout);
    expect(copy).toEqual(s);
    expect(b.routeId).toBe(r.id);
    expect(a.routeId).toBeNull();
    expect(resetRoute(s,r.id,r.revision,{grade:4,colour:r.colour},'P1')).toBeNull();
    tick(s,layout);
    expect(a.waiting).toBeUndefined();
    expect(inLine(s,r)).toHaveLength(0);
  });

  it('brushes before the retry, charges one attempt, and recovers on a break',()=>{
    const {s,a,b,route:r,wall}=pair();
    const bank=wallBank(wall);bank.sync(r);
    const spot=wall.spots[0];
    a.routeId=r.id;a.zoneId=r.zoneId;a.position={...spot};a.destination={...spot};
    a.activity='walking';r.attempts=1;s.profiles[a.id].project=r.id;
    b.fatigue=.7;a.fatigue=.4;
    tick(s,layout);
    expect(b.fatigue).toBeLessThan(.7);
    expect(a.brushing).toBe(true);
    const pose=visitorPose({...a,ticksLeft:11},guestDesign(s.profiles[a.id]),s.tick+12,v(spot.x,.207,spot.z),bank);
    expect(pose.carry?.item).toBe('brush');
    expect(r.attempts).toBe(1);
    for(let i=0;i<BALANCE.turns.brushTicks;i++)tick(s,layout);
    expect(a.activity).toBe('climbing');expect(a.brushing).toBeUndefined();
    tick(s,layout);
    expect(r.attempts).toBe(2);expect(a.fatigue).toBeGreaterThan(.4);
  });

  it('keeps both hands on the phone and only films the right friend',()=>{
    const {a,b,s,route:r}=pair();
    const d=guestDesign(s.profiles[b.id]);
    const pose=visitorPose(b,d,s.tick,v());
    holdPhone(pose,1,.75);
    for(const wrist of pose.f.hands)expect(wrist.distanceTo(pose.carry!.centre!)).toBeLessThan(.13);
    expect(pose.f.nod).toBeGreaterThan(.4);
    a.activity='climbing';a.routeId=r.id;
    b.zoneId=r.zoneId;b.sideline={route:r.id,revision:r.revision,partner:a.id,role:'watch',filming:true};
    b.ticksLeft=40;
    const video=visitorPose(b,d,s.tick,v());
    watch(video,b,d,s.tick,[{g:{...a,id:99},point:v(2,3,-5),facing:'+z'}]);
    expect(video.carry).toBeUndefined();
    const target=v(1,4,-5);
    watch(video,b,d,s.tick,[{g:a,point:target,facing:'+z'}]);
    expect(video.technique).toBe('film');
    const lens=v(0,0,1).applyQuaternion(video.carry!.rotation!).applyAxisAngle(v(0,1),video.yaw);
    expect(lens.dot(target.clone().sub(v(0,d.height*1.5,0)).normalize())).toBeGreaterThan(.98);
    const link=meet(s,a.id,b.id);
    rememberAttempt(s,a,r);
    expect(link.memory?.filmed).toBe(true);
  });
});
