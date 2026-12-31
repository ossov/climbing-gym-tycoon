import type { Customer, Exchange, GameState } from '../../shared/contract';
import { guestDesign } from '../characters/cast';

export interface Conversation extends Exchange {
  people:Customer[];
  turn:number;
  reachHeight:number;
}

// The simulation owns who met, what was said, and when. Cameras only
// animate the same exchange, even if one player has captions disabled.
export function conversation(state:Readonly<GameState>):Conversation|undefined{
  const chat=state.social?.chat;
  if(!chat)return;
  const turn=Math.floor((state.tick-chat.start)/chat.span);
  if(turn<0||turn>=chat.lines.length)return;
  const end=chat.start+chat.span*chat.lines.length;
  const people:Customer[]=[];
  for(const id of chat.ids){
    const c=state.customers.find(g=>g.id===id);
    if(!c||c.activity!=='resting'||c.routeId||c.brushing||c.waiting||c.ticksLeft+state.tick<end)return;
    people.push(c);
  }
  const reachHeight=chat.kind==='send'?people.reduce((h,c)=>h+guestDesign(state.profiles[c.id]).height,0)*.64:0;
  return {...chat,people,turn,reachHeight};
}

export function caption(state:Readonly<GameState>,chat?:Conversation){
  if(!chat&&state.social?.chat)return;
  const c=chat?chat.people[chat.turn%chat.people.length]:state.customers.find(g=>g.speechUntil>state.tick);
  if(!c?.speech||c.speechUntil<=state.tick)return;
  if(chat?chat.lines[chat.turn]!==c.speech:c.activity==='resting')return;
  return {id:c.id,text:c.speech};
}
