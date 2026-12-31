import { Quaternion, Vector3 } from 'three';
import type { Customer } from '../../shared/contract';
import type { Design } from '../characters/cast';
import { tau, v } from '../characters/form';
import { frame, sides, type Clip } from '../characters/motion';
import { clamp, smooth } from '../art';
import { spectatorBench } from '../layout';
import { trainingPose, type Pose } from './pose';
import { routeMotion, type Motion } from './technique';
import type { Bank, Lane } from './wall';
import type { Conversation } from './social';
import { breakPlan, breakPose, checkIn, type Carry } from './breaks';

export interface VisitorPose extends Motion { clip:Clip; phase:number; carry?:Carry; load?:Pose['load'] }

export function visitorPose(g:Customer,d:Design,time:number,position:Vector3,bank?:Bank,chat?:Conversation,walkMetres?:number,offset=0):VisitorPose{
  const base=position.clone();
  const progress=clamp(1-(g.ticksLeft-time%1)/Math.max(1,g.duration));
  let yaw=Math.atan2(g.direction.x,g.direction.z);
  const lane=bank?.lanes.get(g.routeId??'');
  if(bank&&lane&&(g.activity==='climbing'||g.activity==='landing'||g.activity==='celebrating')){
    const m=routeMotion(g,d,bank,lane,base,progress);
    const clip=g.activity==='climbing'?'Climb':g.activity==='celebrating'?'Send':'Fall';
    return {...m,clip,phase:progress};
  }
  if(g.activity==='training'){
    const station=trainingPose(g,d.height,d.seed%73,time,progress,position);
    if(station){
      const f=frame(d,'Idle',progress);
      f.hip.copy(station.hip);
      f.lean=Math.atan2(station.chest.z-station.hip.z,station.chest.y-station.hip.y);
      f.twist=station.shift*.23;f.nod=station.tilt;f.turn=0;
      for(const i of [0,1]){
        f.hands[i].copy(station.hands[i]);
        f.feet[i].copy(station.feet[i]);
        f.grip[i]=1;f.palm[i]=station.load?-.4:-Math.PI;
      }
      return {base:station.base,yaw,f,clip:'Idle',phase:progress,load:station.load,
        impact:0,rope:false,chalkHand:-1,technique:'training'};
    }
  }
  const chair=g.zoneId==='rail'&&g.destination.z>0;
  const bench=chair||g.zoneId==='gallery';
  const started=Math.floor(time)-g.duration+g.ticksLeft;
  const plan=g.activity==='resting'?breakPlan(g,d,started):undefined;
  const sit=g.activity==='resting'&&(bench||plan?.couch||plan?.floor);
  const warm=g.zoneId==='warmup';
  const stride=(d.seed%113)/113;
  let clip:Clip='Idle';
  if(g.activity==='walking')clip='Walk';
  else if(sit)clip='Rest';
  else if(g.activity==='resting'&&!g.sideline&&!g.waiting&&!g.brushing&&
    (g.visit?.intent?g.visit.intent==='chalk':g.zoneId==='chalk'||(!warm&&g.id%5===2)))clip='Chalk up';
  // Walk cycle distance follows the simulation's travel, with a shorter
  // stride for smaller visitors. Different seeds keep resting guests in phase
  // with their own activity instead of synchronizing the entire room.
  const phase=clip==='Walk'?(time/(40*d.height)+stride)%1:
    clip==='Idle'?(time/60+stride)%1:progress;
  const f=frame(d,clip,phase,walkMetres);
  if(sit&&bench){
    yaw=chair?-Math.PI/2:Math.PI;
    if(chair)base.x=spectatorBench.railX-.115;else base.z=spectatorBench.galleryZ-.115;
    // Bench tops are 58 cm above the floor regardless of the sitter's height.
    const lift=.582-.466*d.height;
    base.y+=lift;
    const footDrop=Math.min(.1,lift/d.height);
    for(const foot of f.feet)foot.y-=footDrop;
  }else if(g.activity==='checkingIn'){
    yaw=Math.PI;f.turn=0;
  }else if(g.activity==='resting'){
    yaw=g.zoneId==='lounge'?(g.position.x<-1?1.2:-1.2):Math.PI+.275*Math.sin(phase*tau);
    if(g.waiting){
      yaw=Math.atan2(g.direction.x,g.direction.z);
      f.nod=-.18;f.turn=0;
    }else if(g.sideline){
      yaw=Math.PI;
      f.nod=g.sideline.role==='watch'?-.5:-.02;
      f.turn=0;
    }else if(warm)yaw=Math.PI;
  }
  const pose={base,yaw,f,clip,phase,impact:0,rope:false,chalkHand:-1,technique:String(clip)};
  const chatting=chat?.people.includes(g)??false;
  if(g.activity==='checkingIn')checkIn(pose,d,progress);
  if(g.activity==='resting'&&!g.sideline&&!g.waiting){
    if(g.brushing&&lane)brush(pose,d,lane,progress);
    else breakPose(pose,g,d,progress,started,offset,chatting);
  }
  if(!chatting)catchBreath(pose,g,time);
  if(chat&&chatting)converse(pose,g,d,time,chat);
  return pose;
}

function catchBreath(p:VisitorPose,g:Customer,time:number){
  const tired=g.fatigue??0;
  if(!tired||p.carry||g.brushing||p.technique==='hangboard'||p.technique==='yoga')return;
  const f=p.f,walk=p.clip==='Walk';
  if(!walk&&p.clip!=='Rest'&&p.clip!=='Idle')return;
  const inhale=.5+.5*Math.sin(time*.31+g.id);
  f.lean+=tired*((p.technique==='floor'?.037:walk?.093:.152)-.036*inhale);
  f.nod+=tired*(.143-.049*inhale);
  f.smile*=1-.46*tired;
  if(walk){
    for(const hand of f.hands)hand.z+=(.13-hand.z)*.32*tired;
  }else if(p.clip==='Idle'){
    // A loose shake-out between goes, with the arm hanging by the hip.
    const t=(time+g.id*3)%43;
    const shake=tired*smooth(t/5)*(1-smooth((t-12)/5));
    const i=g.id%2;
    f.hands[i].add(v(.074*sides[i],.08+.038*Math.sin(t*1.59),.11).multiplyScalar(shake));
    f.palm[i]+=.54*Math.cos(t*1.59)*shake;
  }
}

function brush(p:VisitorPose,d:Design,lane:Lane,t:number){
  const f=p.f;
  // Choose a reachable hold on this setting. The wall's actual slope
  // and the visitor's height both change how close to stand.
  const level=p.base.y+1.48*d.height;
  const hold=lane.holds.reduce((a,b)=>Math.abs(a.y-level)<Math.abs(b.y-level)?a:b);
  const step=smooth(t/.24)*smooth((1-t)/.25);
  const reach=smooth((t-.11)/.2)*smooth((.91-t)/.19);
  const scrub=.084*Math.sin(t*tau*5)*reach;
  p.yaw=Math.PI;
  p.base.lerp(v(hold.x-.174*d.height,p.base.y,hold.z+.17+.517*d.height),step);
  f.lean=.103*reach;f.nod=-.09*reach;f.turn=-.19*reach;f.roll=-scrub*.33;
  f.feet[0].z+=.139*step;f.feet[1].z-=.089*step;
  const rotation=new Quaternion().setFromAxisAngle(v(0,0,1),.15+.19*scrub);
  const head=v(-.174+scrub,(hold.y-p.base.y)/d.height,.517);
  const origin=head.sub(v(0,.205,.052).applyQuaternion(rotation));
  const grip=v(0,-.041,-.055);
  f.hands[0].lerp(origin.clone().add(grip),reach);
  f.palm[0]=-2.13*reach;f.grip[0]=reach;
  f.dust=.67*smooth((reach-.88)/.12);
  p.carry={item:'brush',centre:f.hands[0].clone().sub(grip),rotation,
    size:smooth(t/.14)*smooth((1-t)/.14),angle:0};
  p.technique='brush';
}

function converse(p:VisitorPose,g:Customer,d:Design,time:number,chat:Conversation){
  const {people,turn,start,span}=chat;
  const {f,yaw}=p;
  const seat=p.clip==='Rest',speaker=people[turn%people.length],talker=g===speaker;
  const age=time-start;
  const beat=(age-turn*span)/span;
  const blend=smooth(age/3.2)*smooth((chat.lines.length*span-age)/3.2);
  const gesture=smooth(beat*3.6)*smooth((1-beat)*3.8)*blend;
  // In a two-person exchange the first speaker can come back in on turn 3.
  const focusAt=(t:number)=>{
    const current=people[t%people.length];
    return g!==current?current:current===people[0]?people[1]:people[0];
  };
  const angle=(person:Customer)=>Math.atan2(person.position.x-g.position.x,person.position.z-g.position.z);
  const delta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  // Seated visitors stay on their bench. Standing visitors face the middle
  // of the group and follow the speaker with their shoulders and eyes.
  const others=people.filter(c=>c.id!==g.id);
  const direction=angle(others[0]);
  const middle=others.length===1?direction:direction+.5*delta(angle(others[1]),direction);
  const facing=seat?yaw:middle;
  p.yaw=yaw+blend*delta(facing,yaw);
  const look=clamp(delta(angle(focusAt(turn)),facing),-1.51,1.51);
  const prev=turn===0?look:clamp(delta(angle(focusAt(turn-1)),facing),-1.51,1.51);
  const follow=prev+(look-prev)*smooth(beat*3.8);
  f.turn+=(follow*.71-f.turn)*blend;
  f.twist+=(follow*.41-f.twist)*blend;
  f.lean+=((p.technique==='floor'?-.09:seat?.2:.045)-f.lean)*blend;
  f.nod+=(-.06-f.nod)*blend+gesture*(talker?.055:.127)*Math.sin(beat*8+d.seed%3);
  f.smile+=talker?gesture*(.49+.45*Math.sin(time*2.9)):.27*blend;
  f.dust*=1-blend;
  const active=d.seed%2;
  for(const [i,s] of sides.entries()){
    const move=talker&&i===active?gesture:0;
    const hand=seat?v(.205*s,f.hip.y+.135,.379):v(.287*s,.933,.085);
    hand.lerp(v(.283*s,f.hip.y+.325+.064*Math.sin(beat*9),.421),move);
    f.hands[i].lerp(hand,blend);
    f.palm[i]+=((seat?-1.17:0)-1.28*move-f.palm[i])*blend;
  }
  p.technique=talker?'talk':'listen';
  if(chat.kind==='send'){
    // Each right knuckle approaches the same world point. The lower
    // shoulder reaches up to meet the taller partner halfway.
    const touch=smooth((age-2)/5.6)*smooth((17.6-age)/7.5);
    const gap=Math.hypot(g.position.x-others[0].position.x,g.position.z-others[0].position.z);
    const fist=v(-.019,chat.reachHeight/d.height,gap*.5/d.height-.094);
    f.hands[0].lerp(fist,touch);
    f.palm[0]+=(-Math.PI*.5-f.palm[0])*touch;
    f.grip[0]=touch;
    f.hip.z+=.055*touch;f.lean+=.072*touch;
    f.nod+=.094*touch;f.smile+=.42*touch;
    p.technique='fist bump';
  }
}

export function hostMotion(d:Design,time:number,client?:Customer):VisitorPose{
  const phase=time/60%1;
  const f=frame(d,'Idle',phase);
  f.nod=.21;f.turn=.24*Math.sin(phase*tau);
  f.hands[0].set(-.246,1.2,.375);
  f.hands[1].set(.233,1.28+.052*Math.sin(phase*tau*2),.396);
  f.palm=[-1.4,-1.36];
  const yaw=client?Math.atan2(client.position.x-9.5,client.position.z-3.28):.164*Math.sin(phase*tau);
  if(client){
    const age=1-(client.ticksLeft-time%1)/client.duration;
    const greet=smooth(age/.21)*smooth((1-age)/.49);
    f.nod=-.071+.26*Math.sin(age*Math.PI*3)*greet;
    f.turn=0;
    f.smile+=greet*.6;
    f.hands[1].lerp(v(.267,1.623,.264),greet);f.palm[1]-=1.55*greet;
  }
  return {base:v(9.5,0,3.28),yaw,f,clip:'Idle',phase,
    impact:0,rope:false,chalkHand:-1,technique:'desk'};
}
