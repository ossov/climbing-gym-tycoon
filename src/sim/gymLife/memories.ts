import type { Memory, Profile, Route } from '../../shared/contract';
import { BALANCE } from '../balance';
import { lifeOf } from './personality';

export function remember(p:Profile,event:Memory){
  const log=lifeOf(p).memories;
  // A better high point replaces the previous one on this setting.
  if(event.kind==='progress'||event.kind==='trained'){
    const old=log.findIndex(e=>e.kind===event.kind&&e.route===event.route&&e.revision===event.revision);
    if(old>=0)log.splice(old,1);
  }
  log.unshift(event);
  log.length=Math.min(log.length,BALANCE.life.memories);
}

export function setting(r:Route){
  return {route:r.id,grade:r.grade,revision:r.revision-Number(!!r.pending)};
}

export function forgetSetting(p:Profile,r:Route,tick:number){
  if(p.project===r.id){
    const tries=p.life?.history[r.id]?.tries;
    remember(p,{kind:'reset',tick,...setting(r),...(tries?{tries}:{})});
    p.project=null;
  }
  if(p.life)delete p.life.history[r.id];
}
