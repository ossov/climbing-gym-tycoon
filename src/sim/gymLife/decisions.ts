import { zonesOf } from '../../shared/contract';
import { holdType } from '../../shared/holds';
import { ROOM_IDS, ROOM_RULES } from '../rooms';
import type { Archetype, BreakPlan, Customer, GameState, GymLayout, Intention, Profile, Route, Vec2, Visit } from '../../shared/contract';
import { BALANCE } from '../balance';
import { random } from '../random';
import { bond, distance, nextInLine, watchSpot } from '../relationships';
import { inLine, waitForRoute } from '../turns';
import { crewFor, crewStyle } from './crews';
import { ability, experience } from './projects';
import { lifeOf, visitOf } from './personality';

type Spot={id:string;point:Vec2};
type Choice =
  | {kind:'climb';route:Route;intent:Intention}
  | {kind:'wait';place:NonNullable<ReturnType<typeof waitForRoute>>}
  | {kind:'watch';partner:NonNullable<ReturnType<typeof watchSpot>>}
  | {kind:'break';spot:Spot;intent:BreakPlan;companion?:number}
  | {kind:'train';spot:Spot}
  | {kind:'leave'};
const rules=BALANCE.life;

/** Whether a wall is in a room built for this kind of climber. */
const favourite = (kind: Archetype, zoneId: string) =>
  ROOM_IDS.some(id => zoneId.startsWith(id + '-') && ROOM_RULES[id].favours === kind);

/** How much a route's holds appeal: loved by this kind of climber, and right for its grade. */
function holdAppeal(kind: Archetype, { holds, grade }: Route) {
  const { favours, grades: [easiest, hardest] } = holdType(holds);
  return (favours === kind ? BALANCE.holdLove : 0) - (grade < easiest || grade > hardest ? BALANCE.holdMismatch : 0);
}

export function routeValue(p:Profile,r:Route,visit:Visit,fatigue:number){
  const t=lifeOf(p).traits,prior=experience(p,r);
  const challenge=.85*t.confidence+.68*t.competition+.52*t.risk-1.13;
  const target=ability(p,r)+challenge-fatigue*1.28-(visit.warmed?0:1.4);
  const project=p.project===r.id?1.05+2.35*t.persistence:0;
  const novelty=prior?-.56*t.curiosity:t.curiosity+(visit.goal==='explore'?.55:0);
  const same=visit.lastRoute===r.id&&!project?.76:0;
  const steep=r.zoneId==='cave'||r.zoneId==='lead';
  const preference=holdAppeal(p.kind,r)+(favourite(p.kind,r.zoneId)?.7:0);
  return preference+5.4-Math.abs(target-r.grade)*1.06+project+novelty-same+
    (steep?.84*(t.risk-.5):0)-Math.min(.65,r.attempts*.011);
}

export function freeSpots(s:GameState,layout:GymLayout,kind:'reception'|'rest'|'training',guest?:Customer){
  return zonesOf(layout,s.rooms).filter(z=>z.kind===kind).flatMap(z=>z.spots
    .filter(point=>!s.customers.some(c=>c!==guest&&distance(c.destination,point)<.51))
    .map(point=>({id:z.id,point})));
}

// Called at a decision boundary only. The winning place is reserved before
// the next guest chooses. A visitor never reconsiders during a move or chat.
export function decide(s:GameState,layout:GymLayout,c:Customer):Choice {
  const p=s.profiles[c.id],v=visitOf(s,c),t=lifeOf(p).traits,fatigue=c.fatigue??0;
  if(!c.climbsLeft||s.tick>=v.leaveAt)return {kind:'leave'};
  const justClimbed=c.activity==='landing'||c.activity==='celebrating';
  const crowded=s.routes.filter(r=>r.pending||s.customers.some(g=>g!==c&&g.routeId===r.id)).length;
  const ready=v.breaks>=rules.maxBreaks;
  const partner=watchSpot(s,layout,c);
  const crew=crewFor(s,c.id);
  const style=crew&&crewStyle(s,crew);
  const alongside=(zone:string)=>crew&&s.customers.some(g=>g!==c&&g.zoneId===zone&&crew.members.includes(g.id));
  let best:Choice|undefined,score=-Infinity;
  function offer(value:number,choice:Choice){
    if(value>score){score=value;best=choice}
  }
  if(!justClimbed||fatigue<.31&&t.persistence>.64){
    for(const r of s.routes){
      if(r.pending||s.customers.some(g=>g.routeId===r.id))continue;
      const next=nextInLine(s,r)??inLine(s,r)[0];
      if(next&&next!==c)continue;
      if(next===c)return {kind:'climb',route:r,intent:'turn'};
      const together=s.customers.some(g=>g!==c&&g.routeId&&g.zoneId===r.zoneId&&bond(s,g.id,c.id));
      const intent=p.project===r.id?'project':!v.warmed||r.grade<p.skill-1?'easy':
        r.grade>=p.skill?'challenge':'explore';
      const value=routeValue(p,r,v,fatigue)+random(s)*1.24+(together?BALANCE.social.sharedWallPreference*t.sociability:0);
      const shared=crew?.project;
      const project=shared?.route===r.id&&shared.revision===r.revision&&!experience(p,r)?.sends&&
        Math.abs(ability(p,r)-r.grade)<=BALANCE.turns.maxGradeGap;
      const draw=project?BALANCE.crews.projectWeight:alongside(r.zoneId)?BALANCE.crews.sharedWall*t.sociability:0;
      const fit=project&&style==='project'||style==='explore'&&alongside(r.zoneId)&&!experience(p,r);
      offer(value+draw+(fit?BALANCE.crews.styleWeight:0),{kind:'climb',route:r,intent});
    }
    const place=waitForRoute(s,layout,c,!!best);
    if(place){
      const delay=inLine(s,place.route).length;
      const value=3.1+2.5*t.patience+(place.route.id===p.project?2.6*t.persistence+1.4:0)-delay;
      offer(value,{kind:'wait',place});
    }
  }
  // A booked turn takes priority. Free equipment draws rested visitors,
  // particularly when the walls are full.
  if(s.rooms.includes('training')&&c.activity!=='training'&&!justClimbed&&fatigue<rules.restThreshold){
    const stations=freeSpots(s,layout,'training');
    const odds=ROOM_RULES.training.favours===p.kind?BALANCE.trainOddsKeen:BALANCE.trainOdds;
    if(stations.length&&(!best||random(s)<odds)){
      offer(7+(v.goal==='train'?1:0),{kind:'train',spot:stations[Math.floor(random(s)*stations.length)]});
    }
  }
  if(partner){
    const shared=s.profiles[partner.g.id].project===partner.r.id;
    const friend=partner.link.meetings>=BALANCE.social.friendMeetings;
    const team=crew?.members.includes(partner.g.id)?BALANCE.crews.watchWeight:0;
    offer(team+5.15+1.6*t.sociability+1.42*t.generosity+(shared?.94:0)+(friend?1.05:0)+random(s),
      {kind:'watch',partner});
  }
  if(ready&&best)return best;

  const open=freeSpots(s,layout,'rest',c);
  // Keep a small reserve of standing room when all the seats are taken.
  const overflow=()=>{
    for(let i=0;i<BALANCE.maxCustomers;i++){
      const n=(c.id+i)%BALANCE.maxCustomers;
      const point={x:-5.3+(n%10)*1.1,z:-2.18+Math.floor(n/10)*.8};
      if(!s.customers.some(g=>g!==c&&distance(g.destination,point)<.55))return {id:'rail',point};
    }
    return {id:'rail',point:{x:5.8,z:-.6}};
  };
  const ordinary=open.filter(x=>x.id!=='warmup');
  const choose=(options:Spot[])=>options[Math.floor(random(s)*options.length)];
  const bench=ordinary.filter(x=>x.id==='rail'||x.id==='gallery');
  const lounge=ordinary.filter(x=>x.id==='lounge'&&x.point.z>5);
  const warm=open.filter(x=>x.id==='warmup');
  const snacks=lounge.concat(ordinary.filter(x=>x.id==='cafe-rest'));
  const seated=bench.concat(snacks);
  const offerBreak=(intent:BreakPlan,value:number,places:Spot[])=>{
    if(!places.length)return;
    offer(value+random(s)*.87,{kind:'break',intent,spot:choose(places)});
  };
  if(!v.warmed)offerBreak('stretch',5.62+1.62*t.patience-t.risk,warm);
  if(p.kind!=='Beginner'&&p.kind!=='Comp kid'&&v.warmed&&fatigue<.6&&v.intent!=='hangboard')
    offerBreak('hangboard',2.6+2*t.competition+(v.goal==='train'?1:0)+crowded*.155,warm.filter(x=>x.point.x>12));
  if(v.thirst>=rules.drinkThreshold)
    offerBreak('water',5.36+3*v.thirst,ordinary.length?ordinary:[overflow()]);
  if(v.attempts>=2&&v.intent!=='snack')offerBreak('snack',3.75+fatigue*2,snacks);
  if(v.attempts&&v.intent!=='phone')offerBreak('phone',3.9+fatigue+.62*(1-t.sociability),seated);
  if(v.lastRoute===p.project&&v.attempts>1&&v.intent!=='tape')
    offerBreak('tape',3.54+1.01*t.persistence+fatigue,ordinary);
  if(v.intent!=='chalk')offerBreak('chalk',3.64+t.competition,ordinary.filter(x=>x.id==='chalk'));
  for(const spot of ordinary){
    const travel=distance(c.position,spot.point)/BALANCE.walkMetresPerTick;
    const group=s.customers.filter(other=>other!==c&&other.zoneId===spot.id&&!other.sideline&&!other.waiting&&
      (other.activity==='walking'||other.activity==='resting'&&other.ticksLeft>travel)&&
      distance(spot.point,other.destination)<=BALANCE.social.nearbyMetres);
    const circle=group.filter(g=>bond(s,c.id,g.id)).length;
    for(const other of group){
      const link=bond(s,c.id,other.id);
      const familiarity=link?Math.min(2.35,.85+link.meetings*.55):0;
      // Choose a seat in the group. More than one familiar face is a draw
      // even when the closest friend is at the other end of the bench.
      const company=other.visit?.intent==='company'||other.visit?.intent==='recover';
      const draw=(company?.7:0)+Math.min(2,Math.max(0,circle-1))*BALANCE.social.companionWeight;
      const team=crew?.members.includes(other.id)?BALANCE.crews.takeBreak:0;
      const companyWeight=team&&style==='social'?BALANCE.crews.styleWeight:0;
      const interest=team+companyWeight+2.78+2.52*t.sociability+familiarity+draw+(v.goal==='social'?.66:0);
      offer(interest+random(s)*.85,{kind:'break',intent:'company',spot,companion:other.id});
    }
  }
  const restScore=fatigue>=rules.restThreshold?4.7+fatigue*3.22:2.65+fatigue*2.34;
  offerBreak('recover',restScore,bench.length?bench:ordinary.length?ordinary:[overflow()]);
  return best??{kind:'break',intent:'recover',spot:overflow()};
}
