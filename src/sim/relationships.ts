import type { Bond, Customer, GameState, GymLayout, Profile, Route, SocialState, Vec2 } from '../shared/contract';
import { BALANCE } from './balance';
import { pick, random } from './random';
import { remember, setting } from './gymLife/memories';
import { lifeOf } from './gymLife/personality';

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
  const before=relationship(record);
  if(!record.meetings||visits.some((n,i)=>record.visits[i]!==n))record.visitsTogether++;
  record.meetings++;
  record.visits=visits;
  record.lastMet=s.tick;
  const stage=relationship(record);
  const kind=record.meetings===1?'met':stage==='partners'?'partners':'friends';
  if(record.meetings===1||before!==stage){
    remember(s.profiles[a],{kind,friend:b,tick:s.tick});
    remember(s.profiles[b],{kind,friend:a,tick:s.tick});
  }
  return record;
}

export function returningFriend(s:GameState,eligible:Profile[]){
  if(!eligible.length||random(s)>=tuning.returnWithFriend)return;
  // Prefer an existing connection who can still spend time together.
  const present=s.customers.filter(c=>c.zoneId!==null&&c.climbsLeft>1);
  let best=0;
  const matches:Profile[]=[];
  for(const p of eligible){
    const score=present.reduce((sum,c)=>{
      const link=bond(s,p.id,c.id);
      return sum+(link?Math.min(link.meetings,tuning.partnerMeetings):0);
    },0);
    if(!score||score<best)continue;
    if(score>best){matches.length=0;best=score}
    matches.push(p);
  }
  if(matches.length)return pick(s,matches);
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
  const t=lifeOf(s.profiles[c.id]).traits;
  if(random(s)<chance*(.54+.63*t.sociability+.41*t.generosity))return candidate;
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
  const previousStage=relationship(link);
  link.climbs++;
  if(previousStage!=='partners'&&relationship(link)==='partners'){
    remember(s.profiles[c.id],{kind:'partners',friend:friend.id,tick:s.tick});
    remember(s.profiles[friend.id],{kind:'partners',friend:c.id,tick:s.tick});
  }
  if(link.meetings>=tuning.friendMeetings){
    for(const guest of [c,friend])if(guest.visit?.goal==='social')guest.visit.goalMet=true;
  }
  const kind=friend.sideline?.filming?'filmed':'watched';
  remember(s.profiles[friend.id],{kind,tick:s.tick,friend:c.id,...setting(r)});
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
