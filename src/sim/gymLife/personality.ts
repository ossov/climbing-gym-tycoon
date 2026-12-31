import type { ClimberLife, Customer, GameState, Profile, Strength, Visit } from '../../shared/contract';
import { BALANCE } from '../balance';
import { TICKS_PER_MINUTE } from '../clock';
import { random } from '../random';

const rules=BALANCE.life;
export const bound=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n));

// Use a private stream for each identity. Opening a legacy save or inspecting
// an unfamiliar visitor must never advance the gym's random stream.
export function personality(p:Profile):ClimberLife {
  const seed={rng:(Math.imul(p.id,2654435761)^p.look)|0};
  const value=(bias=0)=>bound(.06+.88*random(seed)+bias,.03,.97);
  const bro=p.kind==='Gym bro',kid=p.kind==='Comp kid',newbie=p.kind==='Beginner';
  const veteran=p.kind==='Veteran',regular=p.kind==='Regular';
  const traits={
    sociability:value(regular?.09:0), competition:value(kid?.19:bro?.11:0),
    persistence:value(kid||regular?.1:0), confidence:value(newbie?-.24:veteran?.12:0),
    patience:value(veteran?.13:0), generosity:value(regular||veteran?.11:0),
    curiosity:value(), risk:value(bro?.12:newbie?-.1:0),
  };
  const skill=(bias=0)=>bound(p.skill+(random(seed)-.5)*2.6+bias,0,8);
  const skills={
    fingers:skill(kid?.55:0),footwork:skill(veteran?.7:bro?-.55:0),
    power:skill(bro?.85:kid?.35:0),endurance:skill(regular?.4:0),
    flexibility:skill(kid?.45:0),reading:skill(veteran?.7:newbie?-.4:0),
  };
  return {traits,skills,history:{},memories:[]};
}

export const lifeOf=(p:Profile)=>p.life??=personality(p);

export function strongest(life:ClimberLife){
  const skills=Object.keys(life.skills) as Strength[];
  return skills.reduce((best,next)=>life.skills[next]>life.skills[best]?next:best);
}

export function newVisit(s:GameState,c:Customer):Visit {
  const p=s.profiles[c.id],{traits:t}=lifeOf(p);
  const friend=s.customers.some(g=>g!==c&&g.zoneId&&
    (s.social?.bonds[Math.min(c.id,g.id)+'/'+Math.max(c.id,g.id)]?.meetings??0)>=BALANCE.social.friendMeetings);
  const goal=p.project&&t.persistence>.27?'project':friend&&t.sociability>.48?'social':
    t.curiosity>.69?'explore':t.competition>.66?'train':'climb';
  const [short,long]=rules.sessionMinutes;
  const minutes=short+(long-short)*(.55*t.persistence+.45*t.sociability);
  const midSession=c.activity!=='checkingIn'&&c.zoneId!=='desk';
  return {goal,leaveAt:Math.max(p.lastVisit,s.tick)+Math.round(minutes*TICKS_PER_MINUTE),
    thirst:0,attempts:0,breaks:0,warmed:midSession,waited:0};
}

// Materialize optional state only in the simulation, including v1 guests
// who are partway through a climb when a save is resumed.
export function visitOf(s:GameState,c:Customer){
  return c.visit??=newVisit(s,c);
}
