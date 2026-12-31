import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../src/net/saves';
import { BALANCE } from '../src/sim/balance';
import { openingDay, tick } from '../src/sim/game';
import { updateTalk } from '../src/sim/dialogue';
import { meet, rememberAttempt } from '../src/sim/relationships';
import { resetRoute } from '../src/sim/routes';
import { decide, routeValue } from '../src/sim/gymLife/decisions';
import { finishBreak, needs } from '../src/sim/gymLife/needs';
import { lifeOf, newVisit, personality } from '../src/sim/gymLife/personality';
import { ability, experience, finishAttempt, sendChance } from '../src/sim/gymLife/projects';
import { topics } from '../src/sim/gymLife/topics';
import { profile } from '../src/ui/profile';
import { GYM_LAYOUT as layout } from '../src/world/layout';
import { breakPlan } from '../src/world/orbit/breaks';
import { guestDesign } from '../src/world/characters/cast';
import { wallBank } from '../src/world/orbit/wall';
import { sequence } from '../src/world/orbit/technique';

function pair(){
  const s=openingDay(layout,73);
  const [a,b]=s.customers;
  s.customers=[a,b];
  s.social={bonds:{},nextTalk:0};
  s.dayPassPrice=BALANCE.priceNobodyPays;
  const seats=layout.zones.find(z=>z.id==='gallery')!.spots;
  for(const [i,g] of s.customers.entries()){
    const p=s.profiles[g.id];
    p.project=null;
    p.skill=3;
    p.kind='Regular';
    delete p.life;delete p.lastSaid;
    delete g.sideline;delete g.waiting;delete g.waypoints;delete g.brushing;delete g.exception;
    Object.assign(g,{zoneId:'gallery',routeId:null,activity:'resting',ticksLeft:65,duration:70,
      position:seats[i],destination:seats[i],climbsLeft:3,fatigue:0,completes:false,speech:'',speechUntil:0});
    g.visit={...newVisit(s,g),intent:'recover'};
  }
  const p=s.profiles[a.id],q=s.profiles[b.id];
  const r=s.routes.find(route=>route.id==='cave0')!;
  return {s,a,b,p,q,r};
}

describe('individual gym life',()=>{
  it('separates identities within an archetype and never advances the gym RNG when inspecting them',()=>{
    const {s,p,q}=pair();
    const before=encodeSave(s);
    expect(personality(p)).toEqual(personality(p));
    expect(personality(p).traits).not.toEqual(personality(q).traits);
    expect(Object.keys(personality(p).traits)).toHaveLength(8);
    expect(Object.keys(personality(p).skills)).toHaveLength(6);
    expect(profile(s,p.id,layout)).toContain('Climbing style');
    expect(encodeSave(s)).toEqual(before);
    delete p.life;
    const snapshot=encodeSave(s);
    profile(s,p.id,layout);
    expect(encodeSave(s)).toEqual(snapshot);
  });

  it('chooses a project over a novel route only when persistence justifies the grade gap',()=>{
    const {a,p,r}=pair();
    const life=lifeOf(p),v=a.visit!;
    const easier={...r,id:'other',grade:3};
    for(const key of Object.keys(life.skills) as (keyof typeof life.skills)[])life.skills[key]=3;
    Object.assign(life.traits,{confidence:.5,competition:.5,risk:.5,curiosity:.5,persistence:.05});
    r.grade=5;
    p.project=r.id;
    expect(routeValue(p,r,v,0)).toBeLessThan(routeValue(p,easier,v,0));
    life.traits.persistence=.95;
    expect(routeValue(p,r,v,0)).toBeGreaterThan(routeValue(p,easier,v,0));
  });

  it('reserves an appropriate break, really drinks, trains and heads home when time is up',()=>{
    const {s,a,p}=pair();
    s.customers=[a];
    const v=a.visit!;
    v.thirst=1;a.fatigue=.8;
    expect(decide(s,layout,a)).toMatchObject({kind:'break',intent:'water'});
    v.intent='water';
    expect(breakPlan(a,guestDesign(p),0).item).toBe('water');
    for(let i=0;i<a.duration;i++)needs(s,a);
    expect(v.thirst).toBeLessThan(.01);
    const fingers=lifeOf(p).skills.fingers;
    v.intent='hangboard';
    finishBreak(s,a);
    expect(lifeOf(p).skills.fingers).toBeGreaterThan(fingers);
    expect(lifeOf(p).memories[0].kind).toBe('trained');
    v.leaveAt=s.tick;
    expect(decide(s,layout,a)).toEqual({kind:'leave'});
  });

  it('learns on the real setting, keeps personal bests and forgets the old sequence after a reset',()=>{
    const {s,a,p,r}=pair();
    const life=lifeOf(p);
    life.skills.power=5;life.skills.footwork=1;
    expect(ability(p,r)).toBeGreaterThan(ability(p,{...r,zoneId:'slab'}));
    const before=sendChance(p,r,a);
    a.highPoint=.46;finishAttempt(s,a,r);
    a.highPoint=.72;finishAttempt(s,a,r);
    expect(experience(p,r)).toMatchObject({tries:2,best:.72,sends:0});
    expect(sendChance(p,r,a)).toBeGreaterThan(before);
    expect(life.memories[0].kind).toBe('progress');
    expect(profile(s,p.id,layout)).toContain('2 tries · Best reach 72%');
    expect(resetRoute(s,r.id,r.revision,{colour:r.colour,grade:4},'P1')).toBeNull();
    expect(p.project).toBeNull();
    expect(experience(p,r)).toBeUndefined();
    expect(life.memories[0]).toMatchObject({kind:'reset',tries:2,grade:3,revision:0});
    a.completes=true;finishAttempt(s,a,r);
    expect(life.bestBoulder).toBe(4);
    a.completes=false;finishAttempt(s,a,r);
    expect(p.project).toBeNull();
    expect(experience(p,r)).toMatchObject({tries:2,sends:1,best:1});
  });

  it('keeps a completed goal visible after the project is cleared and through a save',()=>{
    const {s,a,p,r}=pair();
    p.project=r.id;a.visit!.goal='project';
    a.completes=true;finishAttempt(s,a,r);
    const copy=decodeSave(encodeSave(s));
    expect(copy.profiles[p.id].project).toBeNull();
    expect(profile(copy,p.id,layout)).toContain('Goal met');
    expect(newVisit(copy,copy.customers[0]).goalMet).toBeUndefined();
  });

  it('uses the recorded high point for the animation and the chosen item throughout the break',()=>{
    const {a,p,r}=pair();
    const d=guestDesign(p),wall=layout.zones.find(z=>z.id===r.zoneId)!;
    if(wall.kind!=='wall')throw Error('Expected cave');
    const bank=wallBank(wall);bank.sync(r);
    const lane=bank.lanes.get(r.id)!;
    a.highPoint=.32;
    const low=sequence(a,d,lane).steps.length;
    a.highPoint=.9;
    expect(sequence(a,d,lane).steps.length).toBeGreaterThan(low);
    for(const item of ['phone','tape','water'] as const){
      a.visit!.intent=item;
      for(const tick of [10,56,192])expect(breakPlan(a,d,tick).item).toBe(item);
    }
  });
});

describe('stories and shared visits',()=>{
  it('only asks someone for a demonstration after a send on the same setting',()=>{
    const {s,a,b,p,r}=pair();
    p.project=r.id;
    const asks=()=>topics(s,a,b).some(lines=>lines.includes('want me to show you?'));
    expect(asks()).toBe(false);
    b.completes=true;finishAttempt(s,b,r);
    expect(asks()).toBe(true);
    resetRoute(s,r.id,r.revision,{colour:r.colour,grade:5},'P1');
    expect(asks()).toBe(false);
    expect(topics(s,a,b).flat().join(' ')).not.toContain('reset');
    p.lastVisit=++s.tick;
    expect(topics(s,a,b).flat().join(' ')).toContain('reset');
  });

  it('leaves people on the phone alone and stops a conversation when its context disappears',()=>{
    const {s,a,b}=pair();
    a.visit!.intent='phone';
    updateTalk(s,false);
    expect(s.social?.chat).toBeUndefined();
    a.visit!.intent='company';
    updateTalk(s,false);
    expect(s.social?.chat?.ids).toHaveLength(2);
    b.position={x:10,z:7};
    s.tick++;
    updateTalk(s,false);
    expect(s.social?.chat).toBeUndefined();
  });

  it('shows both sides of the friendship, real filming and the old grade after a reset',()=>{
    const {s,a,b,p,q,r}=pair();
    q.name='<Kai>';
    a.routeId=r.id;
    b.sideline={role:'watch',route:r.id,revision:r.revision,partner:a.id,filming:true};
    b.ticksLeft=20;
    meet(s,a.id,b.id);rememberAttempt(s,a,r);finishAttempt(s,a,r);
    expect(profile(s,p.id,layout)).toContain('person/'+q.id);
    expect(profile(s,p.id,layout)).toContain('&lt;Kai&gt;');
    expect(profile(s,q.id,layout)).toContain('Filmed '+p.name);
    a.routeId=null;
    resetRoute(s,r.id,r.revision,{colour:r.colour,grade:6},'P1');
    s.customers=[];
    const html=profile(s,p.id,layout);
    expect(html).toContain('Left the gym');
    expect(html).toContain('Project reset · Wild Honey · V3');
    expect(html).not.toContain('Current project');
  });

  it('resumes a pre-upgrade guest and preserves later actions and bounded memory across saves',()=>{
    const s=openingDay(layout,73);
    for(const c of s.customers){
      delete c.visit;delete c.highPoint;delete s.profiles[c.id].life;
    }
    for(let i=0;i<430;i++)tick(s,layout);
    const copy=decodeSave(encodeSave(s));
    for(let i=0;i<1200;i++){tick(s,layout);tick(copy,layout)}
    expect(encodeSave(copy)).toEqual(encodeSave(s));
    expect(s.customers.every(c=>c.visit&&s.profiles[c.id].life)).toBe(true);
    for(const p of Object.values(s.profiles))
      expect(p.life!.memories.length).toBeLessThanOrEqual(BALANCE.life.memories);
  });
});
