import type { Customer, Equipment, GameState } from '../../shared/contract';
import { BALANCE } from '../balance';
import { TICKS_PER_MINUTE } from '../clock';
import { remember } from './memories';
import { bound, lifeOf, visitOf } from './personality';

const rules=BALANCE.life;
export function needs(s:GameState,c:Customer){
  const v=visitOf(s,c);
  if(!c.zoneId)return;
  if(c.waiting&&c.activity==='resting')v.waited++;
  const drinking=c.activity==='resting'&&v.intent==='water';
  const thirst=drinking?-1/c.duration:rules.thirstPerMinute/TICKS_PER_MINUTE+
    (c.activity==='climbing'||c.activity==='training'?rules.thirstPerClimb/c.duration:0);
  v.thirst=bound(v.thirst+thirst);
  if(c.activity==='resting'&&!c.brushing&&!c.sideline&&!c.waiting){
    if(v.intent==='hangboard')c.fatigue=bound((c.fatigue??0)+.1/c.duration);
    if(v.intent==='water'||v.intent==='recover'||v.intent==='snack'){
      c.fatigue=bound((c.fatigue??0)-BALANCE.turns.recoveryPerTick*(rules.fitnessRecovery-1));
    }
  }
}

export function finishBreak(s:GameState,c:Customer){
  const p=s.profiles[c.id],life=lifeOf(p),v=visitOf(s,c);
  if(c.sideline||c.waiting)return;
  v.breaks++;
  if(v.intent==='stretch'||v.intent==='hangboard'){
    v.warmed=true;
    const skill=v.intent==='hangboard'?'fingers':'flexibility';
    life.skills[skill]=bound(life.skills[skill]+rules.training,0,8);
    if(skill==='fingers'){
      if(v.goal==='train')v.goalMet=true;
      remember(p,{kind:'trained',tick:s.tick});
    }
  }
  if(v.intent==='company'&&v.companion&&s.customers.some(o=>o.id===v.companion&&o.activity==='resting'&&o.zoneId===c.zoneId)){
    p.satisfaction=bound(p.satisfaction+rules.companyBonus,0,100);
  }
}

export function finishTraining(s:GameState,c:Customer,equipment?:Equipment){
  const p=s.profiles[c.id],v=visitOf(s,c),life=lifeOf(p);
  const skill=equipment==='hangboard'?'fingers':equipment==='pullUpBar'?'endurance':'power';
  p.skill=bound(p.skill+.06,0,8);
  life.skills[skill]=bound(life.skills[skill]+rules.training,0,8);
  v.warmed=true;
  v.breaks=0;
  if(v.goal==='train')v.goalMet=true;
  remember(p,{kind:'trained',tick:s.tick,equipment});
}
