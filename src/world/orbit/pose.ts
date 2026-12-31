import { Vector3 } from 'three';
import { zonesOf, type Customer, type Equipment } from '../../shared/contract';
import { clamp, mix, smooth } from '../art';
import type { Look } from '../characters/style';
import { centreX, centreZ, GYM_LAYOUT } from '../layout';
import { BAR_HEIGHT, BOARD_HEIGHT } from './training';
import type { Bank, Lane } from './wall';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const pair=()=>[v(),v()] as const;
const up=v(0,1,0);
export function matHeight(x:number,z:number){
  const u=x+centreX,w=z+centreZ;
  return u>=0&&w>=0&&((u<4.68&&w<16.8)||(w<4.9&&u<23))?.207:0;
}

// Body coordinates face +Z. The origin is on the floor between the shoes.
// The same rig is used for seated, walking, resting and climbing visitors.
function skeleton(base:Vector3,yaw:number){
  return {base,yaw,hip:v(0,.92),chest:v(0,1.46),feet:pair(),hands:pair(),
    roll:0,tilt:0,turn:0,shift:0,climbing:0,rope:null as Vector3|null,
    chalk:0,celebrate:0,impact:0,heel:-1,load:null as 'barbell'|'dumbbells'|null};
}
export type Pose=ReturnType<typeof skeleton>;

function floorPose(p:Pose,g:Customer,l:Look,t:number,f:number){
  const walking=g.activity==='walking';
  const phase=t*.59*l.cadence+l.phase;
  const wave=Math.sin(t*.12+l.phase);
  const swing=Math.sin(phase), nod=Math.cos(phase);
  const warm=g.zoneId==='warmup', rail=g.zoneId==='rail'&&g.destination.z>0;
  const seated=g.activity==='resting'&&(rail||g.zoneId==='gallery');
  if(walking){
    p.hip.y+=.026*nod*nod;
    p.chest.set(.026*swing,p.hip.y+.54,l.kind==='Comp kid'?.12:.066);
    p.roll=swing*.03;
    p.shift=swing;
    p.tilt=l.kind==='Beginner'?.12:.02;
  }else if(seated){
    p.yaw=rail?Math.PI/2:0;
    if(rail)p.base.x-=.75;else p.base.z-=.69;
    p.hip.y=.59/l.stature;
    p.chest.set(0,p.hip.y+.49,.19+.035*wave);
    p.tilt=.1;
  }else{
    p.chest.y+=.015*wave;
    p.turn=wave*.35;
    if(g.activity==='checkingIn')p.yaw=Math.PI;
    else if(warm){
      p.yaw=.55;
      p.chest.x=.17*Math.sin(f*Math.PI*2);
      p.chest.y-=Math.abs(p.chest.x)*.29;
    }else{
      p.yaw=g.zoneId==='lounge'?(g.position.x<-1?1.2:-1.2):Math.PI+.44*wave;
      p.tilt=f>.53?-.32:.09;
      if(g.zoneId==='chalk'||(f<.32&&l.kind!=='Beginner'))p.chalk=1;
    }
  }
  for(let i=0;i<2;i++){
    const s=i*2-1;
    const foot=p.feet[i],hand=p.hands[i];
    foot.set(s*.16,.069,s*.03);
    hand.set(s*.318,.887+s*.027*wave,.101);
    if(walking){
      const lift=Math.max(0,s*nod);
      foot.set(s*.102,.069+lift*.168,s*swing*.36);
      hand.set(s*.336,.867+.12*swing*swing,.09-s*swing*.33);
    }else if(seated){
      foot.set(s*.18,.068,.54+s*.08);
      hand.set(s*.20,p.hip.y+.095,.417);
    }else if(g.activity==='checkingIn'){
      if(i)hand.set(.24,1.17,.24+.36*Math.sin(Math.PI*f));
    }else if(warm){
      const lift=smooth(f/.23)*smooth((1-f)/.21)*Math.PI*.92;
      foot.x=s*.26;
      hand.copy(p.chest).add(v(s*(.23+.52*Math.sin(lift)),-.55*Math.cos(lift),.13));
    }else if(p.chalk){
      const rub=Math.sin(phase*1.47);
      hand.set(s*(.068+rub*.03),1.141+s*.054*rub,.422);
    }else if(l.kind==='Gym bro'&&f<.69){
      hand.set(s*.245,1.06,.139);
    }else if(i&&l.kind==='Beginner'){
      hand.set(.08,1.562,.224);
    }else if(i&&l.manner===0&&f>.58){
      hand.set(.416,1.71+wave*.07,.519);
    }else{
      hand.x+=s*.047*swing;
      hand.y+=s*.055*nod;
    }
  }
}

// Contacts are measured from the same 3D holds the player sees and clicks.
// Alternate one hand and one foot at a time, leaving the opposite pair fixed.
function climb(p:Pose,g:Customer,l:Look,bank:Bank,lane:Lane,f:number){
  const rising=g.activity==='climbing', sent=g.activity==='celebrating';
  const rope=bank.zone.discipline!=='boulder';
  const style=l.kind, fast=style==='Comp kid', strong=style==='Gym bro';
  const study=style==='Beginner'?.13:strong?.055:.089;
  const t=rising?f:1;
  const release=rising?0:sent?clamp((f-.17)/.83):f;
  const touch=rope?.84:.68;
  const drop=clamp(release/touch);
  const down=rope?smooth(drop):drop*drop;
  const on=smooth(t/study)*(1-smooth(release/.24));
  const h=lane.holds;
  const last=h.length-1;
  // A shorter reach changes which holds are in range. With an odd
  // separation the advancing hand is opposite the advancing foot.
  const gap=l.stature<.87?3:4;
  const steps=last-gap-1;
  const moves=g.completes?steps:Math.max(1,Math.round(steps*(.36+.109*(g.id%5))));
  const progress=clamp((t-study)/(.93-study));
  const rhythm=progress-Math.sin(progress*Math.PI*4)*(style==='Beginner'?.054:fast?.034:.013);
  const travel=clamp(rhythm)*moves;
  const n=Math.min(moves-1,Math.floor(travel)),phase=travel-n;
  const hand=smooth((phase-(strong?.016:.115))/(fast?.31:.52));
  const foot=smooth((phase-(strong?.56:fast?.37:.43))/(strong?.44:fast?.63:.57));
  const moving=n%2?0:1, fixed=1-moving, side=moving*2-1;
  const handIndex=gap%2?fixed:moving, other=1-handIndex;
  const planted=h[n+1];
  const point=h[n].clone().lerp(h[n+2],foot).lerp(planted,.5);
  const yaw=bank.mesh.rotation.y+Math.PI;
  const size=l.stature;
  const plane=point.clone().addScaledVector(bank.normal,.365*size);
  // On steep panels the shoulders need additional space clear of the wall.
  const steep=(i:number)=>{
    const low=h[i],high=h[Math.min(last,i+gap)];
    const slope=Math.max(0,high.clone().sub(low).dot(bank.normal)/Math.max(.2,high.y-low.y));
    return slope<.24?slope*1.25:.3+(slope-.24)*.95;
  };
  plane.addScaledVector(bank.normal,mix(steep(n),steep(n+1),smooth(phase)));
  plane.y-=.07*size;
  const local=(i:number)=>h[i].clone().sub(plane).applyAxisAngle(up,-yaw).divideScalar(size);
  const reach=Math.sin(Math.PI*hand);
  const step=Math.sin(Math.PI*foot);
  const feet=pair(),hands=pair();
  feet[fixed].copy(local(n+1)); hands[other].copy(local(n+gap+1));
  feet[moving].copy(local(n)).lerp(local(n+2),foot).add(v(side*.074*step,.089*step,-.13*step));
  hands[handIndex].copy(local(n+gap)).lerp(local(n+gap+2),hand).add(v((handIndex*2-1)*.066*reach,.056*reach,-.12*reach));
  for(const shoe of feet)shoe.add(v(0,.11,-.113));
  for(const palm of hands)palm.z-=.088;
  if(!rope&&!strong&&style!=='Beginner'&&(n+g.id)%3===1){
    const accent=smooth((phase-.27)/.34)*smooth((1-phase)/.37);
    if(bank.zone.angle==='overhang'){
      // Hook the vacated hand hold with the outside heel.
      feet[moving].lerp(local(n+(gap===3?2:4)).add(v(0,.093,-.14)),accent);
      if(accent>.65)p.heel=moving;
    }else{
      feet[moving].lerp(feet[fixed].clone().add(v(side*.93,-.036,-.13)),accent);
    }
  }
  if(g.completes&&t>.93){
    hands[other].lerp(hands[handIndex].clone().add(v((1-handIndex*2)*.101,0,0)),smooth((t-.93)/.07));
  }
  const centre=feet[0].clone().lerp(feet[1],.5);
  const handsMid=hands[0].clone().lerp(hands[1],.5);
  const weight=(handIndex*2-1)*(hand-.5)*.68+side*(foot-.5)*.32;
  const hip=v(mix(centre.x,handsMid.x,.44)+weight*.14,.83+.057*reach,0);
  const shoulders=v(mix(hip.x,handsMid.x,.65),hip.y+.512,.074);
  // Move the core rather than stretching forearms to reach distant holds.
  for(let pass=0;pass<5;pass++){
    for(let i=0;i<2;i++){
      const s=i*2-1;
      for(const arm of [false,true]){
        const root=arm?shoulders:hip;
        const delta=(arm?hands:feet)[i].clone().sub(root);
        delta.x-=s*(arm?.211*l.build:.106);
        if(arm)delta.y-=s*weight*.14;
        const max=arm?.695:.947, len=delta.length();
        if(len>max)root.addScaledVector(delta,1-max/len);
      }
    }
    const spine=shoulders.clone().sub(hip);
    const len=spine.length();
    const offset=(len-clamp(len,.442,.567))/(2*Math.max(len,.001));
    hip.addScaledVector(spine,offset);shoulders.addScaledVector(spine,-offset);
  }
  const near=smooth(t/study);
  const origin=p.base.clone();
  p.base.lerp(plane,near*(1-smooth(drop)));
  p.base.y=mix(origin.y,plane.y,near*(1-down));
  p.yaw=yaw;
  p.climbing=on;
  p.rope=rope?lane.anchor:null;
  p.impact=smooth((release-touch+.11)/.153)*smooth((1-release)/(1-touch));
  p.celebrate=sent?smooth((release-.78)/.2):0;
  const bend=p.impact*(rope?.115:.32);
  p.hip.set(0,.92-bend,-bend*.26).lerp(hip,on);
  p.chest.set(0,1.46-bend*1.25,bend*.74).lerp(shoulders,on);
  p.roll=weight*.14*on;
  p.shift=side*reach;
  p.tilt=-.39*on+.29*bend;
  const spread=Math.sin(Math.PI*drop);
  for(let i=0;i<2;i++){
    const s=i*2-1;
    const wave=p.celebrate*(i||fast||style==='Beginner'?1:0);
    p.hands[i].set(s*(.32+.36*spread+.1*wave),.93+.58*spread+wave*1.04-bend,.14+.2*bend).lerp(hands[i],on);
    p.feet[i].set(s*(.15+bend*.34),.066+.22*spread,.03+(rope?.39:.12)*spread).lerp(feet[i],on);
  }
}

const equipment=new Map(zonesOf(GYM_LAYOUT).map(z=>[z.id,z.kind==='training'?z.equipment:undefined]));

// Repetitions run on game time, so they pause and speed up with everything else.
/** Shared equipment targets for both the simple pose tests and the detailed rigs. */
export function trainingPose(g:Customer,size:number,phase:number,time:number,progress:number,position:Vector3){
  const kit=equipment.get(g.zoneId??'');
  if(!kit)return;
  const p=skeleton(position.clone(),Math.atan2(g.direction.x,g.direction.z));
  train(p,{stature:size,phase},time,progress,kit);
  return p;
}

function train(p:Pose,l:Pick<Look,'stature'|'phase'>,t:number,f:number,kit:Equipment){
  const size=l.stature,beat=t*.2+l.phase;
  const rep=.5-.5*Math.cos(beat);
  // Step up to the equipment at the start and away from it at the end.
  const on=smooth(f/.07)*smooth((1-f)/.07);
  for(let i=0;i<2;i++){
    const s=i*2-1;
    p.feet[i].set(s*.16,.069,0);
    p.hands[i].set(s*.32,.88,.1);
  }
  if(kit==='pullUpBar'||kit==='hangboard'){
    const pullUp=kit==='pullUpBar';
    // Hangboarders hold still, then drop off to shake out.
    const hold=on*(pullUp?1:smooth((Math.sin(t*.055+l.phase)+.55)/.3));
    const grip=(pullUp?BAR_HEIGHT:BOARD_HEIGHT)/size,z=(pullUp?.02:.17)/size;
    const chest=grip-(pullUp?.65-.45*rep:.64),sway=.03*Math.sin(beat*.5);
    p.chest.lerp(v(0,chest,pullUp?-.1*rep:0),hold);
    p.hip.lerp(v(sway,chest-.54,pullUp?.06*rep:.02),hold);
    for(let i=0;i<2;i++){
      const s=i*2-1;
      p.hands[i].lerp(v(s*(pullUp?.3:.22),grip,z),hold);
      p.feet[i].lerp(v(s*.09+sway,chest-1.31,-.3),hold);
    }
    p.tilt=-.2*hold;
  }else if(kit==='squatRack'){
    const down=rep*on;
    p.load='barbell';
    p.hip.set(0,.92-.4*down,-.3*down);
    p.chest.set(0,p.hip.y+.51,.05+.02*down);
    p.tilt=.08;
    for(let i=0;i<2;i++){
      const s=i*2-1;
      p.feet[i].set(s*.24,.069,0);
      p.hands[i].set(s*.44,p.chest.y+.1,p.chest.z-.17);
    }
  }else if(kit==='dumbbells'){
    p.load='dumbbells';
    for(let i=0;i<2;i++){
      const s=i*2-1,lift=on*(.5-.5*Math.cos(beat+i*Math.PI));
      p.hands[i].set(s*(.34-.05*lift),.86+.5*lift,.12+.34*Math.sin(Math.PI*lift*.75));
    }
    p.shift=Math.sin(beat)*.3;
  }else{
    p.load='dumbbells';
    p.base.add(v(0,0,-.72).applyAxisAngle(up,p.yaw));
    p.hip.y=.61/size;
    p.chest.set(0,p.hip.y+.52,-.06);
    for(let i=0;i<2;i++){
      const s=i*2-1;
      p.feet[i].set(s*.22,.069,.5);
      p.hands[i].set(s*(.42-.14*rep*on),p.chest.y+.12+.48*rep*on,.06);
    }
  }
}

export function poseFor(g:Customer,l:Look,time:number,position:Vector3,bank?:Bank){
  const p=skeleton(position.clone(),Math.atan2(g.direction.x,g.direction.z));
  const f=clamp(1-(g.ticksLeft-time%1)/Math.max(1,g.duration));
  const lane=bank?.lanes.get(g.routeId??'');
  if(bank&&lane&&(g.activity==='climbing'||g.activity==='landing'||g.activity==='celebrating')){
    climb(p,g,l,bank,lane,f);
    return p;
  }
  const kit=equipment.get(g.zoneId??'');
  if(g.activity==='training'&&kit)train(p,l,time,f,kit);
  else floorPose(p,g,l,time,f);
  return p;
}

export function hostPose(t:number){
  const p=skeleton(v(22.94-centreX,0,13.22-centreZ),.35*Math.sin(t*.07));
  p.feet[0].set(-.14,.07,0);p.feet[1].set(.14,.07,0);
  p.hands[0].set(-.2,1.17,.46);p.hands[1].set(.3,1.27+.085*Math.sin(t*.21),.43);
  p.tilt=.13;
  return p;
}
