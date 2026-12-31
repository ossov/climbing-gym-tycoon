import { isRoped } from '../../shared/palette';
import type { Customer, GameState, Profile, Route, Strength } from '../../shared/contract';
import { BALANCE } from '../balance';
import { random } from '../random';
import { bound, lifeOf, visitOf } from './personality';
import { remember, setting } from './memories';

const rules=BALANCE.life;
// The grade is the shared difficulty scale. Relative strengths decide why
// the same grade on the slab and the roof can feel very different.
const demands:Record<string,[Strength,Strength,Strength]>={
  slab:['footwork','flexibility','reading'],vert:['fingers','reading','footwork'],
  cave:['power','fingers','flexibility'],lead:['endurance','power','reading'],
  rope:['endurance','footwork','reading'],auto:['endurance','fingers','footwork'],
};
function wallDemand(zoneId:string){
  if(zoneId.startsWith('tower-'))return demands.rope;
  if(['kids-1','garden-11','garden-12','comp-3'].includes(zoneId))return demands.slab;
  if(['garden-9','garden-10','comp-2'].includes(zoneId))return demands.cave;
  return demands[zoneId]??demands.vert;
}
export function ability(p:Profile,r:Route){
  const {skills}=lifeOf(p),[a,b,c]=wallDemand(r.zoneId);
  return .2*p.skill+.43*skills[a]+.23*skills[b]+.14*skills[c];
}

export function experience(p:Profile,r:Route){
  const record=p.life?.history[r.id];
  return record?.revision===r.revision-Number(!!r.pending)?record:undefined;
}

export function sendChance(p:Profile,r:Route,c:Customer){
  const previous=experience(p,r);
  const familiarity=Math.min(rules.learningCap,(previous?.tries??0)*rules.learningPerTry);
  const tired=(c.fatigue??0)*rules.fatiguePenalty;
  const prepared=c.visit?.warmed?.035:0;
  return bound(.58+(ability(p,r)-r.grade)*.16+familiarity+prepared-tired,.045,.97);
}

export function startAttempt(s:GameState,c:Customer,r:Route){
  const p=s.profiles[c.id],previous=experience(p,r);
  const odds=sendChance(p,r,c);
  c.completes=random(s)<odds;
  // Failed moves are not fixed by visitor id. A familiar sequence becomes
  // easier to read, but a tired climber can still come off lower down.
  const prior=previous?.best??0;
  const target=.27+.46*odds+random(s)*.28;
  const learned=prior+rules.reachGain-(c.fatigue??0)*.16;
  c.highPoint=c.completes?1:bound(Math.max(target,learned),.27,rules.maximumMiss);
}

export function finishAttempt(s:GameState,c:Customer,r:Route){
  const p=s.profiles[c.id],life=lifeOf(p),visit=visitOf(s,c);
  const snapshot=setting(r);
  const history=life.history[r.id]=experience(p,r)??{revision:snapshot.revision,tries:0,sends:0,best:0};
  const previous=history.best;
  if(visit.goal==='project'&&c.completes&&p.project===r.id||
     visit.goal==='explore'&&!history.tries||
     visit.goal==='train'&&r.grade>=p.skill||
     visit.goal==='climb'&&visit.attempts>=1)visit.goalMet=true;
  history.tries++;
  history.best=Math.max(previous,c.completes?1:c.highPoint??0);
  visit.attempts++;visit.breaks=0;visit.warmed=true;
  visit.lastRoute=r.id;visit.lastRevision=snapshot.revision;
  const memory={tick:s.tick,...snapshot,tries:history.tries};
  if(c.completes){
    history.sends++;
    const category=isRoped(r.zoneId)?'bestRope':'bestBoulder';
    const record=r.grade>(life[category]??-1);
    if(record)life[category]=r.grade;
    if(record||history.sends===1||p.project===r.id)remember(p,{...memory,kind:'sent'});
    if(p.project===r.id)p.project=null;
  }else if(!history.sends){
    const previousProject=p.project;
    // One difficult detour should not erase a project someone keeps returning to.
    if(!p.project||p.project===r.id||life.traits.persistence<.46||history.tries>(life.history[p.project]?.tries??0)){
      p.project=r.id;
    }
    if(p.project===r.id&&previousProject!==r.id)remember(p,{...memory,kind:'project'});
    else if(previous>0&&history.best>previous)remember(p,{...memory,kind:'progress'});
  }
  const practice=rules.practice*(r.grade>=p.skill-1?1:.36);
  const demand=wallDemand(r.zoneId);
  demand.forEach((key,i)=>{life.skills[key]=bound(life.skills[key]+practice/(i+1),0,8)});
  p.skill=bound(p.skill+practice*.55,0,8);
}
