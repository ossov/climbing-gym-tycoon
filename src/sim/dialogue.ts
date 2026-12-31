import type { Customer, Exchange, GameState } from '../shared/contract';
import { BALANCE } from './balance';
import { bond, distance, meet, social } from './relationships';
import { pick, random } from './random';
import { routineLines } from './attendance';

import { groupTalk, smallTalk, topics } from './gymLife/topics';

const {social:timing}=BALANCE;

function freeToTalk(c:Customer){
  const intent=c.visit?.intent;
  return !intent||['recover','company','chalk'].includes(intent);
}

// A short shared history catches repeats across different conversations.
// Remember the speaker too, so a returning regular can change their opener.
function remember(s:GameState,id:number,line:string){
  const recent=social(s).recent??=[];
  recent.push(line);
  if(recent.length>timing.recentLines)recent.shift();
  s.profiles[id].lastSaid=line;
}

function fresh(s:GameState,people:Customer[],options:string[][],last?:string){
  const available=options.filter(lines=>lines[0]!==last&&lines.every((text,i)=>
    !s.social?.recent?.includes(text)&&s.profiles[people[i%people.length].id].lastSaid!==text));
  if(available.length)return pick(s,available);
}

function begin(s:GameState,people:Customer[],lines:string[],kind:Exchange['kind'],span:number=timing.chatTicks){
  const life=social(s);
  lines.forEach((line,i)=>remember(s,people[i%people.length].id,line));
  life.chat={ids:people.map(g=>g.id),start:s.tick,span,lines,kind};
  life.nextTalk=s.tick+span*lines.length+timing.quietTicks;
  // Clear a previous one-liner before starting the back and forth.
  for(const g of s.customers)if(g.speechUntil>s.tick)g.speechUntil=s.tick;
}

function history(s:GameState,a:Customer,b:Customer){
  const record=bond(s,a.id,b.id);
  const memory=record?.memory;
  if(!memory)return;
  const route=s.routes.find(r=>r.id===memory.route);
  const p=s.profiles[memory.climber];
  if(!route||route.pending||route.revision!==memory.revision||p.visits===memory.visit)return;
  const order=memory.climber===a.id?[b,a]:[a,b];
  const name=route.name.toLowerCase();
  if(!memory.sent&&p.project===route.id)return {order,lines:['back for '+name+'?', 'yeah i’m getting it today']};
  if(memory.sent)return {order,lines:['you sent '+name+' right?', 'yeah', 'can you show me?']};
}

function startBreak(s:GameState){
  const rested=s.customers.filter(g=>freeToTalk(g)&&g.activity==='resting'&&!g.sideline&&!g.waiting&&!g.brushing&&!g.routeId&&g.ticksLeft>=timing.shortChatTicks&&
    (g.zoneId==='gallery'||g.zoneId==='lounge'||g.zoneId==='chalk'||g.zoneId==='rail'&&g.position.z>0));
  let people:Customer[]=[];
  let best=0;
  for(const a of rested){
    const close=rested.filter(b=>a!==b&&b.zoneId===a.zoneId&&distance(a.position,b.position)<timing.nearbyMetres&&
      s.tick-(bond(s,a.id,b.id)?.lastMet??-Infinity)>timing.samePairPause);
    if(!close.length)continue;
    const familiarity=(b:Customer)=>bond(s,a.id,b.id)?.meetings??0;
    close.sort((b,c)=>familiarity(c)-familiarity(b));
    const t=s.profiles[a.id].life?.traits;
    const score=Math.min(2,close.length)+Math.min(familiarity(close[0]),3)*.4+
      (t?.sociability??.5)+(a.visit?.companion===close[0].id?1:0)+
      (a.exception&&!a.discussedRoutine?2.5:0);
    if(score>best){best=score;people=[a,...close.slice(0,2)]}
  }
  if(people.length<2)return;
  const visitor=people.find(g=>g.exception&&!g.discussedRoutine);
  if(visitor){
    const other=people.find(g=>g!==visitor)!;
    const lines=routineLines(s,visitor,!!bond(s,other.id,visitor.id));
    if(lines&&fresh(s,[other,visitor],[lines],bond(s,other.id,visitor.id)?.lastLine)){
      visitor.discussedRoutine=true;
      meet(s,other.id,visitor.id).lastLine=lines[0];
      begin(s,[other,visitor],lines,'break');
      return;
    }
  }
  const long=people.every(p=>p.ticksLeft>=timing.longChatTicks);
  const triple=people.length===3;
  if(!triple&&random(s)<.5)people.reverse();
  const [a,b]=people;
  const link=bond(s,a.id,b.id);
  const previous=history(s,a,b);
  let lines:string[]|undefined;
  if(triple)lines=fresh(s,people,groupTalk(s,people),link?.lastLine);
  else{
    if(previous&&(long||previous.lines.length===2)){
      lines=fresh(s,previous.order,[previous.lines],link?.lastLine);
      if(lines)people=previous.order;
    }
    for(const order of [[a,b],[b,a]]){
      if(lines)break;
      const options=topics(s,order[0],order[1]).filter(exchange=>long||exchange.length===2);
      lines=fresh(s,order,options,link?.lastLine);
      if(lines)people=order;
    }
    if(!lines)lines=fresh(s,people,smallTalk(s,a,b).filter(e=>long||e.length===2),link?.lastLine);
  }
  if(!lines){
    social(s).nextTalk=s.tick+timing.quietTicks;
    return;
  }
  for(let i=0;i<people.length;i++)for(const other of people.slice(i+1)){
    meet(s,people[i].id,other.id).lastLine=lines[0];
  }
  const span=triple&&!long?timing.shortChatTicks/3:timing.chatTicks;
  begin(s,people,lines,'break',span);
}

export function afterClimb(s:GameState,climber:Customer,friend:Customer){
  const record=bond(s,friend.id,climber.id);
  const memory=record?.memory;
  if(!memory||memory.climber!==climber.id||social(s).chat)return 0;
  const repeated=memory.repeated;
  const bro=[friend,climber].some(g=>s.profiles[g.id].kind==='Gym bro');

  let lines:string[];
  if(memory.sent){
    lines=repeated?['you got it this time!','finally']:
      [bro?(record.lastLine==='nice bro'?'there you go':'nice bro'):
        pick(s,['nice one','sick','nice!','there you go'].filter(line=>line!==record.lastLine))];
  }else{
    lines=repeated?['back at it?', 'yeah still working on it']:
      pick(s,[['want beta?', 'nah i’m good'],['that one’s hard', 'yeah i know'],['you alright?', 'yeah i’m good']]);
  }
  if(memory.filmed&&!repeated){
    lines=memory.sent?[bro?'nice bro':'got that on video','send me that?']:
      ['i got the fall','send it anyway'];
    if(lines[0]===record.lastLine)lines=memory.sent?['got the whole thing','oh sick']:['want that one?','nah delete it'];
  }
  if(lines.some(line=>social(s).recent?.includes(line))||lines[0]===record.lastLine){
    const other=fresh(s,[friend,climber],memory.filmed?
      memory.sent?[['got it!','send it to me?'],['want the video?', 'yeah please']]:
        [['got that one too','delete that'],['you want to see it?', 'yeah where’d i slip?']]:
      memory.sent?[['nice!'],['that was clean'],['there you go'],['sick'],['nice one']]:
        [['you okay?', 'yeah all good'],['need a minute?', 'yeah'],['what happened?', 'just slipped']]);
    if(!other)return 0;
    lines=other;
  }
  record.lastLine=lines[0];
  begin(s,[friend,climber],lines,memory.sent?'send':'miss',lines.length===1?22:timing.chatTicks);
  return lines.length===1?22:timing.shortChatTicks;
}

export function oneLiner(s:GameState,c:Customer,event:'arrive'|'start'|'send'|'fall'){
  const life=social(s);
  if(life.chat||life.nextTalk>s.tick||random(s)>=timing.soloChance)return;
  const p=s.profiles[c.id],route=s.routes.find(r=>r.id===c.routeId);
  let options:string[]=[];
  if(event==='arrive'&&p.visits>1)options=['hey how’s it going','hey','what’s up'];
  if(event==='start'&&route){
    if(p.kind==='Beginner')options=['how do you start this one','both hands here?', 'where’s the first foot?'];
    else if(p.kind==='Gym bro'&&route.grade===3&&['slab','vert','cave'].includes(route.zoneId))
      options=['bro no way thats a v3','this is a v3?'];
    else options=['left foot first?','hang on','okay one sec','like this?'];
  }
  if(event==='fall'){
    options=p.kind==='Beginner'?['i cant reach it','that’s high','ah, my foot']:['ah','nah i need a sec','ohhh'];
    if(c.climbsLeft>0)options.push('one more');
    if((c.highPoint??0)>.76)options.push('almost','ah i had that');
  }
  if(event==='send'){
    options=['oh that worked','yes!','let’s go','that felt good'];
    if(route&&(p.life?.history[route.id]?.tries??0)>1)options.push('finally');
  }
  const line=fresh(s,[c],options.map(text=>[text]))?.[0];
  if(!line)return;
  remember(s,c.id,line);
  c.speech=line;c.speechUntil=s.tick+timing.soloTicks;
  life.nextTalk=c.speechUntil+timing.quietTicks;
}

export function updateTalk(s:GameState,closed:boolean){
  const life=social(s);
  if(closed){
    if(life.chat)for(const c of s.customers)c.speechUntil=Math.min(c.speechUntil,s.tick);
    delete life.chat;return;
  }
  const active=life.chat;
  if(active){
    const end=active.start+active.lines.length*active.span;
    const group=active.ids.map(id=>s.customers.find(g=>g.id===id));
    const valid=group.every(g=>g&&g.activity==='resting'&&!g.routeId&&!g.waiting&&!g.brushing&&
      g.ticksLeft>=end-s.tick&&g.zoneId===group[0]?.zoneId&&distance(g.position,group[0]!.position)<=timing.nearbyMetres&&
      (active.kind==='break'?freeToTalk(g)&&!g.sideline:!!g.sideline));
    if(!valid||s.tick>=end){
      for(const c of s.customers)if(active.ids.includes(c.id))c.speechUntil=Math.min(c.speechUntil,s.tick);
      delete life.chat;
    }
  }
  if(!life.chat&&s.tick>=life.nextTalk&&s.tick%5===0&&!s.customers.some(c=>c.sideline?.role==='meet'))startBreak(s);
  const chat=life.chat;
  if(!chat)return;
  const elapsed=s.tick-chat.start;
  if(elapsed%chat.span!==1)return;
  const turn=Math.floor(elapsed/chat.span);
  const speaker=s.customers.find(c=>c.id===chat.ids[turn%chat.ids.length]);
  if(speaker){
    speaker.speech=chat.lines[turn];
    speaker.speechUntil=chat.start+(turn+1)*chat.span;
  }
}
