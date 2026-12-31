import type { Crew, Customer, GameState } from '../shared/contract';
import { gradeLabel } from '../shared/palette';
import { clockAt } from '../sim/clock';
import { crewFor, crewStyle } from '../sim/gymLife/crews';
import { experience } from '../sim/gymLife/projects';
import { colorChip, escaped } from './format';
import { icon } from './icons';

const weekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const habits={
  project:'They like working a problem together and taking turns.',
  explore:'They like trying unfamiliar routes on the same wall.',
  social:'They make time for a shared break between climbs.',
};
const here=(s:Readonly<GameState>,id:number)=>s.customers.find(c=>c.id===id&&c.zoneId!==null);
const present=(s:Readonly<GameState>,g:Crew)=>g.members.filter(id=>here(s,id)).length;
const title=(g:Crew)=>weekdays[g.weekday]+(g.minute<720?' mornings':g.minute<1020?' afternoons':' evenings');
function hour(g:Crew){
  const h=Math.floor(g.minute/60);
  return (h%12||12)+':'+String(g.minute%60).padStart(2,'0')+(h<12?' AM':' PM');
}
const portraits=(g:Crew)=>`<span class="crew-faces">${g.members.map(id=>
  `<canvas width="96" height="96" data-profile="${id}" aria-hidden="true"></canvas>`).join('')}</span>`;
const count=(s:Readonly<GameState>,g:Crew)=>`${present(s,g)} of ${g.members.length} here`;
const project=(s:Readonly<GameState>,g:Crew)=>s.routes.find(r=>r.id===g.project?.route&&
  r.revision-Number(!!r.pending)===g.project.revision);

export function rosterTabs(s:Readonly<GameState>,crews:boolean){
  return `<div class="roster-tabs" role="group" aria-label="Climber lists">
    <button data-act="here" aria-pressed="${!crews}">Here now <b>${s.customers.length}</b></button>
    <button data-act="crews" aria-pressed="${crews}">Crews <b>${s.social?.crews?.length??0}</b></button></div>`;
}

export function crewLink(s:Readonly<GameState>,id:number){
  const g=crewFor(s,id);
  return g?`<button class="crew-link" data-act="crew/${g.id}">${icon('folk',21)}
    <span><b>${title(g)}</b><small>Climbing crew · ${count(s,g)}</small></span>${icon('next',16)}</button>`:'';
}

export function crewList(s:Readonly<GameState>){
  const groups=[...s.social?.crews??[]].sort((a,b)=>
    present(s,b)-present(s,a)||b.lastSession-a.lastSession||a.id-b.id);
  if(!groups.length)return `<div class="empty-crew">${icon('folk',37)}
    <strong>No crews yet</strong><p>Watch for friends who keep coming back to climb together. Crews of three to five form over several visits.</p></div>`;
  return groups.map(g=>{
    const r=project(s,g);
    const names=g.members.map(id=>escaped(s.profiles[id].name)).join(', ');
    return `<button class="crew-card" data-act="crew/${g.id}">
      <span class="crew-row">${portraits(g)}<small class="${present(s,g)?'present':''}">${count(s,g)}</small>${icon('next',16)}</span>
      <span class="crew-row"><strong>${title(g)}</strong><small>${hour(g)}</small></span>
      <span class="crew-names">${names}</span>
      ${r?`<span class="crew-route"><i style="background:${r.colour}"></i>${escaped(r.name)} · ${gradeLabel(r.zoneId,r.grade)}</span>`:''}
    </button>`;
  }).join('');
}

export function crewDetail(s:Readonly<GameState>,id:number,activity:(c:Customer)=>string){
  const g=s.social?.crews?.find(x=>x.id===id);
  if(!g)return '<p>This crew has drifted apart. Their friendships and memories are still in their profiles.</p>';
  const r=project(s,g);
  const last=g.lastSend;
  const sent=s.routes.find(route=>route.id===last?.route);
  const session=clockAt(g.lastSession).day;
  const sentCount=r?g.members.filter(n=>experience(s.profiles[n],r)?.sends).length:0;
  const working=g.project?.participants.filter(n=>r&&!experience(s.profiles[n],r)?.sends)
    .map(n=>escaped(s.profiles[n].name)).join(' · ');
  const people=g.members.map(member=>{
    const c=here(s,member);
    const attempt=r&&experience(s.profiles[member],r);
    const stat=!attempt?'':attempt.sends?'Sent':attempt.tries+(attempt.tries===1?' try':' tries');
    return `<button class="list-item crew-member" data-act="person/${member}">
      <canvas width="96" height="96" data-profile="${member}"></canvas>
      <span><b>${escaped(s.profiles[member].name)}</b>${stat?`<em>${stat}</em>`:''}
      <small>${c?escaped(activity(c)):'Away'}</small></span>${icon('next',16)}</button>`;
  }).join('');
  return `<section class="crew-view">
    <div class="crew-banner">
      <div class="crew-row">${portraits(g)}<small>${count(s,g)}</small></div>
      <strong>${title(g)}</strong>
      <div>Weekly around ${hour(g)} · Since day ${clockAt(g.formed).day}</div>
    </div>
    <div class="crew-habit">${habits[crewStyle(s,g)]}</div>
    ${r&&g.project?`<h3>Shared project <small>Since day ${clockAt(g.project.started).day}</small></h3>
      <button class="list-item project-link" data-act="route/${r.id}">${colorChip(r)}
        <span><b>${escaped(r.name)}</b><small>${r.pending?'Reset queued':working+(sentCount?' · '+sentCount+' sent':'')}</small></span>
        ${icon('next',16)}</button>`:''}
    <h3>Members <small>${g.sessions} session${g.sessions===1?'':'s'} together</small></h3>
    ${people}
    <h3>Crew history</h3>
    ${last&&sent?`<div class="recollection"><small>Day ${clockAt(last.tick).day} · Project send</small>
      ${escaped(s.profiles[last.climber].name)} sent ${escaped(sent.name)} · ${gradeLabel(sent.zoneId,last.grade)}</div>`:''}
    ${g.sessions>1?`<div class="recollection"><small>Day ${session}</small>Last group session</div>`:''}
    <div class="recollection"><small>Day ${clockAt(g.formed).day}</small>Started climbing as a crew</div>
  </section>`;
}
