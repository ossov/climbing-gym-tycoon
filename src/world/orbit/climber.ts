import {
  CircleGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3,
} from 'three';
import type { Customer, GameState } from '../../shared/contract';
import { appearance, makeLook } from '../characters/style';
import { Actors } from './actors';
import { hostPose, matHeight, poseFor } from './pose';
import { attachLine, parkLine, type Bank } from './wall';

const host=makeLook('Regular',42064);
const floorShadow=new CircleGeometry(.5,14).rotateX(-Math.PI/2);
const shade=new MeshBasicMaterial({color:'#3a2223',transparent:true,opacity:.24,depthWrite:false});
type Mark=(g:Customer,feet:Vector3,head:Vector3)=>void;

export function crowd(banks:Bank[]){
  const mesh=new Group();
  const positions=new Map<number,Vector3>();
  let capacity=32;
  let bodies=new Actors(capacity),shadows=new InstancedMesh(floorShadow,shade,capacity);
  const m=new Matrix4();
  function attach(){
    shadows.frustumCulled=false;
    mesh.add(bodies.mesh,shadows);
  }
  attach();

  function draw(state:Readonly<GameState>,time:number,dt:number,mark:Mark){
    const {customers}=state;
    // Banks are added as rooms open.
    const byId=new Map(banks.map(bank=>[bank.zone.id,bank]));
    if(customers.length+1>capacity){
      mesh.traverse(o=>{if(o instanceof InstancedMesh)o.dispose()});
      mesh.clear();
      capacity=(customers.length+1)*2;
      bodies=new Actors(capacity);
      shadows=new InstancedMesh(floorShadow,shade,capacity);
      attach();
    }
    for(const bank of banks)for(const lane of bank.lanes.values()){
      parkLine(bank,lane);
    }
    bodies.begin();
    shadows.count=0;
    bodies.draw(host,hostPose(time),time,true);
    const blend=state.speed?1-Math.exp(-dt*21):1;
    for(const g of customers){
      const bank=byId.get(g.zoneId??'');
      const l=appearance(state.profiles[g.id]);
      const {x,z}=g.position;
      const next=new Vector3(x,matHeight(x,z),z);
      const pos=positions.get(g.id)??next;
      pos.lerp(next,blend);
      positions.set(g.id,pos);
      const pose=poseFor(g,l,time,pos,bank);
      const {crown,belt}=bodies.draw(l,pose,time);
      const lane=bank?.lanes.get(g.routeId??'');
      if(bank&&lane&&pose.rope)attachLine(bank,lane,belt,g.activity==='climbing');
      const base=pose.base;
      const size=.79+.15*pose.impact;
      const ground=matHeight(base.x,base.z);
      m.makeScale(size,1,size*.69).setPosition(base.x,ground+.026,base.z);
      shadows.setMatrixAt(shadows.count++,m);
      mark(g,base,crown);
    }
    for(const id of positions.keys())if(!customers.some(g=>g.id===id))positions.delete(id);
    bodies.finish();
    shadows.instanceMatrix.needsUpdate=true;
  }
  return {mesh,draw};
}
