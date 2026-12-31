import type { Customer, GameState, Profile } from '../shared/contract';
import { BALANCE } from './balance';
import { clockAt } from './clock';
import { pick, random } from './random';

const rules=BALANCE.attendance;
const days=['mondays','tuesdays','wednesdays','thursdays','fridays','saturdays','sundays'];
const weekday=(day:number)=>(day-1)%7;

export function demandAt(day:number,hour:number){
  const curve=weekday(day)<5?rules.weekdays:rules.weekends;
  return curve[hour-BALANCE.opensAtHour]??0;
}

// Give some visitors a routine based on a real arrival. Never shift it
// because they happened to visit early once. Old saves learn on arrival.
export function noteArrival(s:GameState,p:Profile,c:Customer){
  const {day,hour,minute}=clockAt(s.tick);
  const now=hour*60+minute,week=weekday(day);
  const regular=p.kind==='Regular'||(p.kind==='Veteran'&&p.look%2===0)||
    (p.kind==='Gym bro'&&p.look%3===0);
  // A returning casual can settle into a weekend routine too, even
  // after the gym has filled its roster of familiar faces.
  const weekendRegular=week===5+Math.floor(p.look/2)%2&&p.kind==='Veteran'&&p.look%2===1;
  if(!p.routine&&(regular||weekendRegular)){
    const time=Math.min(BALANCE.lastEntryHour*60-15,Math.round(now/15)*15);
    // Weekend regulars keep a particular day. A weekday visitor can
    // have a preferred time on several days of the week.
    p.routine=week>=5||p.look%4===0?{minute:time,weekday:week,usualVisits:0}:
      {minute:time,usualVisits:0};
  }
  const r=p.routine;
  if(!r)return;
  if(r.weekday!==undefined&&r.weekday!==week)c.exception='dayOff';
  else if(now<r.minute-rules.windowMinutes)c.exception='early';
  else if(Math.abs(now-r.minute)<=rules.windowMinutes)r.usualVisits++;
}

export function scheduledGuest(s:GameState,free:Profile[]){
  const {day,hour,minute}=clockAt(s.tick);
  const week=weekday(day),now=hour*60+minute;
  const due:Profile[]=[],unusual:Profile[]=[];
  for(const p of free){
    const r=p.routine;
    if(!r||clockAt(p.lastVisit).day===day)continue;
    const today=r.weekday===undefined||r.weekday===week;
    if(today&&Math.abs(now-r.minute)<=rules.windowMinutes)due.push(p);
    else if(week<5&&hour>=13&&hour<17&&r.usualVisits>=2&&
      (!today||r.minute>=17*60&&now<r.minute-60))unusual.push(p);
  }
  if(due.length&&random(s)<rules.usualChance)return pick(s,due);
  if(unusual.length&&random(s)<rules.exceptionChance)return pick(s,unusual);
}

// The second speaker owns both the routine and the reason for being here.
// Use one reply so it fits a short break and nobody answers for them.
export function routineLines(s:GameState,guest:Customer,known:boolean){
  const r=s.profiles[guest.id].routine;
  if(!guest.exception||guest.discussedRoutine||!r||r.usualVisits<2)return;
  const hour=Math.floor(r.minute/60);
  const when=r.weekday!==undefined?days[r.weekday]:hour>=17?'after work':
    hour<12?'in the mornings':'around '+(hour%12||12);
  const early=guest.exception==='early';
  const reason=early?'got off work early':'got today off';
  const lines=known?
    [[early?'you’re here early':'you’re here today?', 'yeah, '+reason],
     ['how come you’re here now?',early?'finished early':'day off']]:
    [['you climb here often?', 'yeah, usually '+when+'. '+reason],
     ['you new here?', 'nah, i’m usually here '+when],
     ['what time do you usually come?',when+'. '+reason]];
  return lines.find(pair=>!s.social?.recent?.includes(pair[0]));
}
