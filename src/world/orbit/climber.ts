import {
  BatchedMesh, CircleGeometry, Group, IcosahedronGeometry, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, ReplaceStencilOp, Vector3, type Raycaster,
} from 'three';
import type { Customer, GameState } from '../../shared/contract';
import { design, guestDesign, type Design } from '../characters/cast';
import { figure } from '../characters/model';
import { release, v } from '../characters/form';
import { matHeight } from './pose';
import { smooth } from '../art';
import { blendPose } from './technique';
import { accessories, seatOffset } from './breaks';
import { watch, type OnWall } from './spectators';
import { hostMotion, visitorPose, type VisitorPose } from './visitor';
import type { Conversation } from './social';
import { attachLine, parkLine, type Bank } from './wall';

const host={...design(0),shirt:'#236155',pants:'#304744'};
const shade=new MeshBasicMaterial({color:'#3a2223',transparent:true,opacity:.24,depthWrite:false});
const solid={stencilWrite:true,stencilRef:1,stencilZPass:ReplaceStencilOp};
const paint=new MeshLambertMaterial({vertexColors:true,flatShading:true,...solid});
const chalk=new MeshBasicMaterial({color:'#fffae8'});
type Mark=(g:Customer,feet:Vector3,head:Vector3)=>void;

// The same joint tree used by the studio drives the room. Upload each
// visitor's coloured shapes once, then only update transforms as they move.
function actor(d:Design,batch:BatchedMesh){
  const rig=figure(d,true);
  const parts:Mesh[]=[];
  let vertices=0;
  rig.root.traverse(o=>{
    if(o instanceof Mesh){
      parts.push(o);
      vertices+=o.geometry.getAttribute('position').count;
    }
  });
  if(batch.unusedVertexCount<vertices)batch.optimize();
  const joints=parts.map(part=>{
    const shape=batch.addGeometry(part.geometry);
    const slot=batch.addInstance(shape);
    return {shape,slot,matrix:part.matrixWorld,harness:part.parent===rig.harness};
  });
  const from=v(),to=v(),position=v();
  let tick=-1,walked=d.seed%13*.11,step=0,seat=0;
  let previous:VisitorPose|undefined,transition:VisitorPose|undefined;
  let started=0;
  let yaw:number|undefined;
  function sample(g:Customer,time:number,dt:number,state:Readonly<GameState>,targets:OnWall[],bank?:Bank,chat?:Conversation){
    const {x,z}=g.position,now=Math.floor(time);
    if(now!==tick){
      const jump=now!==tick+1||tick<0;
      from.copy(to);to.set(x,matHeight(x,z),z);
      if(jump){
        from.copy(to);transition=previous=yaw=undefined;seat=seatOffset(state,g);
      }
      step=to.distanceTo(from);walked+=step;tick=now;
    }
    const t=time-tick;
    position.lerpVectors(from,to,t);
    seat+=(seatOffset(state,g)-seat)*(1-Math.exp(-dt*5*state.speed));
    const p=visitorPose(g,d,time,position,bank,chat,walked-step*(1-t),seat);
    watch(p,g,d,time,targets);
    if(previous&&previous.clip===p.clip&&g.activity==='resting'){
      const look=1-Math.exp(-dt*10*state.speed);
      for(const key of ['turn','nod','twist'] as const){
        p.f[key]=previous.f[key]+(p.f[key]-previous.f[key])*look;
      }
    }
    if(previous&&previous.clip!==p.clip){
      const onWall=previous.f.climbing>0||p.f.climbing>0;
      transition=onWall?undefined:previous;
      started=tick;
    }
    if(transition){
      const sit=p.clip==='Rest'||transition.clip==='Rest';
      const floor=p.technique==='floor'||transition.technique==='floor';
      const blend=smooth((time-started)/(floor?8.8:sit?6.4:2.9));
      if(blend===1)transition=undefined;
      else{
        blendPose(p.f,transition.f,1-blend);
        if(sit){
          p.base.lerp(transition.base,1-blend);
          const lift=Math.sin(Math.PI*blend);
          if(floor)p.base.y+=.34*lift;
          p.f.lean+=.23*lift;
          p.f.hip.z+=.083*lift;
        }
      }
    }
    previous=p;
    return p;
  }
  function draw(p:VisitorPose,blend:number){
    // Take the short way around corners. Wall contacts need an exact facing.
    if(yaw===undefined||p.technique==='training'||((p.f.climbing||p.rope)&&p.technique!=='read')||p.technique==='fist bump')yaw=p.yaw;
    else yaw+=Math.atan2(Math.sin(p.yaw-yaw),Math.cos(p.yaw-yaw))*blend;
    rig.root.rotation.y=yaw;
    rig.root.position.copy(p.base);
    rig.pose(p.clip,p.phase,p.f);
    rig.root.updateMatrixWorld(true);
    for(const j of joints){
      if(j.harness)batch.setVisibleAt(j.slot,p.rope);
      batch.setMatrixAt(j.slot,j.matrix);
    }
    const crown=v(0,.219).applyMatrix4(rig.head.matrixWorld);
    const belt=v(0,.008,.151).applyMatrix4(rig.belt.matrixWorld);
    const brush=p.carry?.item==='brush'?p.carry:undefined;
    const source=brush?.centre?brush.centre.clone().add(v(0,.205,.052).applyQuaternion(brush.rotation!)):
      p.f.hands[Math.max(0,p.chalkHand)];
    const dust=p.f.dust>0?source.clone().applyMatrix4(rig.root.matrixWorld):null;
    return {crown,belt,dust,root:rig.root};
  }
  return {design:d,sample,draw,owns:(slot:number)=>joints.some(j=>j.slot===slot),dispose(){
    for(const j of joints)batch.deleteGeometry(j.shape);
    release(rig.root);
  }};
}

export function crowd(banks:Bank[]){
  const mesh=new Group();
  const byId=new Map(banks.map(bank=>[bank.zone.id,bank]));
  const guests=new Map<number,ReturnType<typeof actor>>();
  // Grow the expensive body buffers only when an expansion fills up.
  let capacity=32;
  const maxGuests=96;
  // Includes the desk host. Reserve space for the largest wardrobe and
  // compact vacated ranges only when another arrival needs the space.
  const bodies=new BatchedMesh(capacity*20,capacity*30000,0,paint);
  bodies.frustumCulled=false;bodies.perObjectFrustumCulled=false;
  bodies.sortObjects=false;bodies.receiveShadow=true;
  const reception=actor(host,bodies);
  const shadows=new InstancedMesh(new CircleGeometry(.5,14).rotateX(-Math.PI/2),shade,maxGuests);
  const powder=new InstancedMesh(new IcosahedronGeometry(.016,0),chalk,maxGuests*10);
  shadows.frustumCulled=powder.frustumCulled=false;
  const props=accessories(maxGuests);
  mesh.add(bodies,shadows,powder,props.batch);
  const matrix=new Matrix4();

  function draw(state:Readonly<GameState>,time:number,dt:number,mark:Mark,chat?:Conversation){
    const {customers}=state;
    if(byId.size!==banks.length)for(const b of banks)byId.set(b.zone.id,b);
    if(customers.length+1>capacity){
      capacity=Math.ceil((customers.length+1)/32)*32;
      bodies.setInstanceCount(capacity*20);
      bodies.setGeometrySize(capacity*30000,0);
    }
    for(const [id,model] of guests){
      const profile=state.profiles[id];
      if(!customers.some(g=>g.id===id)||profile?.look!==model.design.seed||profile.kind!==model.design.role){
        model.dispose();guests.delete(id);
      }
    }
    for(const bank of banks)for(const lane of bank.lanes.values()){
      parkLine(bank,lane);
    }
    shadows.count=powder.count=0;
    const blend=1-Math.exp(-dt*18*state.speed);
    reception.draw(hostMotion(host,time,customers.find(g=>g.activity==='checkingIn')),blend);
    // Solve wall poses first. Anyone watching uses this frame's actual
    // torso positions, regardless of the order the guests checked in.
    const targets:OnWall[]=[];
    const markers:{base:Vector3;crown:Vector3}[]=[];
    for(const climbing of [true,false])for(const [index,g] of customers.entries()){
      if((g.activity==='climbing')!==climbing)continue;
      const bank=byId.get(g.zoneId??'');
      let guest=guests.get(g.id);
      if(!guest){
        guest=actor(guestDesign(state.profiles[g.id]),bodies);
        guests.set(g.id,guest);
      }
      const p=guest.sample(g,time,dt,state,targets,bank,chat);
      const {crown,belt,dust,root}=guest.draw(p,blend);
      if(climbing&&bank)targets.push({g,point:belt.clone().lerp(crown,.48),facing:bank.zone.facing});
      if(p.carry||p.load)props.add(root,p);
      const lane=bank?.lanes.get(g.routeId??'');
      if(bank&&lane&&p.rope)attachLine(bank,lane,belt,g.activity==='climbing');
      if(dust)for(let i=0;i<10;i++){
        const t=(time*.09+i*.372)%1,r=p.f.dust*(1-t);
        matrix.makeScale(r,r,r).setPosition(dust.x+.203*t*Math.cos(i*4),dust.y+.29*t,dust.z+.145*t*Math.sin(i*3));
        powder.setMatrixAt(powder.count++,matrix);
      }
      const {base}=p;
      const size=.738+.187*p.impact;
      const ground=matHeight(base.x,base.z);
      matrix.makeScale(size,1,size*.69).setPosition(base.x,ground+.026,base.z);
      shadows.setMatrixAt(shadows.count++,matrix);
      markers[index]={base,crown};
    }
    // Preserve the original order for hit testing and label placement.
    markers.forEach(({base,crown},i)=>mark(customers[i],base,crown));
    props.finish();
    shadows.instanceMatrix.needsUpdate=powder.instanceMatrix.needsUpdate=true;
  }
  // Only run this precise test when a pointer is on a grade. A visitor's
  // normal padded hit box would also consume the visible parts of the sign.
  function onSign(ray:Raycaster){
    bodies.boundingSphere=null;
    const slot=ray.intersectObject(bodies,false)[0]?.batchId;
    if(slot!==undefined)for(const [id,guest] of guests)if(guest.owns(slot))return id;
    return null;
  }
  return {mesh,draw,onSign};
}
