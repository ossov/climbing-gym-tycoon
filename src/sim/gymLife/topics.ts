import type { Customer, GameState, Route } from '../../shared/contract';
import { BALANCE } from '../balance';
import { bond, revision } from '../relationships';
import { crewFor } from './crews';
import { clockAt } from '../clock';
import { experience } from './projects';

// Speaker order matters. Only the person who did something can claim it.
// An empty set is fine. Sitting next to someone is not a reason to talk.
export function topics(s:GameState,a:Customer,b:Customer){
  const speaker=s.profiles[a.id],listener=s.profiles[b.id];
  const link=bond(s,a.id,b.id),familiar=!!link;
  const friends=!!link&&link.meetings>=BALANCE.social.friendMeetings;
  const lines:string[][]=[];
  const current=(id?:string|null)=>s.routes.find(r=>r.id===id&&!r.pending);
  const crew=crewFor(s,a.id);
  if(crew?.members.includes(b.id)){
    const lastSend=crew.lastSend;
    const sent=current(lastSend?.route);
    if(lastSend?.climber===b.id&&lastSend.tick>=listener.lastVisit&&sent?.revision===lastSend.revision)
      lines.push(['you got '+sent.name.toLowerCase()+'?', 'yeah, finally'],['can you show me '+sent.name.toLowerCase()+'?', 'yeah, after this']);
    const r=current(crew.project?.route);
    if(r&&crew.project?.revision===r.revision&&crew.project.participants.includes(b.id)&&!experience(listener,r)?.sends){
      const name=r.name.toLowerCase();
      if((b.fatigue??0)>.6)lines.push(['another go on '+name+'?', 'give me a minute']);
      if(experience(speaker,r)?.sends)lines.push(['want beta on '+name+'?', 'one more go first']);
      else if(crew.project.participants.includes(a.id))
        lines.push(['back on '+name+'?', 'yeah, you first'],['we still stuck on '+name+'?', 'yep']);
    }
    if(crew.sessions>1&&(clockAt(s.tick).day-1)%7===crew.weekday)
      lines.push(['same time next week?', 'yeah, should be here']);
    const other=crew.members.find(id=>a.id!==id&&b.id!==id&&s.customers.some(g=>g.id===id&&g.activity==='climbing'&&g.ticksLeft>BALANCE.social.shortChatTicks));
    if(other){
      const name=s.profiles[other].name.split(' ')[0].toLowerCase();
      lines.push(['where’s '+name+'?', 'on the wall']);
    }
  }
  const goal=current(speaker.project);
  const last=current(a.visit?.lastRoute);
  const recent=last&&last.revision===a.visit?.lastRevision?last:undefined;
  const bro=speaker.kind==='Gym bro';
  const askAbout=(r:Route)=>{
    const name=r.name.toLowerCase();
    const mine=experience(speaker,r),theirs=experience(listener,r);
    if(theirs?.sends){
      if(goal===r){
        lines.push(['how’d you do '+name+'?', 'want me to show you?'],
          ['can i see how you start '+name+'?', 'yeah give me a sec']);
        if(bro)lines.push(['bro that move is crazy.', 'on '+name+'?', 'yeah']);
      }else if(mine?.sends)lines.push(['you like '+name+'?', 'yeah i’d do it again']);
    }else if(goal===r&&listener.project===r.id){
      lines.push(['still on '+name+' too?', 'yeah, where’d you get to?']);
      if((theirs?.best??0)>.76)lines.push(['how close are you on '+name+'?', 'pretty close now']);
    }else if(goal===r&&mine){
      if(!theirs)lines.push(['you tried '+name+' yet?', 'not yet', 'come try it']);
      if(mine.tries>=3)lines.push(['i’m still stuck on '+name, 'how many goes?', String(mine.tries)]);
    }
    if(bro&&goal===r&&r.grade===3&&['slab','vert','cave'].includes(r.zoneId))
      lines.push(['bro no way thats a v3','which one?',name]);
  };
  if(goal)askAbout(goal);
  if(recent&&recent!==goal)askAbout(recent);
  const seen=link?.memory;
  if(seen?.filmed&&seen.climber===a.id&&seen.visit===speaker.visits){
    const r=current(seen.route);
    if(r&&revision(r)===seen.revision)
      lines.push(['can i see that video?', 'yeah hang on'],['did you get the start?', 'yeah, want the clip?']);
  }
  for(const event of speaker.life?.memories??[]){
    if(event.kind==='reset'&&event.tick<speaker.lastVisit&&event.tick>=speaker.lastVisit-BALANCE.life.resetRecallTicks){
      const route=current(event.route);
      if(route&&route.revision>event.revision!)
        lines.push(['they reset '+route.name.toLowerCase(), 'was that your project?', 'yeah']);
    }
    if(event.tick<speaker.lastVisit||!recent||event.route!==recent.id||event.revision!==recent.revision)continue;
    const name=recent.name.toLowerCase();
    if(event.kind==='sent'&&event.tries!>1&&experience(speaker,recent)?.tries===event.tries)
      lines.push(['i finally got '+name, 'nice!', 'took me '+event.tries+' goes']);
    if(event.kind==='progress'&&recent===goal)lines.push(['got further on '+name,'oh nice, how far?','past where i kept falling']);
  }
  if((a.fatigue??0)>.66)lines.push(['i’m pumped','take a minute'],['my forearms are done', 'yeah sit for a bit']);
  if(familiar&&a.visit?.attempts&&b.visit?.attempts){
    if(a.climbsLeft===1)lines.push(['one more and i’m out','which one?']);
    if(b.climbsLeft===1)lines.push(['you heading out?', 'one more then yeah']);
    if(a.visit.waited>BALANCE.life.maxWait)lines.push(['been waiting ages', 'yeah it’s busy']);
    if(b.visit.thirst>.6)lines.push(['want some water?', 'yeah actually']);
  }
  if(friends&&a.visit?.goal==='social')lines.push(['food after?', 'yeah i’m down']);
  if(b.visit?.reentry&&familiar)lines.push(['back again?', 'yeah, one more session']);
  return lines;
}

export function smallTalk(s:GameState,a:Customer,b:Customer){
  const p=s.profiles[a.id],q=s.profiles[b.id];
  const known=bond(s,a.id,b.id);
  const lines:string[][]=[
    ['you know what time they close?','ten'],['are those comfy?','they are now'],
    ['sorry am i in the way?', 'nah you’re good'],['you got any tape?', 'yeah, how much?'],
  ];
  if(!known){
    if(q.visits===1)lines.push(['you been here before?', 'first time'],['how’s the gym?', 'just checking it out']);
    if(q.visits>3)lines.push(['you come here a lot?', 'yeah, pretty often']);
    if(p.visits===1&&q.visits>1)lines.push(['where do i get shoes?', 'by the front desk']);
  }else{
    lines.push(['you want a minute?', 'yeah thanks'],['what’s next?', 'still deciding']);
    if(p.kind==='Gym bro'&&s.tick-q.lastVisit<BALANCE.life.justArrived)
      lines.push(['did you walk here?', 'yeah why', 'bro its cold outside']);
    if(known.visitsTogether>1)lines.push(['same time next week?', 'works for me'],['hey, how’ve you been?', 'good, you?']);
  }
  if(s.customers.length>23)lines.push(['is it always this busy?', 'depends when you come'],['it’s packed today', 'yeah no kidding']);
  if(a.zoneId==='lounge')lines.push(['is this yours?', 'oh yeah cheers'],['is that your bottle?', 'nah, mine’s in my bag']);
  return lines;
}

export function groupTalk(s:GameState,people:Customer[]){
  const [a,b,c]=people;
  const lines=[['anyone got tape?', 'i’m out', 'i’ve got some'],
    ['is this someone’s bottle?', 'not mine', 'oh that’s mine'],
    ['food after?', 'what are we getting?', 'tacos?']];
  if(bond(s,a.id,b.id)&&bond(s,a.id,c.id))
    lines.push(['back tomorrow?', 'what time?', 'after five?'],['coffee?', 'yeah', 'i’ll come too']);
  if((c.fatigue??0)>.5)lines.push(['who’s up?', 'you go', 'i need a minute']);
  const r=s.routes.find(r=>!r.pending&&s.profiles[a.id].project===r.id);
  if(r&&experience(s.profiles[c.id],r)?.sends&&!experience(s.profiles[b.id],r))
    lines.push(['anyone done '+r.name.toLowerCase()+'?', 'not yet', 'yeah, want beta?']);
  return lines;
}
