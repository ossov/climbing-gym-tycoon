import { Group, Vector3 } from 'three';
import { smooth } from '../art';
import type { Design } from './cast';
import { sculptHead } from './faces';
import { Form, tau, v } from './form';
import { dress, limbs } from './kit';
import { bend, frame, shoeAngle, sides, type Clip } from './motion';

const down=v(0,-1);
function point(part:Form,a:Vector3,b:Vector3,normal:number){
  part.position.copy(a);
  const dir=b.clone().sub(a);
  part.scale.y=dir.length()/normal;
  part.quaternion.setFromUnitVectors(down,dir.normalize());
}
export function figure(d:Design,gym=false){
  const root=new Group();
  const {trunk,belt}=dress(d);
  const {head,eyes,plume,smile}=sculptHead(d);
  const parts=sides.map(s=>limbs(d,s));
  head.scale.multiplyScalar(d.index===3?1.065:d.index===2?.98:1);
  root.scale.setScalar(d.height);
  root.add(trunk,belt,head);
  for(const side of parts)root.add(...Object.values(side));
  const harness=belt.joint();
  if(gym){
    harness.rings('#252d34',[[.003,.196,.15],[.054,.195,.15]]);
    for(const s of sides)harness.bar('#ef843e',v(.025*s,.027,.152),v(.14*s,-.122,.101),.043);
    harness.box('#ffe476',0,.012,.151,.081,.052,.024);
    harness.bake();harness.visible=false;
  }
  const dust=Array.from({length:gym?0:17},()=>{
    const mote=new Form();mote.ball('#fffbec',0,0,0,.009,.009,.009,0,0,0,true);mote.bake();root.add(mote);return mote;
  });
  function pose(clip:Clip,u:number,f=frame(d,clip,u)){
    const {hip,climbing,feet,hands}=f;
    const bro=d.index===2;
    trunk.rotation.set(f.lean,f.twist,f.roll,'YXZ');
    belt.rotation.set(0,f.twist*.55,.5*f.roll);
    const rel=(x:number,y:number,z:number)=>v(x,y,z).applyQuaternion(trunk.quaternion);
    // Respect the planted feet and grips by moving the body to meet them.
    if(climbing){
      for(let iter=0;iter<6;iter++){
        for(const [n,s] of sides.entries()){
          for(const arm of [false,true]){
            const start=arm?rel(.19*d.build*s,.465,0):v(.091*s).applyQuaternion(belt.quaternion);
            const delta=(arm?hands:feet)[n].clone().sub(hip).sub(start);
            const limit=arm?.568:.842;
            const planted=arm?1:1-f.flag[n];
            if(delta.length()>limit)hip.addScaledVector(delta,planted*climbing*(1-limit/delta.length()));
          }
        }
      }
    }
    trunk.position.copy(hip);belt.position.copy(hip);
    head.position.copy(hip).add(rel(0,.715,.019));
    head.rotation.set(f.nod+f.lean*.42,f.twist*.68+f.turn,.67*f.roll,'YXZ');
    const t=u*tau;
    const blink=smooth((Math.cos(t-1.03-d.index*.7)-.996)*275);
    eyes.scale.y=1-.96*blink;
    smile.scale.set(.88+.22*f.smile,.28+.79*f.smile,1);
    plume.rotation.set(.059*Math.cos(2*t)+f.swing,.5*f.swing,-.93*f.swing);
    parts.forEach(({thigh,calf,shoe,upper,fore,hand},n)=>{
      const s=sides[n];
      const socket=v(s*.091).applyQuaternion(belt.quaternion).add(hip);
      if(f.flag[n]>0){
        // Extend the free leg in the plane of the wall. Do this after
        // solving the loaded joints so the balancing leg stays long.
        const dz=feet[n].z-socket.z;
        const length=Math.sqrt(Math.max(0,.856**2-dz**2));
        const free=socket.clone().add(v(s,-.69,0).setLength(length));
        free.z=feet[n].z;
        feet[n].lerp(free,f.flag[n]);
      }
      const shoulder=hip.clone().add(rel(s*.19*d.build,.465,0));
      // Turn the loaded knee toward the other leg. Project the inward
      // target onto the bend plane, then take the wall-facing arc on
      // either side. A fixed angle let the shin fold behind the pelvis.
      const drop=f.drop[n];
      const floor=clip==='Rest'?smooth((.46-hip.y)/.31):0;
      const pole=v(s*(.25+climbing*1.62+.78*floor),.03+.284*floor,1-.85*floor);
      let turn=0;
      if(drop>0){
        const axis=feet[n].clone().sub(socket).normalize();
        const inward=v(-s,-1.14,.36).projectOnPlane(axis).normalize();
        const outside=pole.clone().projectOnPlane(axis).normalize();
        const angle=Math.atan2(axis.dot(outside.clone().cross(inward)),outside.dot(inward));
        turn=(s*angle<0?angle+s*tau:angle)*drop;
      }
      const knee=bend(socket,feet[n],pole,.43,.43,turn);
      const close=clip==='Idle'&&!climbing&&((n===1&&(d.index===0||d.index===4))||bro);
      const elbowPole=clip==='Walk'?v(s*.38,-.23,-1):
        v(s*(close?1.2:.37+climbing*.72),-.78,-.83+climbing*.53);
      const elbow=bend(shoulder,hands[n],elbowPole,.305,.275);
      point(thigh,socket,knee,.43);point(calf,knee,feet[n],.43);
      point(upper,shoulder,elbow,.305);point(fore,elbow,hands[n],.275);
      hand.position.copy(hands[n]);
      hand.rotation.set(f.palm[n],-.22*s,-s*.07);
      hand.scale.y=1-.23*f.grip[n];
      shoe.position.copy(feet[n]);
      shoe.rotation.copy(shoeAngle(s,f.shoe[n],climbing,drop));
    });
    for(const [k,mote] of dust.entries()){
      mote.visible=f.dust>.01;
      if(mote.visible){
        const h=(k*.617+u*3)%1;
        mote.position.set(.23*h*Math.sin(k*7),1.198+.31*h,.38+Math.cos(k*4)*.13*h);
        mote.scale.setScalar(f.dust*(1-h)*1.6);
      }
    }
    return f;
  }
  pose('Idle',0);
  return {root,pose,head,belt,harness,parts};
}
