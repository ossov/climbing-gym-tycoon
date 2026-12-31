import type { DayBook, GameState, GymLayout, Route } from '../shared/contract';
import { COLOUR_NAMES, gradeLabel, HOLD_COLOURS } from '../shared/palette';
import { BALANCE } from '../sim/balance';
import { clockAt } from '../sim/clock';
import { icon, type Icon } from './icons';
import { activity } from './profile';
import { colorChip, escaped, timeOf } from './format';
export { profile } from './profile';
export { colorChip, escaped, timeOf } from './format';

export const money=(n:number) => (n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en-US');
export const signed=(n:number) => (n>0?'+':'')+money(n);
export const net=(day: DayBook) => day.income-day.resets-day.operations;
export const mood=(state:Readonly<GameState>) => {
  const sample=state.customers.map(c=>state.profiles[c.id]);
  return sample.length?Math.round(sample.reduce((n,p)=>n+p.satisfaction,0)/sample.length)+'%':'—';
};
export const control=(action:string,mark:Icon,label:string,cls='') =>
  `<button class="symbol ${cls}" data-act="${action}" title="${label}" aria-label="${label}">${icon(mark)}</button>`;
export const row=(name:string,value:string,cls='')=>
  `<div class="detail"><span>${name}</span><strong class="${cls}">${value}</strong></div>`;
export function pricing(price:number, state:Readonly<GameState>) {
  const demand=Math.max(0, Math.round((1-price/BALANCE.priceNobodyPays)*100));
  return `<div class="banner pass">
    <span>ALL-DAY ENTRY</span><strong>${money(price)}</strong>
    <small>One climber · Gear included</small>
    <div class="stripes"></div>
  </div>
  <div class="stepper">${control('cheaper','minus','Decrease price')}
    <b>${money(price)} <small>/ pass</small></b>${control('dearer','add','Increase price')}</div>
  <label for="price-slider" class="range-label"><span>$0</span><span>Day pass</span><span>$60</span></label>
  <input type="range" id="price-slider" min="0" max="60" value="${price}" aria-label="Day pass price"/>
  ${row('Expected demand',demand+'%',demand<20?'burnt':'positive')}
  <div class="meter"><i style="width:${demand}%"></i></div>
  <p>${!demand?'Nobody will come in at this price.':price===0?'Free entry brings in climbers but earns no pass revenue.':'New arrivals pay the updated rate. Visitors already in line keep their original price.'}</p>
  <button class="primary" data-act="apply-price" ${price===state.dayPassPrice?'disabled':''}>${price===state.dayPassPrice?'Current price':'Set price to '+money(price)}</button>`;
}

export function finances(state: Readonly<GameState>) {
  const today=state.today, profit=net(today), remaining=BALANCE.dailyCost-today.operations;
  return `<div class="banner money"><span>AVAILABLE CASH</span><strong>${money(state.cash)}</strong>
    <small>Day ${today.day} · ${today.admissions} admissions</small></div>
    ${row('Admission sales',signed(today.income),'positive')}
    ${row('Route setting',money(-today.resets))}
    ${row('Operations',money(-today.operations))}
    <div class="total">${row('Net today',signed(profit),profit<0?'burnt':'positive')}</div>
    ${remaining?`<p>Rent, utilities and staff cost ${money(remaining)} at closing. You need ${money(Math.max(0,remaining-profit))} more to break even today.</p>`:'<p>Operating costs have been paid for the day.</p>'}
    <button class="secondary" data-act="pricing">Edit day pass · ${money(state.dayPassPrice)}</button>
    <h3>Previous days</h3>
    ${state.history.length?state.history.map(b=>row('Day '+b.day+' · '+b.admissions+' visits',signed(net(b)),net(b)<0?'burnt':'positive')).join(''):'<p>Your first daily report arrives at midnight.</p>'}`;
}

export function routes(s:Readonly<GameState>,layout:GymLayout) {
  return layout.zones.filter(z=>z.kind==='wall').map(w=>`<h3>${w.name} <small>${w.discipline==='boulder'?'Boulder':w.discipline==='topRope'?'Top rope':w.discipline==='lead'?'Lead':'Autobelay'}</small></h3>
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
  return `<div class="subheading">${s.customers.length} inside · ${s.customers.filter(c=>s.profiles[c.id].visits>1).length} returning · ${mood(s)} happy</div>
  ${s.customers.map(c=>`<button data-act="person/${c.id}" class="list-item">
  <canvas width="96" height="96" data-profile="${c.id}"></canvas>
  <span><b>${escaped(c.name)}</b><small>${escaped(activity(s,c,layout))}</small></span>${icon('next',16)}</button>`).join('')||
    '<p>The gym is quiet. Doors open at 8 AM and last entry is at 9 PM.</p>'}`;
}

export function logbook(s:Readonly<GameState>) {
  return s.events.map(e=>`<div class="event ${e.type}">${icon(e.type==='income'?'coin':e.type==='send'?'flag':e.type==='notice'?'activity':'ledger',20)}
    <span><small>Day ${clockAt(e.tick).day} · ${timeOf(e.tick)}</small>${escaped(e.text)}</span></div>`).join('')||'<p>New activity will appear here.</p>';
}
