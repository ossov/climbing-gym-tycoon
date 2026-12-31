import { describe, expect, it } from 'vitest';
import type { Customer, GameState } from '../src/shared/contract';
import { decodeSave, encodeSave } from '../src/net/saves';
import { BALANCE } from '../src/sim/balance';
import { clockAt, TICKS_PER_MINUTE } from '../src/sim/clock';
import { createGame, tick } from '../src/sim/game';
import { bond, meet, nextInLine } from '../src/sim/relationships';
import { crewAttempt, crewFor, refreshCrews } from '../src/sim/gymLife/crews';
import { decide } from '../src/sim/gymLife/decisions';
import { meetup } from '../src/sim/gymLife/meetups';
import { newVisit } from '../src/sim/gymLife/personality';
import { finishAttempt } from '../src/sim/gymLife/projects';
import { topics } from '../src/sim/gymLife/topics';
import { resetRoute } from '../src/sim/routes';
import { crewDetail, crewList } from '../src/ui/crews';
import { profile } from '../src/ui/profile';
import { GYM_LAYOUT as layout } from '../src/world/layout';

const day=1440*TICKS_PER_MINUTE;
function visit(s:GameState,number:number){
  s.tick=(number-1)*day+600*TICKS_PER_MINUTE;
  for(const c of s.customers){
    const p=s.profiles[c.id];
    p.visits++;p.lastVisit=s.tick;
    c.visit=newVisit(s,c);
  }
  s.tick+=120;
}

function visitors(){
  const s=createGame(7);
  for(let id=1;id<=6;id++){
    const name='Guest '+id;
    s.profiles[id]={id,name,kind:'Regular',look:id*217,visits:0,skill:3,sends:0,satisfaction:80,project:null,lastVisit:0};
    const position={x:id,z:1};
    const c:Customer={id,name,position,destination:position,direction:{x:0,z:-1},zoneId:'gallery',
      activity:'resting',ticksLeft:60,duration:60,climbsLeft:3,routeId:null,completes:false,
      paidPrice:20,speech:'',speechUntil:0};
    s.customers.push(c);
  }
  visit(s,1);
  return s;
}

function group(){
  const s=visitors();
  meet(s,1,2,true);meet(s,2,3);meet(s,1,3);
  visit(s,2);
  meet(s,1,2);meet(s,2,3);
  return s;
}

describe('crews that form through play',()=>{
  it('requires real days, not repeated chats, visits on the same day or a mutual friend alone',()=>{
    const s=visitors();
    for(let i=0;i<6;i++){
      meet(s,1,2,true);meet(s,1,3);meet(s,2,3);
      s.profiles[1].visits++;s.tick+=20;
    }
    expect(bond(s,1,2)?.daysTogether).toBe(1);
    expect(crewFor(s,1)).toBeUndefined();
    visit(s,2);
    meet(s,1,2);
    expect(crewFor(s,1)).toBeUndefined();
    meet(s,1,3);
    expect(crewFor(s,1)?.members).toEqual([1,2,3]);
    for(let number=3;number<=5;number++){
      visit(s,number);
      meet(s,4,5,true);meet(s,4,6);
    }
    expect(crewFor(s,4)).toBeUndefined();
    meet(s,5,6);
    expect(crewFor(s,4)?.members).toEqual([4,5,6]);
    meet(s,4,2,true);
    expect(s.social!.crews).toHaveLength(2);
  });

  it('does not turn a chat-only group or an absent friend into a crew',()=>{
    const s=visitors();
    for(const n of [1,2,3]){
      visit(s,n);meet(s,1,2);meet(s,2,3);meet(s,3,1);
    }
    expect(crewFor(s,3)).toBeUndefined();
    s.customers.splice(2,1);
    meet(s,1,2,true);
    expect(crewFor(s,1)).toBeUndefined();
  });

  it('welcomes mutual friends on later visits, caps membership and counts one group session per day',()=>{
    const s=group(),crew=crewFor(s,1)!;
    expect(crew.sessions).toBe(1);
    for(let n=3;n<=5;n++){
      visit(s,n);
      for(const id of [4,5,6]){
        meet(s,1,id,true);meet(s,2,id);
      }
      meet(s,1,3);meet(s,2,3);meet(s,1,2);
    }
    expect(crew.members).toEqual([1,2,3,4,5]);
    expect(crewFor(s,6)).toBeUndefined();
    expect(crew.sessions).toBe(4);
    expect(s.profiles[4].life?.memories.some(e=>e.kind==='crew')).toBe(true);
    visit(s,6);
    meet(s,1,2,true);
    expect(crew.sessions).toBe(4);
    meet(s,1,4);
    expect(crew.sessions).toBe(5);
  });

  it('lets groups drift apart without deleting the underlying friendships',()=>{
    const s=group();
    visit(s,BALANCE.crews.inactiveDays+3);meet(s,1,2);
    refreshCrews(s);
    expect(crewFor(s,3)).toBeUndefined();
    expect(crewFor(s,1)).toBeUndefined();
    expect(bond(s,1,2)?.meetings).toBeGreaterThan(2);
  });

  it('keeps recurring plans optional, respects personal schedules and never schedules a second entry',()=>{
    const s=group(),g=crewFor(s,1)!;
    const people=g.members.map(id=>s.profiles[id]);
    s.customers=[];
    const fixed=people[0];
    // This identity has a mix of available weeks and skipped sessions.
    people[2].look=3;
    fixed.routine={weekday:4,minute:530,usualVisits:2};
    let arrivals=0,planned=0;
    for(let week=1;week<=5;week++){
      s.tick=(1+7*week)*day+500*TICKS_PER_MINUTE;
      const first=meetup(s,people);
      expect(first.held.has(fixed.id)).toBe(false);
      planned+=first.held.size;
      expect(meetup(s,people).held).toEqual(first.held);
      s.tick+=100*TICKS_PER_MINUTE;
      for(let i=0;i<35;i++){
        const guest=meetup(s,people).guest;
        s.tick+=TICKS_PER_MINUTE;
        if(!guest)continue;
        expect(guest.id).not.toBe(fixed.id);
        expect(first.held.has(guest.id)).toBe(true);
        expect(clockAt(guest.lastVisit).day).not.toBe(clockAt(s.tick).day);
        guest.lastVisit=s.tick;arrivals++;
      }
    }
    expect(arrivals).toBeGreaterThan(0);
    expect(planned).toBeLessThan(10);
    expect(arrivals).toBe(planned);
  });

  it('works the same setting, keeps separate sends and releases the shared project on reset',()=>{
    const s=group(),g=crewFor(s,1)!;
    const [a,b,c]=s.customers,r=s.routes.find(route=>route.id==='cave0')!;
    const attempt=(guest:Customer,send:boolean,watcher?:Customer)=>{
      guest.completes=send;guest.highPoint=send?1:.51;
      finishAttempt(s,guest,r);crewAttempt(s,guest,r,watcher);
    };
    attempt(a,false,s.customers[5]);expect(g.project).toBeUndefined();
    attempt(b,false);
    expect(g.project?.participants.sort()).toEqual([1,2]);
    attempt(a,true);
    expect(g.lastSend).toMatchObject({climber:a.id,grade:3,revision:0});
    expect(g.project).toBeDefined();
    expect(topics(s,b,a).flat().join(' ')).toContain('wild honey');
    attempt(b,true);
    expect(g.project).toBeUndefined();
    attempt(c,false,a);expect(g.project?.route).toBe(r.id);
    expect(resetRoute(s,r.id,r.revision,{colour:r.colour,grade:5},'P1')).toBeNull();
    expect(g.project).toBeUndefined();
    expect(crewFor(s,c.id)).toBe(g);
    expect(topics(s,b,a).flat().join(' ')).not.toContain('wild honey');
    expect(crewDetail(s,g.id,()=> 'Resting')).toContain('Wild Honey · V3');
  });

  it('never lets a crewmate cut the public queue',()=>{
    const s=group(),g=crewFor(s,1)!;
    const [a,b,,other]=s.customers,r=s.routes.find(route=>route.id==='cave0')!;
    g.project={route:r.id,revision:r.revision,started:s.tick,participants:[1,2]};
    a.sideline={partner:b.id,role:'watch',route:r.id,revision:r.revision};
    other.waiting={route:r.id,revision:r.revision,slot:0,joined:s.tick-50};
    expect(nextInLine(s,r)).toBeUndefined();
    expect(decide(s,layout,a)).not.toMatchObject({kind:'climb',route:r});
  });

  it('shows crew links even when away, preserves legacy saves and never mutates a save by looking',()=>{
    const s=group(),g=crewFor(s,1)!;
    s.customers=[];s.profiles[1].name='<visitor>';
    const raw=encodeSave(s);
    expect(crewList(s)).toContain('0 of 3 here');
    expect(profile(s,1,layout)).toContain('crew/'+g.id);
    expect(crewDetail(s,g.id,()=> 'Resting')).toContain('&lt;visitor&gt;');
    expect(encodeSave(s)).toBe(raw);
    const copy=decodeSave(raw);
    expect(crewFor(copy,2)).toEqual(g);
    delete copy.social!.crews;delete copy.social!.nextCrewId;
    for(const link of Object.values(copy.social!.bonds))delete link.daysTogether;
    expect(crewList(decodeSave(encodeSave(copy)))).toContain('No crews yet');
  });

  it('forms a crew in an unmodified game and resumes that timeline deterministically',()=>{
    const s=createGame(73);
    while(s.tick<7*day&&!s.social?.crews?.length)tick(s,layout);
    expect(s.social?.crews?.length).toBeGreaterThan(0);
    expect(clockAt(s.tick).day).toBeGreaterThan(1);
    const restored=decodeSave(encodeSave(s));
    for(let i=0;i<2000;i++){tick(s,layout);tick(restored,layout)}
    expect(encodeSave(restored)).toEqual(encodeSave(s));
  },20000);
});
