import { zonesOf } from '../shared/contract';
import type { Customer, GameState, GymLayout, Intention, Memory, Profile, Strength, Traits, Visit } from '../shared/contract';
import { gradeLabel } from '../shared/palette';
import { BALANCE } from '../sim/balance';
import { clockAt } from '../sim/clock';
import { personality, strongest } from '../sim/gymLife/personality';
import { experience } from '../sim/gymLife/projects';
import { distance, relationship } from '../sim/relationships';
import { inLine } from '../sim/turns';
import { escaped, colorChip, timeOf } from './format';
import { icon } from './icons';
import { crewLink } from './crews';

const goals:Record<Visit['goal'],string>={
  project:'Finish a project',social:'Climb with friends',explore:'Try new routes',
  train:'Work on technique',climb:'Get some climbs in',
};
const actions:Record<Intention,string>={
  stretch:'Stretching',hangboard:'Training on the hangboard',water:'Drinking water',snack:'Having a snack',
  phone:'Checking the phone',tape:'Taping fingers',recover:'Catching a breath',company:'Taking a break',
  chalk:'Chalking up',project:'Trying the project again',explore:'Trying a different line',
  challenge:'Pushing the grade',easy:'Warming up',turn:'Taking a turn',watch:'Watching a climb',
  queue:'Waiting for a turn',leave:'Heading home',
};
const strengthNames:Record<Strength,string>={
  fingers:'Finger strength',footwork:'Footwork',power:'Power',endurance:'Endurance',
  flexibility:'Flexibility',reading:'Route reading',
};
const traits:Record<keyof Traits,string>={
  sociability:'Outgoing',competition:'Competitive',persistence:'Persistent',confidence:'Confident',
  patience:'Patient',generosity:'Supportive',curiosity:'Curious',risk:'Adventurous',
};
const nameOf=(s:Readonly<GameState>,id?:number)=>id&&s.profiles[id]?.name||'a friend';

export function activity(s:Readonly<GameState>,c:Customer,layout:GymLayout){
  const place=zonesOf(layout,s.rooms).find(z=>z.id===c.zoneId)?.name;
  const r=s.routes.find(route=>route.id===(c.routeId??c.waiting?.route));
  const visit=c.visit;
  if(!place)return 'Heading home';
  if(c.zoneId==='desk')return c.activity==='walking'?'Heading to check-in':'Checking in';
  if(c.brushing&&r)return 'Brushing '+r.name;
  if(c.activity==='training')return 'Training · '+place;
  if(c.activity==='celebrating')return 'Sent '+r?.name;
  if(c.activity==='landing')return 'Coming down from '+r?.name;
  if(c.sideline){
    const other=s.customers.find(g=>g.id===c.sideline!.partner);
    if(!other)return 'By the wall';
    if(c.sideline.role==='meet'||other.sideline?.role==='meet')return 'Catching up with '+other.name;
    if(c.activity==='walking')return 'Going to watch '+other.name;
    if(c.sideline.filming&&other.activity==='climbing')return 'Filming '+other.name;
    return (other.activity==='climbing'?'Watching ':'Waiting for ')+other.name;
  }
  if(c.waiting&&r){
    const position=inLine(s,r).indexOf(c)+1;
    return (position?'#'+position+' in line for ':'Waiting for ')+r.name;
  }
  if(c.activity==='walking')return r?'Heading to '+r.name:'Walking to '+place;
  if(c.activity==='climbing'&&r){
    if(s.profiles[c.id].project===r.id)return 'Back on '+r.name;
    if(visit?.intent==='easy')return (visit.warmed?'Taking it easy on ':'Warming up on ')+r.name;
    if(visit?.intent==='challenge')return 'Pushing the grade on '+r.name;
    return 'Climbing '+r.name;
  }
  if(s.social?.chat?.ids.includes(c.id))return 'Chatting with '+nameOf(s,s.social.chat.ids.find(id=>id!==c.id));
  if(visit?.intent==='company'&&s.customers.some(o=>o.id===visit.companion&&o.activity==='resting'&&
      o.zoneId===c.zoneId&&distance(o.position,c.position)<=BALANCE.social.nearbyMetres))
    return 'Resting with '+nameOf(s,visit.companion);
  return (visit?.intent?actions[visit.intent]:'Resting')+' · '+place;
}

function routine(p:Profile){
  if(!p.routine)return 'No fixed schedule';
  const {weekday,minute,usualVisits}=p.routine;
  const day=weekday===undefined?'':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][weekday]+' ';
  const h=Math.floor(minute/60);
  return (usualVisits>1?'Usually ':'First seen ')+day+(h%12||12)+':'+String(minute%60).padStart(2,'0')+(h<12?' AM':' PM');
}

function highlight(t:Traits){
  const keys=Object.keys(t) as (keyof Traits)[];
  const tags=keys.sort((a,b)=>t[b]-t[a]).map(k=>traits[k]);
  if(t.sociability<.23)tags.unshift('Quiet');
  else if(t.risk<.18)tags.unshift('Cautious');
  return tags.slice(0,2).join(' · ');
}

function memoryText(s:Readonly<GameState>,event:Memory){
  const friend=nameOf(s,event.friend);
  const r=s.routes.find(route=>route.id===event.route);
  const what=r?r.name+(event.grade===undefined?'':' · '+gradeLabel(r.zoneId,event.grade)):'a climb';
  switch(event.kind){
    case 'met':return 'Met '+friend;
    case 'friends':return 'Became friends with '+friend;
    case 'partners':return 'Started climbing regularly with '+friend;
    case 'watched':return 'Watched '+friend+' on '+what;
    case 'filmed':return 'Filmed '+friend+' on '+what;
    case 'reset':return 'Project reset · '+what;
    case 'progress':return 'Reached a new high point on '+what;
    case 'sent':return 'Sent '+what+(event.tries&&event.tries>1?' on try '+event.tries:'');
    case 'project':return 'Picked a project · '+what;
    case 'trained':return event.equipment&&event.equipment!=='hangboard'?'Worked out in the training room':'Trained on the hangboard';
    case 'crew':return 'Joined a crew with '+event.companions?.map(id=>nameOf(s,id)).join(' and ');
  }
}

function connections(s:Readonly<GameState>,id:number){
  const links=Object.values(s.social?.bonds??{}).filter(b=>b.ids.includes(id))
    .sort((a,b)=>b.visitsTogether-a.visitsTogether||b.meetings-a.meetings||b.lastMet-a.lastMet);
  return links.slice(0,4).map(link=>{
    const other=link.ids.find(person=>person!==id)!;
    const present=s.customers.some(c=>c.id===other);
    const stage=relationship(link);
    const label=stage==='partners'?'Climbing partner':stage==='friends'?'Friend':'Familiar face';
    return `<button class="list-item" data-act="person/${other}">
      <canvas width="96" height="96" data-profile="${other}"></canvas>
      <span><b>${escaped(nameOf(s,other))}</b><small>${label} · ${present?'Here now':'Away'}</small></span>${icon('next',16)}</button>`;
  }).join('');
}

export function profile(s:Readonly<GameState>,id:number,layout:GymLayout){
  const p=s.profiles[id],c=s.customers.find(customer=>customer.id===id);
  if(!p)return '<p>This visitor is no longer on the roster.</p>';
  // Legacy visitors can be inspected before their first visit since updating.
  // Generating a read-only preview must not advance the simulation.
  const life=p.life??personality(p),best=strongest(life);
  const project=s.routes.find(r=>r.id===p.project);
  const progress=project&&experience(p,project);
  const wall=zonesOf(layout,s.rooms).filter(z=>z.kind==='wall').map(z=>({
    name:z.name,tries:s.routes.filter(r=>r.zoneId===z.id).reduce((sum,r)=>sum+(experience(p,r)?.tries??0),0)
  })).sort((a,b)=>b.tries-a.tries)[0];
  const friends=connections(s,id);
  const condition=!c?'Away':(c.fatigue??0)>.74?'Pumped':(c.visit?.thirst??0)>=BALANCE.life.drinkThreshold?'Thirsty':
    (c.fatigue??0)>.36?'Working hard':c.visit?.warmed?'Warmed up':'Fresh';
  const skills=(Object.keys(life.skills) as Strength[]).sort((a,b)=>life.skills[b]-life.skills[a]);
  return `<section class="climber">
    <div class="identity">
      <canvas width="180" height="180" data-profile="${p.id}"></canvas>
      <div><small>${escaped(p.kind)}</small><strong>${escaped(p.name)}</strong>
      <span>${highlight(life.traits)}</span></div>
    </div>
    <div class="visit">
      <div class="intention">${icon('activity',17)}<b>${c?escaped(activity(s,c,layout)):'Left the gym'}</b></div>
      ${c?.visit?`<div>${c.visit.goalMet?'<b>Goal met</b>':'Goal'} · ${goals[c.visit.goal]}</div>`:''}
      <div>${routine(p)}</div>
    </div>
    ${crewLink(s,id)}
    <div class="totals">
      <div><b>${p.visits}</b>Visits</div><div><b>${p.sends}</b>Sends</div>
      <div><b>${p.satisfaction}%</b>Satisfaction</div>
    </div>
    ${project?`<h3>Current project</h3>
      <button class="list-item project-link" data-act="route/${project.id}">${colorChip(project)}
      <span><b>${escaped(project.name)}</b><small>${project.pending?'Reset queued':progress?
        progress.tries+(progress.tries===1?' try':' tries')+(progress.best?' · Best reach '+Math.round(progress.best*100)+'%':''):'Unfinished'}</small></span>
      ${icon('next',16)}</button>`:''}
    ${c?.speech&&c.speechUntil>s.tick?`<blockquote>“${escaped(c.speech)}”</blockquote>`:''}
    <h3>Climbing style <small>${condition}</small></h3>
    <div class="strength">${icon('flag',17)} Strongest in ${strengthNames[best].toLowerCase()}</div>
    <div class="skills">${skills.map(k=>`<div>${strengthNames[k]}
      <div class="meter" role="meter" aria-label="${strengthNames[k]}" aria-valuenow="${life.skills[k].toFixed(1)}" aria-valuemin="0" aria-valuemax="8">
      <i style="width:${Math.round(life.skills[k]*12.5)}%"></i></div></div>`).join('')}</div>
    <div class="records">
      ${wall?.tries?`<div>Most climbed <b>${escaped(wall.name)}</b></div>`:''}
      <div>Best boulder <b>${life.bestBoulder===undefined?'—':gradeLabel('slab',life.bestBoulder)}</b></div>
      <div>Best rope <b>${life.bestRope===undefined?'—':gradeLabel('rope',life.bestRope)}</b></div>
    </div>
    <h3>Climbing circle</h3>
    ${friends||'<p>No climbing buddies yet.</p>'}
    <h3>Recent memories</h3>
    ${life.memories.map(event=>`<div class="recollection">
      <small>Day ${clockAt(event.tick).day} · ${timeOf(event.tick)}</small>
      ${escaped(memoryText(s,event))}</div>`).join('')||'<p>No memories yet.</p>'}
  </section>`;
}
