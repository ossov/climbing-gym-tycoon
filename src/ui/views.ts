import { zonesOf, type Activity, type Customer, type DayBook, type GameState, type GymLayout, type RoomId, type Route,
  type Vec2 } from '../shared/contract';
import { COLOUR_NAMES, gradeLabel, HOLD_COLOURS } from '../shared/palette';
import { BALANCE } from '../sim/balance';
import { clockAt } from '../sim/clock';
import { buildProblem, dailyCost, fairPrice, ROOM_IDS, ROOM_RULES, topPrice } from '../sim/rooms';
import { icon, type Icon } from './icons';

export const money=(n:number) => (n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en-US');
export const signed=(n:number) => (n>0?'+':'')+money(n);
export const timeOf=(tick:number) => {
  const { hour, minute }=clockAt(tick);
  return (hour%12||12)+':'+String(minute).padStart(2,'0')+(hour<12?' AM':' PM');
};
export const net=(day: DayBook) => day.income+day.sales-day.resets-day.operations;
export const mood=(state:Readonly<GameState>) => {
  const sample=state.customers.map(c=>state.profiles[c.id]);
  return sample.length?Math.round(sample.reduce((n,p)=>n+p.satisfaction,0)/sample.length)+'%':'—';
};
export function escaped(value:string) {
  const span=document.createElement('span');
  span.textContent=String(value);
  return span.innerHTML;
}
export const control=(action:string,mark:Icon,label:string,cls='') =>
  `<button class="symbol ${cls}" data-act="${action}" title="${label}" aria-label="${label}">${icon(mark)}</button>`;
export const row=(name:string,value:string,cls='')=>
  `<div class="detail"><span>${name}</span><strong class="${cls}">${value}</strong></div>`;
export const colorChip=(r:Route)=>`<span class="grade" style="--hold:${r.colour}">${gradeLabel(r.zoneId,r.grade)}</span>`;
const stateName:Record<Activity,string>={
  walking:'Walking',climbing:'Climbing',checkingIn:'Checking in',resting:'Resting',training:'Training',celebrating:'Topping out',landing:'Coming down',
};
function activity(c:Customer,layout:GymLayout) {
  const place=zonesOf(layout).find(z=>z.id===c.zoneId)?.name;
  return place?stateName[c.activity]+' · '+place:'Leaving the gym';
}

export function pricing(price:number, state:Readonly<GameState>) {
  const top=topPrice(state), demand=Math.max(0, Math.round((1-price/top)*100));
  return `<div class="banner pass">
    <span>ALL-DAY ENTRY</span><strong>${money(price)}</strong>
    <small>One climber · Gear included</small>
    <div class="stripes"></div>
  </div>
  <div class="stepper">${control('cheaper','minus','Decrease price')}
    <b>${money(price)} <small>/ pass</small></b>${control('dearer','add','Increase price')}</div>
  <label for="price-slider" class="range-label"><span>$0</span><span>Day pass</span><span>${money(top)}</span></label>
  <input type="range" id="price-slider" min="0" max="${top}" value="${price}" aria-label="Day pass price"/>
  ${row('Expected demand',demand+'%',demand<20?'burnt':'positive')}
  <div class="meter"><i style="width:${demand}%"></i></div>
  ${row('Visitors call it fair at',money(fairPrice(state)))}
  <p>${!demand?'Nobody will come in at this price.':price===0?'Free entry brings in climbers but earns no pass revenue.':'New arrivals pay the updated rate. Visitors already in line keep their original price.'}</p>
  <button class="primary" data-act="apply-price" ${price===state.dayPassPrice?'disabled':''}>${price===state.dayPassPrice?'Current price':'Set price to '+money(price)}</button>`;
}

export function finances(state: Readonly<GameState>) {
  const today=state.today, profit=net(today), remaining=today.operations?0:dailyCost(state);
  return `<div class="banner money"><span>AVAILABLE CASH</span><strong>${money(state.cash)}</strong>
    <small>Day ${today.day} · ${today.admissions} admissions</small></div>
    ${row('Admission sales',signed(today.income),'positive')}
    ${state.rooms.includes('cafe')?row('Café sales',signed(today.sales),'positive'):''}
    ${row('Route setting',money(-today.resets))}
    ${row('Operations',money(-today.operations))}
    <div class="total">${row('Net today',signed(profit),profit<0?'burnt':'positive')}</div>
    ${today.building?row('New rooms (one-off)',money(-today.building)):''}
    ${remaining?`<p>Rent, utilities and staff cost ${money(remaining)} at closing. You need ${money(Math.max(0,remaining-profit))} more to break even today.</p>`:'<p>Operating costs have been paid for the day.</p>'}
    <button class="secondary" data-act="pricing">Edit day pass · ${money(state.dayPassPrice)}</button>
    <h3>Previous days</h3>
    ${state.history.length?state.history.map(b=>row('Day '+b.day+' · '+b.admissions+' visits',signed(net(b)),net(b)<0?'burnt':'positive')).join(''):'<p>Your first daily report arrives at midnight.</p>'}`;
}

export function routes(s:Readonly<GameState>,layout:GymLayout) {
  return zonesOf(layout,s.rooms).filter(z=>z.kind==='wall').map(w=>`<h3>${w.name} <small>${w.discipline==='boulder'?'Boulder':w.discipline==='topRope'?'Top rope':w.discipline==='lead'?'Lead':'Autobelay'}</small></h3>
  ${s.routes.filter(r=>r.zoneId===w.id).map(r=>`<button class="list-item" data-act="route/${r.id}">
    ${colorChip(r)}<span><b>${r.name}</b><small>${r.pending?'Reset queued':r.sends+' sends · '+r.attempts+' attempts'}</small></span>${icon('next',16)}</button>`).join('')}`).join('');
}

export function setting(s:Readonly<GameState>,r:Route,grade:number,colour:string) {
  const occupied=s.customers.find(c=>c.routeId===r.id);
  return `<div class="list-item current">${colorChip(r)}<span><b>${r.name}</b>
    <small>${occupied?'Reserved by '+escaped(occupied.name):'Available to climb'}</small></span></div>
    ${row('Successful climbs',r.sends+' / '+r.attempts)}
    ${r.pending?`<p>Reset paid. ${gradeLabel(r.zoneId,r.pending.grade)} goes up when this climber is clear.</p>`:`
    <h3>New grade</h3>
    <div class="stepper">${control('easier','minus','Easier grade')}
      <b>${gradeLabel(r.zoneId,grade)}</b>${control('harder','add','Harder grade')}</div>
    <h3>Hold colour</h3><div class="swatches">
    ${HOLD_COLOURS.map((v,i)=>`<button data-act="colour/${i}" aria-label="${COLOUR_NAMES[i]}" aria-pressed="${v===colour}" style="--swatch:${v}">${v===colour?icon('check',17):''}</button>`).join('')}</div>
    <p>${occupied?'This climber will finish first. The setter reserves the route and charges you now.':'New holds go up immediately.'} Resetting clears attempts and sends for this route.</p>
    <button class="primary" data-act="confirm-route" ${s.cash<BALANCE.resetCost?'disabled':''}>${s.cash<BALANCE.resetCost?'Insufficient cash':(occupied?'Queue reset':'Reset route')+' · '+money(BALANCE.resetCost)}</button>`}`;
}

export function climbers(s:Readonly<GameState>,layout:GymLayout) {
  return `<div class="subheading">${s.customers.length} inside · ${mood(s)} satisfaction</div>
  ${s.customers.map(c=>`<button data-act="person/${c.id}" class="list-item">
  <canvas width="96" height="96" data-profile="${c.id}"></canvas>
  <span><b>${escaped(c.name)}</b><small>${activity(c,layout)}</small></span>${icon('next',16)}</button>`).join('')||
    '<p>The gym is quiet. Doors open at 8 AM and last entry is at 9 PM.</p>'}`;
}

export function profile(s:Readonly<GameState>,id:number,layout:GymLayout) {
  const p=s.profiles[id],c=s.customers.find(customer=>customer.id===id);
  const r=s.routes.find(route=>route.id===p.project);
  return `<div class="bio"><canvas width="200" height="200" data-profile="${p.id}"></canvas>
    <strong>${escaped(p.name)}</strong><span>${escaped(p.kind)}</span></div>
  <p class="now">${c?activity(c,layout):'Left the gym'}</p>
  ${row('Satisfaction',p.satisfaction+'%')}
  <div class="meter"><i style="width:${p.satisfaction}%"></i></div>
  ${row('Bouldering skill','V'+Math.floor(p.skill))}
  ${row('Gym visits',String(p.visits))}${row('Lifetime sends',String(p.sends))}
  ${r?`<h3>Current project</h3><button class="list-item" data-act="route/${r.id}">${colorChip(r)}<span>${r.name}</span>${icon('next',16)}</button>`:''}
  ${c?.speech && c.speechUntil>s.tick?`<blockquote>“${escaped(c.speech)}”</blockquote>`:''}`;
}

export function logbook(s:Readonly<GameState>) {
  return s.events.map(e=>`<div class="event ${e.type}">${icon(e.type==='income'?'coin':e.type==='send'?'flag':e.type==='notice'?'activity':'ledger',20)}
    <span><small>Day ${clockAt(e.tick).day} · ${timeOf(e.tick)}</small>${escaped(e.text)}</span></div>`).join('')||'<p>New activity will appear here.</p>';
}

/** The whole floor plan from above: open rooms filled in, the rest as outlines. */
function floorPlan(s:Readonly<GameState>,layout:GymLayout,selected?:RoomId) {
  const w=layout.width/2,d=layout.depth/2;
  const corners=[{x:-w,z:-d},{x:w,z:d},...layout.rooms.flatMap(r=>r.outline)];
  const xs=corners.map(p=>p.x),zs=corners.map(p=>p.z);
  const left=Math.min(...xs)-1,back=Math.min(...zs)-1;
  const points=(outline:Vec2[])=>outline.map(p=>p.x+','+p.z).join(' ');
  return `<svg class="plan" viewBox="${left} ${back} ${Math.max(...xs)+1-left} ${Math.max(...zs)+1-back}" aria-hidden="true">
    <rect class="open" x="${-w}" y="${-d}" width="${2*w}" height="${2*d}"/>
    ${layout.rooms.map(r=>`<polygon class="${s.rooms.includes(r.id)?'open':''} ${r.id===selected?'selected':''}" points="${points(r.outline)}"/>`).join('')}</svg>`;
}

export function expansion(s:Readonly<GameState>,layout:GymLayout) {
  return `${floorPlan(s,layout)}
  <div class="subheading">${s.rooms.length} of ${ROOM_IDS.length} rooms open</div>
  ${ROOM_IDS.map(id=>{
    const {name,price,requires}=ROOM_RULES[id];
    const note=s.rooms.includes(id)?'Open':requires&&!s.rooms.includes(requires)?'Needs the '+ROOM_RULES[requires].name:money(price);
    return `<button class="list-item" data-act="room/${id}"><span><b>${name}</b><small>${note}</small></span>${icon(s.rooms.includes(id)?'check':'next',16)}</button>`;
  }).join('')}`;
}

export function roomDetails(s:Readonly<GameState>,layout:GymLayout,id:RoomId) {
  const {name,about,price,upkeep,capacity,appeal,favours,routes:added}=ROOM_RULES[id];
  const stations=layout.rooms.find(r=>r.id===id)?.zones.reduce((n,z)=>n+(z.kind==='training'?z.spots.length:0),0)??0;
  const open=s.rooms.includes(id), problem=buildProblem(s,id);
  return `${floorPlan(s,layout,id)}
  <h3>${name}</h3><p>${about}</p>
  ${added.length?row('New routes',String(added.length)):''}
  ${stations?row('Training stations',String(stations)):''}
  ${row('Room for','+'+capacity+' visitors')}
  ${row('Top day-pass price','+'+money(appeal))}
  ${favours?row('Attracts',favours):''}
  ${row('Daily cost',money(-upkeep),'burnt')}
  ${open?'<p>This room is open.</p>':`<button class="primary" data-act="confirm-room" ${problem?'disabled':''}>${problem??'Build for '+money(price)}</button>`}`;
}
