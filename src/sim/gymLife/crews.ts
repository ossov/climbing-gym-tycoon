import type { Bond, Crew, Customer, GameState, Route } from '../../shared/contract';
import { BALANCE } from '../balance';
import { clockAt } from '../clock';
import { record } from '../finance';
import { bond } from './bonds';
import { remember } from './memories';
import { experience } from './projects';

const rules=BALANCE.crews;
export const crewFor=(s:Readonly<GameState>,id:number)=>s.social?.crews?.find(c=>c.members.includes(id));
// Members keep their own preferences. The group's strongest shared trait
// is a small extra preference when deciding between similar choices.
export function crewStyle(s:Readonly<GameState>,crew:Crew){
  let social=0,project=0,explore=0;
  for(const id of crew.members){
    const t=s.profiles[id].life?.traits;
    if(!t)continue;
    social+=t.sociability+t.generosity;
    project+=t.persistence+t.competition;
    explore+=t.curiosity+t.risk;
  }
  if(explore>Math.max(project,social))return 'explore';
  return project>social?'project':'social';
}

const present=(c:Customer)=>c.zoneId!==null&&c.zoneId!=='desk';
const names=(s:GameState,ids:number[])=>ids.map(id=>s.profiles[id].name).join(', ');

function current(s:GameState,link:Bond){
  return link.ids.every(id=>link.lastMet>=s.profiles[id].lastVisit);
}

function regular(link?:Bond){
  return !!link&&(link.daysTogether??0)>=2&&link.meetings>=BALANCE.social.friendMeetings;
}

// A common friend can introduce two people. All three must actually know
// each other, with repeat contact on two sides and a witnessed climb.
function ready(s:GameState,a:number,b:number,c:number){
  const ab=bond(s,a,b),bc=bond(s,b,c),ca=bond(s,c,a);
  if(!ab||!bc||!ca)return false;
  const ties=[ab,bc,ca];
  return ties.some(link=>link.climbs>0)&&ties.filter(regular).length>=2&&
    ties.filter(link=>current(s,link)).length>=2;
}

function form(s:GameState,members:number[]){
  const social=s.social!;
  const arrivals=members.map(id=>clockAt(s.profiles[id].lastVisit))
    .map(t=>t.hour*60+t.minute).sort((a,b)=>a-b);
  const minute=Math.min(BALANCE.lastEntryHour*60-30,Math.round(arrivals[1]/30)*30);
  const crew:Crew={
    id:social.nextCrewId??1,members,formed:s.tick,active:Object.fromEntries(members.map(id=>[id,s.tick])),
    sessions:1,lastSession:s.tick,weekday:(clockAt(s.tick).day-1)%7,minute,
  };
  social.nextCrewId=crew.id+1;
  (social.crews??=[]).push(crew);
  for(const id of members)remember(s.profiles[id],{kind:'crew',tick:s.tick,companions:members.filter(n=>n!==id)});
  record(s,'notice','New climbing crew · '+names(s,members));
  // They might already be working the same line when the crew forms.
  for(const r of s.routes){
    const working=members.filter(id=>s.profiles[id].project===r.id&&experience(s.profiles[id],r));
    if(!r.pending&&working.length>=2){
      crew.project={route:r.id,revision:r.revision,started:s.tick,participants:working};
      break;
    }
  }
}

function session(s:GameState,crew:Crew){
  const day=clockAt(s.tick).day;
  if(clockAt(crew.lastSession).day===day)return;
  // A pair hanging out still maintains that friendship. Only count a
  // group session if at least three interacted during overlapping visits.
  const together=s.customers.filter(g=>present(g)&&crew.active[g.id]>=s.profiles[g.id].lastVisit);
  if(together.length<3)return;
  crew.sessions++;
  crew.lastSession=s.tick;
}

// Run on an actual conversation or witnessed attempt, never on a frame or
// a count of how many people happen to be standing near the same bench.
export function crewContact(s:GameState,a:number,b:number){
  const left=crewFor(s,a),right=crewFor(s,b);
  if(left&&right&&left!==right)return;
  const here=s.customers.filter(present).map(g=>g.id);
  if(!here.includes(a)||!here.includes(b))return;
  const crew=left??right;
  if(!crew){
    for(const c of here){
      if(c===a||c===b||crewFor(s,c)||!ready(s,a,b,c))continue;
      form(s,[a,b,c].sort((x,y)=>x-y));
      return;
    }
    return;
  }
  if(!left||!right){
    if(crew.members.length>=rules.maxSize||clockAt(crew.formed).day===clockAt(s.tick).day)return;
    const newcomer=left?b:a,host=left?a:b;
    if(!regular(bond(s,host,newcomer)))return;
    const sponsor=crew.members.find(id=>id!==host&&here.includes(id)&&
      regular(bond(s,id,newcomer))&&
      ready(s,host,newcomer,id));
    if(!sponsor)return;
    crew.members.push(newcomer);
    crew.active[sponsor]=s.tick;
    remember(s.profiles[newcomer],{kind:'crew',tick:s.tick,companions:[host,sponsor]});
    record(s,'notice',s.profiles[newcomer].name+' started climbing with '+s.profiles[host].name+' and '+s.profiles[sponsor].name);
  }
  crew.active[a]=crew.active[b]=s.tick;
  session(s,crew);
}

// Closing a project never erases anybody's individual record. A different
// revision on the same lane must earn its own history.
export function crewAttempt(s:GameState,c:Customer,r:Route,watcher?:Customer){
  const crew=crewFor(s,c.id);
  if(!crew||r.pending)return;
  const tried=(id:number)=>experience(s.profiles[id],r);
  const others=crew.members.filter(id=>id!==c.id&&tried(id)?.sends===0);
  const watched=watcher&&crew.members.includes(watcher.id);
  if(!crew.project&&!c.completes&&!tried(c.id)?.sends){
    const partners=others.filter(id=>s.profiles[id].project===r.id);
    if(partners.length||watched){
      crew.project={route:r.id,revision:r.revision,started:s.tick,participants:[c.id,...partners]};
    }
  }
  const project=crew.project;
  if(!project||project.route!==r.id||project.revision!==r.revision)return;
  if(!project.participants.includes(c.id)&&(!tried(c.id)?.sends||c.completes))project.participants.push(c.id);
  if(c.completes){
    if(tried(c.id)?.sends===1)crew.lastSend={climber:c.id,route:r.id,grade:r.grade,revision:r.revision,tick:s.tick};
    if(project.participants.every(id=>tried(id)?.sends))delete crew.project;
  }
}

export function refreshCrews(s:GameState){
  if(!s.social?.crews)return;
  const day=clockAt(s.tick).day;
  s.social.crews=s.social.crews.filter(crew=>{
    if(day-clockAt(crew.lastSession).day>rules.quietDays)return false;
    crew.members=crew.members.filter(id=>{
      if(day-clockAt(crew.active[id]).day<=rules.inactiveDays)return true;
      delete crew.active[id];
      return false;
    });
    if(crew.members.length<3)return false;
    const p=crew.project;
    if(p){
      p.participants=p.participants.filter(id=>crew.members.includes(id));
      const route=s.routes.find(r=>r.id===p.route);
      if(!route||!p.participants.some(id=>!experience(s.profiles[id],route)?.sends))delete crew.project;
    }
    return true;
  });
}
