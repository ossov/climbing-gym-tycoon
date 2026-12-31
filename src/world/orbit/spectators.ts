import { Euler, Quaternion, type Vector3 } from 'three';
import type { Customer } from '../../shared/contract';
import { clamp, mix, smooth } from '../art';
import type { Design } from '../characters/cast';
import { v } from '../characters/form';
import { sides } from '../characters/motion';
import type { VisitorPose } from './visitor';

export interface OnWall {g:Customer; point:Vector3; facing:'+x'|'+z'}

// Solve both wrists from one handset. Local -Z is the screen, +Z the lens.
// Roll just the handset for video so the hands still cup the bottom corners.
export function holdPhone(p:VisitorPose,lift:number,seconds:number,filmPitch?:number){
  const f=p.f,video=filmPitch!==undefined;
  const tilt=mix(.83,filmPitch??.47,lift);
  const rotate=new Quaternion().setFromEuler(new Euler(tilt,0,video?Math.PI/2:0));
  const swipe=(seconds%1.76)/1.76;
  const stroke=video?0:smooth((swipe-.24)*6)*(1-smooth((swipe-.41)*3.8));
  const height=video?.56:.363+.005*Math.sin(seconds*2.4);
  const centre=v(0,f.hip.y+mix(.126,height,lift),mix(.353,video?.475:.451,lift));
  const pitch=video?-.09+filmPitch*.52:.6;
  f.lean=mix(f.lean,video?.036:.189,lift);
  f.nod=mix(f.nod,pitch,lift);
  f.turn*=1-lift;f.roll*=1-lift;f.twist*=1-lift;f.dust=0;
  const grip=new Quaternion().setFromAxisAngle(v(1),tilt);
  for(const [i,s] of sides.entries()){
    const scroll=i===0?stroke:0;
    const wrist=v(s*(video?.112:.073),-.067+scroll*.019,-.053)
      .applyQuaternion(grip).add(centre);
    f.hands[i].lerp(wrist,lift);
    f.palm[i]=mix(f.palm[i],-2.49+tilt*.64-.2*scroll,lift);
    f.grip[i]=lift*(.78-.34*scroll);
  }
  // Keep the phone in the hands on the way to/from the lap, too.
  centre.lerp(f.hands[0].clone().lerp(f.hands[1],.5),1-lift);
  p.carry={item:'phone',centre,rotation:rotate,size:smooth(lift*2.7),angle:tilt};
  p.technique=video?'film':'phone';
}

// Pick by lane centre, independent of how far the climber is reaching.
// That keeps spectators from switching targets on every lateral move.
export function watch(p:VisitorPose,g:Customer,d:Design,time:number,targets:OnWall[]){
  const bench=p.clip==='Rest'&&(g.zoneId==='rail'||g.zoneId==='gallery');
  const side=g.sideline?.role==='watch'?g.sideline:undefined;
  if(g.activity!=='resting'||!(bench||side||g.waiting)||p.carry||
      p.technique==='talk'||p.technique==='listen'||p.technique==='fist bump')return;
  let nearest:OnWall|undefined,best=Infinity;
  for(const target of targets){
    if(side&&target.g.id!==side.partner)continue;
    if(g.waiting&&target.g.routeId!==g.waiting.route)continue;
    if(bench&&target.facing!==(g.zoneId==='rail'?'+x':'+z'))continue;
    const dx=target.g.destination.x-p.base.x,dz=target.g.destination.z-p.base.z;
    const dist=dx*dx+dz*dz;
    if(dist<best){best=dist;nearest=target}
  }
  if(!nearest)return;
  const {point}=nearest;
  const dx=point.x-p.base.x,dz=point.z-p.base.z;
  const eye=p.base.y+(p.f.hip.y+.7)*d.height;
  const distance=Math.hypot(dx,dz);
  const pitch=-Math.atan2(point.y-eye,distance);
  const yaw=Math.atan2(dx,dz)-p.yaw;
  const delta=clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-1.18,1.18);
  const torso=side?.82:bench?.18:.46;
  p.f.twist=torso*delta;
  p.f.turn=delta-.68*p.f.twist;
  p.f.nod=clamp(pitch-.42*p.f.lean,-.91,.24);
  if(side?.filming){
    const elapsed=g.duration-g.ticksLeft+time%1;
    const lift=smooth(elapsed/5)*smooth((nearest.g.ticksLeft-time%1)/4);
    if(lift>0){
      p.yaw+=delta*lift;
      holdPhone(p,lift,elapsed*.1,clamp(-Math.atan2(point.y-eye+.14,distance-.42),-.82,.25));
    }
  }
}
