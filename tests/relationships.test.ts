import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../src/net/saves';
import { BALANCE } from '../src/sim/balance';
import { updateTalk } from '../src/sim/dialogue';
import { openingDay, tick } from '../src/sim/game';
import { bond, meet, nextInLine, relationship, rememberAttempt } from '../src/sim/relationships';
import { resetRoute } from '../src/sim/routes';
import { GYM_LAYOUT as layout } from '../src/world/layout';
import { fitVisitors } from '../src/world/restore';
import { guestDesign } from '../src/world/characters/cast';
import { v } from '../src/world/characters/form';
import { conversation } from '../src/world/orbit/social';
import { visitorPose } from '../src/world/orbit/visitor';

function encounter(){
  const s=openingDay(layout,73);
  const [a,b]=s.customers;
  s.customers=[a,b];delete s.social;
  for(const g of [a,b]){delete g.waiting;delete g.brushing;delete g.waypoints;delete g.visit}
  const r=s.routes.find(r=>r.id==='cave0')!;
  const wall=layout.zones.find(z=>z.id===r.zoneId)!;
  if(wall.kind!=='wall')throw Error('Expected a climbing wall');
  const spot=wall.sidelines![0];
  Object.assign(a,{activity:'climbing',zoneId:r.zoneId,routeId:r.id,ticksLeft:1,duration:90,
    position:{...wall.spots[0]},destination:{...wall.spots[0]},climbsLeft:2,completes:true});
  delete a.sideline;
  Object.assign(b,{activity:'resting',zoneId:r.zoneId,routeId:null,ticksLeft:65,duration:94,
    position:{...spot.watch},destination:{...spot.watch},climbsLeft:2,
    sideline:{role:'watch',route:r.id,revision:r.revision,partner:a.id}});
  // This staged first encounter starts without a project or prior attempts.
  for(const g of [a,b]){
    s.profiles[g.id].project=null;
    delete s.profiles[g.id].life;
  }
  s.profiles[b.id].kind='Gym bro';s.profiles[b.id].skill=r.grade;
  return {s,a,b,r};
}

describe('regulars and their shared history',()=>{
  it('does not grant familiarity for proximity or for arriving late',()=>{
    const {s,a,b,r}=encounter();
    b.ticksLeft=b.duration-1;
    rememberAttempt(s,a,r);
    expect(relationship(bond(s,a.id,b.id))).toBe('strangers');
    b.position=a.position;delete b.sideline;
    rememberAttempt(s,a,r);
    expect(bond(s,a.id,b.id)).toBeUndefined();
  });

  it('remembers witnessed attempts symmetrically and needs another visit for partners',()=>{
    const {s,a,b,r}=encounter();
    meet(s,a.id,b.id);
    expect(relationship(bond(s,b.id,a.id))).toBe('familiar');
    a.completes=false;rememberAttempt(s,a,r);
    expect(relationship(bond(s,a.id,b.id))).toBe('friends');
    s.tick+=200;a.completes=true;rememberAttempt(s,a,r);
    expect(bond(s,b.id,a.id)?.memory).toMatchObject({repeated:true,sent:true});
    meet(s,b.id,a.id);
    expect(relationship(bond(s,a.id,b.id))).toBe('friends');
    s.profiles[a.id].visits++;s.profiles[b.id].visits++;
    meet(s,b.id,a.id);
    const copy=decodeSave(encodeSave(s));
    expect(relationship(bond(copy,a.id,b.id))).toBe('partners');
    expect(Object.values(copy.social!.bonds)).toHaveLength(1);
    expect(fitVisitors(copy.customers,layout,copy.routes)).toBe(copy.customers);
  });

  it('walks off the mat for a witnessed send and gives the watcher the next go',()=>{
    const {s,a,b,r}=encounter();
    meet(s,a.id,b.id);
    tick(s,layout);
    expect(a.activity).toBe('celebrating');
    expect(conversation(s)).toBeUndefined();
    for(let n=0;n<65&&!s.social?.chat;n++)tick(s,layout);
    const chat=conversation(s)!;
    expect(chat.kind).toBe('send');
    expect(chat.lines).toEqual(['nice bro']);
    expect(chat.people).toEqual([b,a]);
    expect(bond(s,a.id,b.id)?.climbs).toBe(1);
    expect(a.routeId).toBeNull();
    expect(nextInLine(s,r)).toBe(b);
    const resumed=decodeSave(encodeSave(s));
    for(let i=0;i<9;i++){tick(s,layout);tick(resumed,layout)}
    const fists=chat.people.map(g=>{
      const d=guestDesign(s.profiles[g.id]);
      const p=visitorPose(g,d,s.tick,v(g.position.x,0,g.position.z),undefined,conversation(s));
      expect(p.technique).toBe('fist bump');
      return p.f.hands[0].clone().add(v(.019,0,.094)).multiplyScalar(d.height)
        .applyAxisAngle(v(0,1),p.yaw).add(p.base);
    });
    expect(fists[0].distanceTo(fists[1])).toBeLessThan(.015);
    expect(resumed).toEqual(s);
    for(let i=0;i<18;i++)tick(s,layout);
    expect(b.routeId).toBe(r.id);
    expect(s.customers.filter(g=>g.routeId===r.id)).toHaveLength(1);
    expect(conversation(s)).toBeUndefined();
  });

  it('does not congratulate a fall, even after restoring a mid-attempt save',()=>{
    const {s,a,b}=encounter();meet(s,a.id,b.id);
    a.completes=false;
    const game=decodeSave(encodeSave(s));
    for(let n=0;n<65&&!game.social?.chat;n++)tick(game,layout);
    expect(conversation(game)?.kind).toBe('miss');
    expect(bond(game,a.id,b.id)?.memory?.sent).toBe(false);
    expect(game.profiles[a.id].project).toBe('cave0');
  });

  it('only recalls an unfinished project on another visit while that setting still exists',()=>{
    const {s,a,b,r}=encounter();
    a.completes=false;rememberAttempt(s,a,r);s.profiles[a.id].project=r.id;
    const seats=layout.zones.find(z=>z.id==='gallery')!.spots;
    s.customers.forEach((g,i)=>{
      delete g.sideline;
      Object.assign(g,{activity:'resting',zoneId:'gallery',routeId:null,ticksLeft:60,position:seats[i]});
    });
    s.profiles[a.id].visits++;
    s.tick+=BALANCE.social.samePairPause+5;
    const changed=decodeSave(encodeSave(s));
    updateTalk(s,false);
    expect(s.social?.chat?.ids).toEqual([b.id,a.id]);
    expect(s.social?.chat?.lines[0]).toContain(r.name.toLowerCase());
    expect(resetRoute(changed,r.id,r.revision,{colour:r.colour,grade:2},'P1')).toBeNull();
    updateTalk(changed,false);
    expect(changed.social?.chat?.lines.join(' ')).not.toContain(r.name.toLowerCase());
    expect(nextInLine(changed,changed.routes.find(z=>z.id===r.id)!)).toBeUndefined();
  });

  it('grows relationships in ordinary play and lets everyone leave at closing',()=>{
    const s=openingDay(layout,73);
    const first=structuredClone(s.social?.bonds);
    while(s.tick<8900)tick(s,layout);
    expect(Object.values(s.social!.bonds).some(b=>b.meetings>=2)).toBe(true);
    expect(s.customers).toHaveLength(0);
    // Scheduled regulars return on later days. Allow them a second visit.
    while(s.tick<8900+2*14400)tick(s,layout);
    expect(Object.values(s.social!.bonds).some(b=>relationship(b)==='partners')).toBe(true);
    expect(s.social?.bonds).not.toEqual(first);
    expect(s.customers).toHaveLength(0);
    expect(s.social?.chat).toBeUndefined();
  },20000);
});
