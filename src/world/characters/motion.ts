import { Euler, Vector3 } from 'three';
import { clamp, mix, smooth } from '../art';
import { tau, v } from './form';
import type {Design} from './cast';

export const clips=['Idle','Walk','Chalk up','Climb','Fall','Rest','Send'] as const;
export type Clip=typeof clips[number];
export const seconds:Record<Clip,number>={Idle:6,Walk:4,'Chalk up':4,Climb:9,Fall:5,Rest:6,Send:4};
export const onWall=(clip:Clip)=>clip==='Fall'||clip==='Climb';
// Holds are shared by the plywood, contact targets and comparison rig.
export const holds=[
  [-.36,.245],[.292,.392],[-.172,.675],[.455,.986],
  [-.296,1.364],[.167,1.549],[.379,1.96],[-.112,2.262],[.117,2.727],
].map(([x,y])=>v(x,y,.345));
export const sides=[-1,1];
export function shoeAngle(s:number,pitch:number,climbing:number,drop:number){
  return new Euler(pitch,s*(.129+.26*climbing-.94*drop),s*.16*drop);
}
const pair=(x:number,y:number,z:number)=>sides.map(s=>v(s*x,y,z));
function base(i:number){
  return {hip:v(0,.928),lean:0,twist:0,roll:0,turn:0,nod:0,swing:0,smile:.8,
    feet:pair(.171,.09,.006),hands:pair(.274+(i===2?.06:0),.887,.064),
    shoe:[0,0],palm:[0,0],grip:[0,0],flag:[0,0],drop:[0,0],climbing:0,dust:0};
}
export type Frame=ReturnType<typeof base>;
const ramp=(t:number,a:number,b:number)=>smooth((t-a)/(b-a));
const pulse=(t:number,a:number,b:number,c:number)=>ramp(t,a,b)*(1-ramp(t,b,c));

function wallMotion(f:Frame,i:number,fail:boolean,u:number){
  // Only one limb leaves a hold at a time. The core moves independently
  // during the anticipation phase, before the reach.
  const t=fail?u*5:u*9;
  const reach=(a:number,b:number)=>{
    const r=ramp(t,a,b);
    return i===1?clamp(r-.104*Math.sin(tau*r*1.87)*(1-r)):
      i===3?1-(1-r)**2:i===4?r**1.22:r;
  };
  const shift=fail?3.05:6.78;
  const out=ramp(t,shift,shift+.27);
  const catchTime=shift+(fail?.55:.69);
  const impact=pulse(t,catchTime-.084,catchTime+.145,catchTime+.63);
  const drop=clamp((t-shift)/(catchTime-shift));
  const restore=ramp(t,fail?4.29:8.32,fail?5:9);
  const float=4*drop*(1-drop);
  const weight=1-out+restore;
  const foot=(k:number)=>holds[k].clone().add(v(0,.105,-.175));
  const grip=(k:number)=>holds[k].clone().add(v(0,-.071,-.085));
  const move=(p:Vector3,dst:Vector3,a:number,b:number,k=.08)=>{
    const z=reach(a,b),h=Math.sin(z*Math.PI);
    p.lerp(dst,z);p.z-=h*k;p.y+=h*.048;
  };
  const [lf,rf]=f.feet,[lh,rh]=f.hands;
  const start=pair(.197,.09,.018);
  lf.copy(start[0]);rf.copy(start[1]);lh.copy(grip(4));rh.copy(grip(5));
  move(rf,foot(1),.18,.88);move(lf,foot(2),1.21,1.86);
  move(rh,grip(6),1.88,2.62);
  if(!fail){
    move(rf,foot(3),2.78,3.39);move(lh,grip(7),3.63,4.21);
    const flag=pulse(t,3.22,3.94,4.63);
    lf.x-=flag*(i===4?.443:.337);lf.y+=flag*(i===4?.294:.237);lf.z-=flag*.16;
    move(lf,foot(4),4.62,5.28,.121);
    move(rh,grip(8).add(v(.049,0,0)),5.38,5.98);
    move(lh,grip(8).add(v(-.066,0,0)),6.07,6.57);
  }else{
    const miss=pulse(t,2.56,3.05,3.49);
    lh.lerp(grip(7).add(v(-.049,-.127,-.041)),miss);
    rf.z-=miss*.29;
  }
  const pull=reach(1.06,1.83),push=reach(1.66,2.54),high=fail?0:reach(3.45,4.28);
  const top=fail?0:reach(4.63,5.92);
  const height=.914+.227*pull+.139*push+.285*high+.367*top;
  const sway=.116*pulse(t,.56,1.2,1.78)-.093*pulse(t,1.4,1.93,2.75)
    +.214*pulse(t,2.04,3.58,4.89)-.062*pulse(t,4.54,5.31,6.24);
  const airborne=mix(height,.929,drop*drop);
  const y=airborne-impact*.295-.015*restore;
  f.hip.set(sway*weight,y,-.13*(i===2?1.3:.7)*weight-.125*float-.117*impact);
  f.roll=(1-out)*(.077*(push-high)+.074*(top-high)-.041*pulse(t,.12,.65,1.21));
  f.twist=weight*(-.31*pulse(t,.21,.74,1.4)+.36*pulse(t,1.1,1.66,2.28)-.29*pulse(t,2.75,3.64,4.32)+.31*pulse(t,4.28,5,5.81));
  f.climbing=weight;
  f.lean=.171*weight+.46*impact+.07*float;
  f.turn=(-.21+.41*Math.sin(t*2.61)*(1-restore))*weight;
  f.nod=weight*(-.39+.77*pulse(t,0,.48,1.37)+.71*pulse(t,2.36,2.74,3.21)
    +.74*pulse(t,4.12,4.54,5.21))+.28*impact-.46*pulse(t,catchTime+.31,catchTime+.83,shift+1.95);
  f.smile=fail?.25:.68;
  for(const [n,s] of sides.entries()){
    const cut=(i===2||i===3)&&!fail?pulse(t,5.64,6.12,6.67):0;
    f.feet[n].z-=.4*cut;f.feet[n].y-=cut*(n?.055:.2);
    // Both feet travel with the pelvis until impact. After contact the
    // ankles remain planted while the knees absorb the remaining impulse.
    const end=v(s*(.202+.071*impact),airborne-.839+.172*float,-.051*float);
    f.feet[n].lerp(end,out).lerp(start[n],restore);
    f.hands[n].lerp(v(s*(.278+.385*float+.082*impact),y+.36*float+.012,.122+impact*.312),out)
      .lerp(grip(4+n),restore);
    f.palm[n]=weight*(-Math.PI+.29);
    f.grip[n]=weight;
    f.shoe[n]=(.23+.42*cut)*(1-out)*reach(n?.18:1.21,n?.88:1.86);
  }
}

export function frame(d:Design,clip:Clip,u:number,walkMetres?:number):Frame{
  const i=d.index,f=base(i),a=tau*u;
  const breath=Math.sin(2*a),wave=Math.sin(a);
  const bro=i===2,kid=i===3,vet=i===4;
  f.hip.x=.021*wave;f.lean=.031+.017*breath;
  f.roll=-.025*wave;f.twist=.073*wave;f.turn=.26*Math.sin(a-.4);
  f.nod=.042*breath;f.swing=wave*.08;
  if(onWall(clip)){
    wallMotion(f,i,clip==='Fall',u);
  }else if(clip==='Walk'){
    const stride=[.313,.287,.335,.324,.301][i];
    const pace=walkMetres===undefined?a*[4,4,4,5,3][i]:tau*walkMetres/(4*stride*d.height);
    const swing=Math.sin(pace),lift=Math.cos(pace);
    f.hip.set(.026*swing,.883+.042*lift*lift,.001);
    f.lean=kid?.164:i===1?.094:.082;
    f.roll=.049*swing;f.twist=.18*swing;
    f.nod=.036*Math.cos(2*pace)+(i===1?.115:0);
    f.turn=-.105*swing+.106*wave;f.swing=.21*swing;
    for(const [n,s] of sides.entries()){
      const air=Math.max(0,lift*s);
      // Near-linear stance keeps the loaded shoe under the same point on
      // the floor. Ease the swing through toe-off and heel strike.
      const stance=Math.asin(.982*s*swing)/Math.asin(.982);
      f.feet[n].set(.105*s,.09+air*(kid?.155:.117),stride*mix(stance,s*swing,air)-.076*air);
      f.shoe[n]=air*(.332-.334*s*swing);
      f.hands[n].set(s*(bro?.354:.262),.878+.113*swing*swing+(kid?.08:0),.118-s*swing*(bro?.334:.29));
      f.palm[n]=s*swing*.51-.16;
    }
  }else if(clip==='Chalk up'){
    const together=pulse(u,.04,.28,.96);
    const rub=ramp(u,.1,.24)*(1-ramp(u,.75,.92));
    const beat=a*[6,4,7,8,5][i],clap=bro?pulse(u,.55,.62,.69):0;
    f.lean=.14*rub;f.nod=.44*rub;f.turn*=1-rub;f.dust=rub+clap;
    for(const [n,s] of sides.entries()){
      f.hands[n].lerp(v(s*(.043+.01*Math.sin(beat)+.12*clap),1.177+s*.048*Math.cos(beat),.381+s*.036*Math.sin(beat)),
        Math.max(together,rub));
      f.palm[n]=-1.28*rub;
    }
  }else if(clip==='Rest'){
    f.hip.set(.018*wave,.562,-.006);
    f.lean=.37+.099*wave;f.nod=-.18-.16*breath;
    f.turn=.35*wave;
    for(const [n,s] of sides.entries()){
      const swing=kid?.142*Math.sin(3*a+s):0;
      f.feet[n].set(.218*s,.09+.03*Math.abs(swing),.437+s*.083+swing);
      f.hands[n].set(s*.154,.69+.016*wave,.419+s*.04);
      f.palm[n]=-1.18;
    }
    if(i===1){
      const prop=pulse(u,.04,.42,.97);
      f.hands[1].lerp(v(.058,1.061,.352),prop);f.palm[1]-=1.81*prop;
      f.turn*=1-prop;
    }else if(vet){
      // Inspect the tape on the fingers.
      const check=pulse(u,.06,.35,.86);
      f.hands[0].lerp(v(-.073,.953,.498),check);
      f.hands[1].lerp(v(.062,.903,.497),check);
      f.palm[0]-=.96*check;f.nod+=.68*check;
    }else if(i===0){
      const read=pulse(u,.22,.52,.79);
      f.turn-=.49*read;f.nod-=.29*read;
      f.hands[0].lerp(v(-.297,1.207,.554),read);
      f.palm[0]-=.79*read;
    }else if(bro){
      const shake=pulse(u,.13,.39,.83);
      f.hands[0].x-=.224*shake;f.hands[0].y+=shake*(.13+.055*Math.sin(9*a));
      f.palm[0]+=shake*(.4+.44*Math.cos(9*a));
    }
  }else if(clip==='Send'){
    const crouch=pulse(u,.032,.123,.213),hop=kid?pulse(u,.163,.239,.331)*.18:0;
    const up=pulse(u,.109,i===1?.38:.26,vet?.66:.83);
    const pump=up*(.5+.5*Math.cos(a*4));
    f.hip.y+=hop-.134*crouch;
    f.lean+=.25*crouch;f.nod+=(vet?.26:.13)*up*Math.sin(a*3);
    f.smile+=up;f.swing=.36*up;
    for(const [n,s] of sides.entries()){
      f.feet[n].y+=hop;
      if(!vet&&(n===0||kid||i===1)){
        f.hands[n].lerp(v(s*(bro?.366:.412),1.856+hop-.166*pump,.177),up);
        f.palm[n]=-2.93*up;f.grip[n]=up;
      }else if(vet&&n===0){
        f.hands[n].lerp(v(-.207,1.28,.427),up);f.grip[n]=up;f.palm[n]=-2.37*up;
      }
    }
  }else{
    f.hip.x+=.021;f.feet[0].z=.094;f.feet[1].z=-.044;
    f.nod-=(i===1?.4:.15)*pulse(u,.13,.51,.83);
    if(i===0||bro||vet){
      f.hands[1].set(.202,.99,.077);
      if(bro)f.hands[0].set(-.238,1.017,.066);
    }
    if(i===1){
      const adjust=pulse(u,.183,.43,.78);
      f.hands[0].lerp(v(-.095,1.555,.216),adjust);
      f.palm[0]-=2.93*adjust;
    }
    if(kid){
      f.hip.y-=.05*(.5+.5*Math.cos(a*4));
      f.swing=.16*breath;
    }
    for(const [n,s] of sides.entries())f.hands[n].add(v(.014*wave,.013*breath,.027*s*wave));
  }
  return f;
}

// A two-bone inverse kinematics solve. Bend toward a pole projected
// perpendicular to the contact ray so the joint retains its preferred side.
export function bend(a:Vector3,b:Vector3,pole:Vector3,upper:number,lower:number,turn=0){
  const ray=b.clone().sub(a),len=Math.max(.0001,ray.length());
  ray.divideScalar(len);
  const offset=clamp((len*len+upper*upper-lower*lower)/(2*len),-upper,upper);
  pole.addScaledVector(ray,-pole.dot(ray));
  if(pole.lengthSq()<1e-9)pole.set(1,0,0).addScaledVector(ray,-ray.x);
  pole.normalize();
  if(turn)pole.applyAxisAngle(ray,turn);
  return a.clone().addScaledVector(ray,offset).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-offset*offset)));
}
