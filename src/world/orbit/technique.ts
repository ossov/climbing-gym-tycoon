import { Vector3 } from 'three';
import type { Customer } from '../../shared/contract';
import { clamp, mix, smooth } from '../art';
import type { Design } from '../characters/cast';
import { v } from '../characters/form';
import { frame, shoeAngle, sides, type Frame } from '../characters/motion';
import type { Bank, Lane } from './wall';

const up=v(0,1);
const ramp=(t:number,a:number,b:number)=>smooth((t-a)/(b-a));
const pulse=(t:number,a:number,b:number,c:number,d:number)=>ramp(t,a,b)*(1-ramp(t,c,d));
const side=(index:number)=>index%2===0?1:0;
const offset=(p:Vector3,yaw:number)=>p.clone().applyAxisAngle(up,yaw);

export interface Motion {
  f:Frame;
  base:Vector3;
  yaw:number;
  impact:number;
  rope:boolean;
  chalkHand:number;
  technique:string;
}

// Read the actual lane from the climber's side. The ordinary move is always
// available. Extra movement must solve a specific balance or grip problem.
export function sequence(g:Customer,d:Design,lane:Lane){
  const {holds,grips,wall,route}=lane, gap=d.height<.91?2:3;
  const total=holds.length-gap-2;
  const top=holds.length-1;
  const rise=(holds[top].y-holds[top-1].y)/d.height;
  const run=Math.abs(grips[top].x-(grips[top-1].x+grips[top-2].x)/2)/d.height;
  const launch=wall.discipline==='boulder'&&wall.angle==='overhang'&&route.grade>=5&&
    rise>1.03&&rise<1.8&&run<.68&&grips[top].positive&&grips[top].width>=.46&&
    grips[top-1].positive&&grips[top-2].positive;
  // A late miss can come off the final jump. Earlier falls stay below it.
  const miss=g.highPoint??(.37+.103*(g.id%5));
  const jumpMiss=g.highPoint===undefined?g.id%5>=3:miss>=.8;
  const moves=g.completes||launch&&jumpMiss?total:Math.max(2,Math.min(total-1,Math.round(total*miss)));
  const dyno=launch&&moves===total?total-1:-1;
  let cross=-1,flag=-1,chalk=-1,drop=-1;
  let bestCross=0,bestFlag=0,bestRest=0,bestDrop=0;
  const technical=route.grade>=2&&wall.angle!=='slab'&&d.index!==1;
  if(technical&&gap===3&&route.grade>=3){
    for(let n=1;n<moves-1;n++){
      const i=n+gap, [anchor,poor,target,exit]=grips.slice(i,i+4);
      const direction=Math.sign(anchor.x-poor.x);
      const beyond=direction*(target.x-anchor.x);
      // Keep the reliable lower grip. Cross off a poorer one to a wide
      // ledge above that hand, then match to free the hand needed at exit.
      if(n+1===dyno||!direction||beyond<.102||beyond>.41*d.height||target.width<.338||
        poor.positive||poor.width>=target.width-.033||anchor.width<.28||
        (exit.x-target.x)*direction>-.31||(!target.positive&&!anchor.positive))continue;
      const span=holds[i].distanceTo(holds[i+2]);
      const score=(target.width-poor.width)+beyond*.4;
      if(span<.91*d.height&&score>bestCross){cross=n;bestCross=score}
    }
  }
  for(let n=1;n<moves;n++){
    if(n===dyno||cross>=0&&(n===cross||n===cross+1))continue;
    const i=n+gap,from=grips[i],next=grips[i+2];
    const dir=sides[side(i)],support=grips[n+(gap===2?2:1)];
    // Opposing edges on a steep face. Pivot on the higher, reaching-side
    // foot only if the opposite hand can hold the turn through a long reach.
    const stance=dir*(grips[n+1].x-grips[n].x)/d.height;
    const span=dir*(next.x-grips[i+1].x)/d.height;
    const high=(holds[n+1].y-holds[n].y)/d.height;
    if(technical&&wall.angle==='overhang'&&gap===3&&stance>.52&&stance<.85&&
       high>.22&&high<.45&&grips[n+1].width>.27&&grips[i+1].width>=.29&&
       span>.59&&span<.97&&holds[n].distanceTo(holds[i+2])<2.02*d.height&&span+stance>bestDrop){
      drop=n;bestDrop=span+stance;
    }
    const outside=dir*(next.x-support.x)/d.height;
    const lateral=dir*(next.x-from.x)/d.height;
    // A leg out opposite a lateral reach counters the tendency to swing
    // away from the wall. There is no reason to flag over a centred foot.
    if(technical&&outside>.164&&lateral>.136&&outside+lateral>bestFlag){
      flag=n;bestFlag=outside+lateral;
    }
    // Chalk only in a sustained pitch, with a broad positive handhold
    // between two planted feet and enough climbing left to warrant a stop.
    const left=Math.min(grips[n].x,grips[n+1].x),right=Math.max(grips[n].x,grips[n+1].x);
    const rest=grips[i+1],height=holds[i+1].y;
    const margin=Math.min(rest.x-left,right-rest.x);
    if(d.index!==1&&d.index!==2&&wall.discipline!=='boulder'&&rest.positive&&rest.width>=.306&&
       height-holds[0].y>=3.4&&holds[moves+gap+1].y-height>1.5&&
       right-left>=.345&&margin>=.035&&margin+rest.width>bestRest){
      chalk=n;bestRest=margin+rest.width;
    }
  }
  const steps:{n:number;type:string;start:number;end:number}[]=[];
  let length=0;
  for(let n=0;n<moves;n++){
    if(n===chalk){
      steps.push({n,type:'chalk',start:length,end:length+2.35});
      length+=2.35;
    }
    const crossing=cross>=0&&(n===cross||n===cross+1);
    const type=n===dyno?'dyno':crossing?(n===cross?'cross':'uncross'):
      n===drop?'drop knee':n===flag?'flag':'reach';
    const beats=n===dyno?2.17:crossing?1.62:n===drop?1.66:n===flag?1.24:1;
    steps.push({n,type,start:length,end:length+beats});length+=beats;
  }
  return {gap,cross,flag:flag===drop?-1:flag,chalk,drop,dyno,steps,length};
}

export function blendPose(f:Frame,to:Frame,t:number){
  for(const k of ['lean','roll','twist','turn','nod','swing','smile','climbing','dust'] as const)f[k]=mix(f[k],to[k],t);
  f.hip.lerp(to.hip,t);
  for(let i=0;i<2;i++){
    f.feet[i].lerp(to.feet[i],t);
    f.hands[i].lerp(to.hands[i],t);
    for(const k of ['grip','palm','shoe','drop','flag'] as const)f[k][i]=mix(f[k][i],to[k][i],t);
  }
}

function arc(a:Vector3,b:Vector3,t:number,lift:number,clearance:number){
  const bend=Math.sin(t*Math.PI);
  return a.clone().lerp(b,t).add(v(0,lift*bend,-clearance*bend));
}

// A double dyno has a short flight between two contact poses. Positions are
// in the climber's local frame so the feet swing out from the actual slope.
function doubleDyno(f:Frame,phase:number,target:Vector3,sent:boolean,low:Vector3,high:Vector3){
  const t=phase*(sent?1:.635);
  const load=pulse(t,.018,.213,.213,.36);
  const flight=rampLinear(t,.214,.625);
  const lift=flight<.42?flight*flight*2.1:1-(1-flight)**2*1.865;
  const pull=ramp(t,.34,.61);
  const catchLoad=pulse(t,.607,.724,.724,.978);
  const swing=Math.sin(rampLinear(t,.58,1)*Math.PI);
  const landing=target.clone().add(v(0,-.829,-.286));
  f.hip.add(v(0,-.174,-.092).multiplyScalar(load)).lerp(landing,lift);
  f.hip.y-=catchLoad*.094;
  f.hip.z-=swing*.161;
  f.twist*=1-lift;f.roll*=1-lift;
  f.lean+=.149*load+.266*swing;
  f.nod-=.27*pulse(t,.01,.18,.57,.75);
  f.nod+=.55*pulse(t,.72,.84,.89,1);
  for(const [i,s] of sides.entries()){
    const wrist=target.clone().add(v(s*.094,sent?0:-.15,sent?0:-.145));
    f.hands[i]=arc(f.hands[i],wrist,pull,-.073,.162);
    f.grip[i]=1-pulse(t,.314,.411,.543,sent?.62:1);
    const toe=f.hip.clone().add(v(s*(.215+.109*swing),-.723+.162*swing,-.091-.354*swing));
    f.feet[i].lerp(toe,ramp(t,.289,.464));
    f.shoe[i]+=.71*pulse(t,.289,.466,.777,1);
    // Catch the swing with the high foot before the second toe comes in.
    const first=(high.x>low.x)===(s>0);
    const hold=first?high:low;
    if(sent&&landing.distanceTo(hold)<.9)f.feet[i].lerp(hold,ramp(t,first?.768:.837,first?.93:1));
  }
}

function contactPose(d:Design,bank:Bank,lane:Lane,plan:ReturnType<typeof sequence>,fraction:number,match:number,sent:boolean):Motion{
  const {gap,steps,cross}=plan;
  const beat=plan.length*fraction;
  const step=steps.find(m=>beat<m.end)??steps[steps.length-1];
  const {n,type}=step;
  const phase=clamp((beat-step.start)/(step.end-step.start));
  const chalk=type==='chalk',flag=type==='flag';
  const knee=type==='drop knee',jump=type==='dyno';
  const entering=type==='cross',leaving=type==='uncross';
  const h=lane.holds;
  const size=d.height,yaw=bank.mesh.rotation.y+Math.PI;
  const pivot=h[n+1];
  const local=(index:number)=>offset(h[index].clone().sub(pivot),-yaw).divideScalar(size);
  // Aim at the proud edge of each hold. The hands in this rig are driven
  // from the wrist and the shoes from the ankle.
  const ankle=(idx:number)=>local(idx).add(v(0,.146,-.235));
  const wrist=(idx:number)=>local(idx).add(v(0,-.07,-.138));
  const f=frame(d,'Idle',0);
  const foot=side(n),otherFoot=1-foot;
  const lead=side(n+gap),other=1-lead;
  const a=wrist(n+gap),b=wrist(n+gap+1),c=wrist(n+gap+2);
  const before=ankle(n),after=ankle(n+2);
  const shortFlag=flag&&gap===2;
  const travel=chalk||jump?0:knee?ramp(phase,.635,1):leaving?ramp(phase,.42,.92):
    shortFlag?ramp(phase,.179,.46):gap===2?ramp(phase,.36,.82):ramp(phase,.015,.55);
  f.feet[otherFoot]=ankle(n+1);
  f.feet[foot]=arc(before,after,travel,.096,.137);
  const sweep=shortFlag?pulse(phase,.465,.637,.819,.995):flag?pulse(phase,.12,.39,.68,.975):0;
  if(flag){
    const free=1-lead;
    const balance=f.feet[lead].clone().add(v(sides[free]*1.014,-.264,-.08));
    f.feet[free].lerp(balance,sweep);
    f.flag[free]=sweep;
  }
  f.hands[lead]=a;
  f.hands[other]=b;
  // A short visitor first vacates a low handhold for the high foot,
  // establishes weight on that foot and only then extends into the flag.
  const reach=chalk||jump?0:knee?ramp(phase,.26,.665):shortFlag?.26*ramp(phase,.01,.18)+.74*ramp(phase,.49,.861):
    ramp(phase,gap===2?.093:flag?.23:.34,d.index===3?.79:.92);
  if(entering){
    // A stays loaded. The opposite hand crosses over it from B to C.
    f.hands[other]=arc(b,c,ramp(phase,.28,.91),.13,.192);
  }else if(leaving){
    // The new pair starts at A and C, not B and C. Match on C before
    // releasing the upper hand toward D. Tuck the foot under the vacated A.
    const together=b.clone().add(v(sides[other]*.113,.011,-.006));
    f.hands[other]=arc(wrist(n+gap-1),together,ramp(phase,.046,.43),.054,.123)
      .lerp(b,ramp(phase,.61,.96));
    f.hands[lead]=arc(b,c,ramp(phase,.554,.959),.074,.135);
  }else if(!chalk){
    f.hands[lead]=arc(a,c,reach,.067,.13);
  }
  // At a send the final two grips settle side by side on the finish jug.
  if(match>0&&!jump){
    const finish=wrist(h.length-1);
    for(const [i,s] of sides.entries())f.hands[i].lerp(finish.clone().add(v(.055*s,.012,0)),match);
  }
  const feet=f.feet[0].clone().lerp(f.feet[1],.5);
  const hands=f.hands[0].clone().lerp(f.hands[1],.5);
  const core=feet.clone().lerp(hands,.36);
  const bias=chalk||jump?0:Math.sin(Math.PI*phase);
  const across=entering?ramp(phase,.26,.77):leaving?1-ramp(phase,.01,.49):0;
  core.y=mix(feet.y+.613,hands.y-.632,.43)-across*.117;
  core.z-=.332+across*.055;
  core.x+=bias*(flag?sides[lead]*.188:sides[otherFoot]*.073);
  f.climbing=1;f.hip.copy(core);
  f.lean=.044-Math.atan(bank.slope);
  f.turn=clamp((hands.x-core.x)*.65,-.4,.4);
  f.nod=-.36+.54*pulse(phase,0,.12,.14,.33)*(chalk?0:1);
  f.swing=bias*sides[lead]*.19;
  f.roll=clamp((f.hands[1].y-f.hands[0].y)*.21,-.26,.26);
  f.twist=clamp((f.hands[0].z-f.hands[1].z)*.68,-.22,.22)
    +across*sides[side(cross+gap)]*.55+(1-across)*sides[foot]*bias*.21;
  for(let i=0;i<2;i++){
    f.grip[i]=1;f.palm[i]=-Math.PI+.47;f.shoe[i]=.26;
  }
  let chalkHand=-1;
  if(knee){
    // A full inward turn needs most of this move. Ease at either end
    // and keep angular speed steady as the knee passes the toes.
    const turn=clamp(Math.min(phase,1-phase)/.498),s=sides[lead];
    const edge=.031;
    const weight=(turn<edge?turn*turn/(2*edge):turn>1-edge?
      1-edge-(1-turn)**2/(2*edge):turn-edge/2)/(1-edge);
    const shift=pulse(phase,.041,.395,.6,.988);
    f.drop[lead]=weight;
    f.twist-=s*.585*shift;
    f.turn+=s*.32*shift;
    const toe=v(s*.012,-.06,d.index===2?.186:.17);
    const fixed=toe.clone().applyEuler(shoeAngle(s,f.shoe[lead],1,0));
    f.shoe[lead]+=.185*weight;
    f.feet[lead].add(fixed).sub(toe.applyEuler(shoeAngle(s,f.shoe[lead],1,weight)));
    f.hip.add(v(s*.074,-.069,.093).multiplyScalar(shift));
    f.hip.z-=.11*Math.sin(weight*Math.PI);
  }
  if(jump)doubleDyno(f,phase,c,sent,ankle(h.length-3),ankle(h.length-2));
  if(chalk){
    // Two feet and one hand stay fixed. The free hand sweeps around
    // the hip to the actual chalk bag, then brushes off the excess.
    const free=lead,s=sides[free];
    const t=pulse(phase,.02,.35,.57,.97);
    const target=core.clone().add(v(s*.052,-.006,-.204));
    const old=f.hands[free];
    f.hands[free]=arc(old,target,t,.017,.016);
    f.hands[free].x+=s*.36*Math.sin(t*Math.PI);
    f.hands[free].y+=.03*Math.sin(phase*37)*t;
    f.palm[free]=mix(f.palm[free],.09,t);
    f.twist+=s*t*.28;f.turn+=s*t*.36;f.nod+=.49*t;
    f.dust=pulse(phase,.41,.55,.69,.88);chalkHand=free;
  }
  // Rebase on the body. Changing the pivot hold must not move a planted limb.
  const origin=v(feet.x,feet.y-.09,core.z);
  f.hip.sub(origin);
  for(const point of [...f.feet,...f.hands])point.sub(origin);
  const base=offset(origin.multiplyScalar(size),yaw).add(pivot);
  return {base,yaw,f,rope:bank.zone.discipline!=='boulder',impact:0,chalkHand,
    technique:match>.05||(leaving&&phase>.43&&phase<.555)?'match':type};
}

export function seatedFall(g:Customer,d:Design,lane:Lane){
  if(g.completes||lane.wall.discipline!=='boulder')return false;
  const {steps}=sequence(g,d,lane);
  const last=steps[steps.length-1].n+1;
  const spread=Math.abs(lane.grips[last].x-lane.grips[last+1].x);
  // A wide stance can leave someone off balance after a short miss.
  return spread>.53*d.height&&lane.holds[last].y<2.8&&(d.seed+g.id+lane.route.revision)%4===0;
}

export function routeMotion(g:Customer,d:Design,bank:Bank,lane:Lane,pos:Vector3,u:number):Motion{
  const climbing=g.activity==='climbing',sent=g.activity==='celebrating';
  const approach=d.index===1?.128:.079;
  const plan=sequence(g,d,lane);
  const rise=climbing?rampLinear(u,approach,plan.dyno>=0&&!g.completes?1:.93):1;
  const m=contactPose(d,bank,lane,plan,rise,g.completes?(climbing?ramp(u,.93,1):1):0,g.completes);
  if(climbing){
    const on=ramp(u,0,approach);
    // Let the hips settle under load without changing any contact targets.
    const effort=(g.fatigue??0)*on*ramp(1-u,0,.09);
    m.f.hip.y-=effort*(.021+.009*Math.cos(u*38));
    m.f.lean+=effort*.046;
    m.f.nod+=effort*(.101+.042*Math.sin(u*27));
    if(on<1){
      m.base.lerp(pos,1-on);
      const read=frame(d,'Idle',.29);
      // Trace the first hand sequence, then look down for the starting feet.
      read.nod=-.49+.71*ramp(u,approach*.28,approach*.83);
      read.turn=clamp(lane.grips[plan.gap+1].x,-.4,.4)*(1-on);
      read.lean+=.12*on;
      blendPose(m.f,read,1-on);
      m.technique='read';
    }
    return m;
  }
  const {rope}=m;
  const sit=!rope&&seatedFall(g,d,lane);
  const release=sent?rampLinear(u,.095,1):u;
  const touch=rope?.707:sent?.55:sit?.414:.535;
  const fall=clamp(release/touch),off=ramp(fall,0,.47);
  const down=rope?smooth(fall):fall*fall;
  const impact=pulse(release,touch-.045,touch+.079,touch+.088,touch+.32);
  const seated=sit?pulse(release,touch+.014,touch+.214,touch+.384,1):0;
  const float=4*fall*(1-fall);
  const reaction=sent?rampLinear(release,touch+.084,1):0;
  const lower=rope?off*(1-ramp(release,touch-.06,touch+.12)):0;
  const land=frame(d,sent?'Send':'Idle',reaction);
  land.lean-=.29*lower;
  land.hip.z-=.084*lower;
  land.hip.y-=impact*(rope?.119:.312);
  land.hip.z-=impact*.086;
  land.lean+=impact*(rope?.133:.395);
  land.nod+=.24*impact-.321*float;
  if(!sent)land.smile=.1;
  land.hip.lerp(v(0,.126,-.175),seated);
  land.lean=mix(land.lean,-.137,seated);
  land.nod+=.185*seated;
  for(const [i,s] of sides.entries()){
    land.feet[i].add(v(s*impact*.063,float*(rope?.118:.24),float*(rope?.37:.12)));
    land.hands[i].add(v(s*float*(rope?-.157:.251),float*(rope?.45:.496)-.235*impact,.207*(impact+float)));
    if(rope){
      land.hands[i].lerp(v(s*.12,1.23,.24),lower);
      land.palm[i]=-1.78*lower;
      land.feet[i].z+=.206*lower;
    }
    land.feet[i].lerp(v(s*.211,.098,.586+s*.037),seated);
    land.hands[i].lerp(v(s*.373,.111,-.378),seated);
    land.shoe[i]-=.45*seated;
  }
  const height=m.base.y;
  m.base.lerp(pos,smooth(fall));
  m.base.y=mix(height,pos.y,down);
  m.impact=impact;m.technique=seated>.25?'seated':rope?'lower':'drop';
  blendPose(m.f,land,off);
  return m;
}

function rampLinear(t:number,start:number,end:number){
  return clamp((t-start)/(end-start));
}
