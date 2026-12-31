import type { Bond, Customer, GameState, GymLayout, Profile, Route, SocialState, Vec2 } from '../shared/contract';
import { BALANCE } from './balance';
import { pick, random } from './random';

const tuning=BALANCE.social;
export const social=(s:GameState):SocialState=>s.social??={bonds:{},nextTalk:0};
const key=(a:number,b:number)=>Math.min(a,b)+'/'+Math.max(a,b);
export const bond=(s:GameState,a:number,b:number)=>s.social?.bonds[key(a,b)];
export const distance=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
export const revision=(r:Route)=>r.revision-Number(!!r.pending);

export function relationship(link?:Bond){
  if(!link)return 'strangers';
  if(link.meetings>=tuning.partnerMeetings&&link.climbs>=tuning.partnerClimbs&&link.visitsTogether>1)return 'partners';
  return link.meetings>=tuning.friendMeetings?'friends':'familiar';
}

// A conversation or an observed attempt counts once, regardless of how
// many frames or lines it lasts. There is no passive proximity timer.
export function meet(s:GameState,a:number,b:number){
  const ids:[number,number]=[Math.min(a,b),Math.max(a,b)];
  const visits:[number,number]=[s.profiles[ids[0]].visits,s.profiles[ids[1]].visits];
  const links=social(s).bonds;
  const record:Bond=links[key(a,b)]??={
    ids,meetings:0,climbs:0,visitsTogether:0,visits,lastMet:s.tick,
  };
  if(!record.meetings||visits.some((n,i)=>record.visits[i]!==n))record.visitsTogether++;
  record.meetings++;
  record.visits=visits;
  record.lastMet=s.tick;
  return record;
}

export function returningFriend(s:GameState,eligible:Profile[]){
  if(!eligible.length||random(s)>=tuning.returnWithFriend)return;
  // Prefer an existing connection who can still spend time together.
  const present=s.customers.filter(c=>c.zoneId!==null&&c.climbsLeft>1);
  const familiar=eligible.filter(p=>present.some(c=>bond(s,p.id,c.id)));
  const friends=familiar.filter(p=>present.some(c=>(bond(s,p.id,c.id)?.meetings??0)>=tuning.friendMeetings));
  if(familiar.length)return pick(s,friends.length?friends:familiar);
}

type Spot={id:string;point:Vec2};
export function company(s:GameState,c:Customer,spots:Spot[]){
  const guests=s.customers.filter(g=>g!==c&&!g.sideline&&(g.activity==='resting'||g.activity==='walking'));
  let best=0;
  const choices:Spot[]=[];
  for(const spot of spots){
    if(spot.id==='warmup')continue;
    for(const other of guests){
      if(other.zoneId!==spot.id||distance(spot.point,other.destination)>tuning.nearbyMetres)continue;
      const score=1+Math.min(4,bond(s,c.id,other.id)?.meetings??0);
      if(score>best){best=score;choices.length=0}
      if(score===best)choices.push(spot);
    }
  }
  if(best&&random(s)<(best>1?tuning.restNearFriend:tuning.meetSomeone))return pick(s,choices);
}

export function watchSpot(s:GameState,layout:GymLayout,c:Customer){
  if(c.sideline?.role==='watch')return;
  const candidates=[];
  for(const g of s.customers){
    if(!g.routeId||g===c)continue;
    const link=bond(s,c.id,g.id);
    if(!link)continue;
    const approaching=g.activity==='walking'||g.brushing;
    if(g.activity!=='climbing'&&!(approaching&&link.meetings>=tuning.friendMeetings))continue;
    const r=s.routes.find(route=>route.id===g.routeId)!;
    const wall=layout.zones.find(z=>z.id===r.zoneId);
    const spot=wall?.kind==='wall'&&wall.sidelines?.[r.lane];
    if(!spot||r.pending||s.customers.some(v=>v!==c&&v.sideline?.route===r.id))continue;
    const travel=distance(c.position,spot.watch)/BALANCE.walkMetresPerTick;
    if(!approaching&&travel+tuning.watchLeadTicks>g.ticksLeft)continue;
    candidates.push({g,r,spot,link});
  }
  const candidate=candidates.sort((a,b)=>b.link.meetings-a.link.meetings)[0];
  if(!candidate)return;
  const chance=relationship(candidate.link)==='familiar'?tuning.watchFamiliar:tuning.watchFriend;
  if(random(s)<chance)return candidate;
}

export function witness(s:GameState,c:Customer){
  return s.customers.find(g=>g.sideline?.role==='watch'&&g.sideline.partner===c.id&&
    g.sideline.route===c.routeId&&g.activity==='resting'&&g.duration-g.ticksLeft>=tuning.watchLeadTicks);
}

export function rememberAttempt(s:GameState,c:Customer,r:Route){
  const friend=witness(s,c);
  if(!friend)return;
  const link=meet(s,c.id,friend.id);
  const prev=link.memory;
  link.climbs++;
  link.memory={climber:c.id,route:r.id,revision:revision(r),sent:c.completes,
    filmed:!!friend.sideline?.filming,
    visit:s.profiles[c.id].visits,tick:s.tick,
    repeated:!!prev&&!prev.sent&&prev.climber===c.id&&prev.route===r.id&&prev.revision===revision(r)};
}

// A friend can take the next go if nobody is already in the public line.
export function nextInLine(s:GameState,r:Route){
  if(r.pending||s.customers.some(g=>g.waiting?.route===r.id&&g.waiting.revision===r.revision))return;
  return s.customers.find(g=>g.sideline?.role==='watch'&&g.sideline.route===r.id&&
    g.sideline.revision===r.revision&&g.activity==='resting'&&g.climbsLeft>0&&
    Math.abs(s.profiles[g.id].skill-r.grade)<=2);
}
