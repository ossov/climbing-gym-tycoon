import type { GameState, Profile } from '../../shared/contract';
import { BALANCE } from '../balance';
import { clockAt } from '../clock';
import { pick, random } from '../random';

const rules=BALANCE.crews;

// One RSVP per person per week, independent of how many arrival slots
// become available. Established routines keep priority over invitations.
export function meetup(s:GameState,available:Profile[]){
  const {day,hour,minute}=clockAt(s.tick);
  const now=hour*60+minute,weekday=(day-1)%7;
  const held=new Set<number>(),due:Profile[]=[];
  for(const crew of s.social?.crews??[]){
    if(crew.weekday!==weekday||day===clockAt(crew.formed).day)continue;
    for(const id of crew.members){
      const p=s.profiles[id];
      if(p.routine||clockAt(p.lastVisit).day===day)continue;
      const seed={rng:Math.imul(day,2654435761)^p.look^crew.id};
      if(random(seed)>rules.planChance)continue;
      const offset=Math.round((random(seed)-.5)*rules.meetingWindow);
      const start=crew.minute+offset;
      if(now<start)held.add(id);
      else if(now<=start+rules.meetingWindow&&available.includes(p))due.push(p);
    }
  }
  return {held,guest:due.length&&random(s)<rules.inviteChance?pick(s,due):undefined};
}
