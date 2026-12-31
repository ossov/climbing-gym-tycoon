import {
  BoxGeometry, Group, IcosahedronGeometry, Mesh, MeshLambertMaterial, Vector3,
} from 'three';
import type { Customer, Profile } from '../../shared/contract';
import { clamp, smooth } from '../art';
import { appearance } from '../people';
import type { Bank } from './wall';

const box=new BoxGeometry(), rounded=new IcosahedronGeometry(.5,1);
const up=new Vector3(0,1,0);

// One reusable articulated model for camera review. The simulation still owns
// every visitor. Only the profile in view gets a mesh during this stage.
export function mannequin(){
  const mesh=new Group();
  const material=()=>new MeshLambertMaterial({flatShading:true});
  const skin=material(),hair=material(),jersey=material(),pants=material();
  const rubber=material(),accent=material();
  rubber.color.set('#22333c');
  accent.color.set('#ffb526');
  function part(paint:MeshLambertMaterial,x:number,y:number,z:number,w:number,h:number,d:number,round=false){
    const m=new Mesh(round?rounded:box,paint);
    m.scale.set(w,h,d);
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    mesh.add(m);
    return m;
  }
  const shirt=part(jersey,0,1.29,0,.49,.61,.32);
  part(pants,0,.962,0,.44,.23,.31);
  part(skin,0,1.813,.025,.42,.52,.439,true);
  part(hair,0,1.96,-.036,.47,.32,.478,true);
  part(hair,0,1.815,-.112,.44,.34,.255,true);
  part(accent,0,1.014,-.227,.225,.236,.18);
  part(rubber,0,1.116,-.227,.244,.06,.197);
  const limbs=[-1,1].map(side=>{
    part(rubber,.085*side,1.827,.22,.036,.046,.026);
    part(skin,side*.194,1.79,0,.094,.134,.1,true);
    return {
      side, sleeve:part(jersey,0,0,0,.196,1,.21),arm:part(skin,0,0,0,.145,1,.15),
      thigh:part(pants,0,0,0,.221,1,.245),shin:part(pants,0,0,0,.178,1,.204),
      shoe:part(rubber,0,0,0,.204,.151,.35),hand:part(skin,0,0,0,.17,.2,.16,true)
    };
  });
  let shown:Profile|undefined;
  const head=new Vector3(), feet=new Vector3();
  function segment(piece:Mesh,a:Vector3,b:Vector3) {
    piece.position.lerpVectors(a,b,.5);
    piece.scale.y=a.distanceTo(b)+.063;
    piece.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
  }
  function pose(person:Customer,profile:Profile,time:number,bank?:Bank){
    if(shown!==profile){
      const look=appearance(profile);
      skin.color.set(look.skin); hair.color.set(look.hair);
      jersey.color.set(look.shirt); pants.color.set(look.pants);
      shirt.scale.x=.49*look.build;
      mesh.scale.setScalar(look.scale);
      shown=profile;
    }
    const {direction,position,activity}=person;
    const walk=activity==='walking';
    const lane=bank?.lanes.get(person.routeId??'');
    const onWall=lane && (activity==='climbing'||activity==='landing'||activity==='celebrating');
    const f=clamp(1-(person.ticksLeft-time%1)/Math.max(1,person.duration));
    const step=walk?Math.sin(time*.6+person.id):0;
    const mat=position.x<-7.35&&position.z<7.7 || position.z<-4.38&&position.x<10.8;
    mesh.position.set(position.x,(mat?.21:0)+.042*Math.abs(step),position.z);
    mesh.rotation.y=Math.atan2(direction.x,direction.z);
    let reach=0;
    if(onWall&&bank){
      const fraction=(person.completes?1:.61)*(activity==='climbing'?f:1);
      const travel=fraction*(lane.holds.length-5);
      const i=Math.floor(travel);
      const anchor=lane.holds[i].clone().lerp(lane.holds[i+1],travel-i);
      anchor.addScaledVector(bank.normal,.44);
      anchor.y-=.09;
      const weight=activity==='climbing'?smooth(f*10):1-smooth(f*1.33);
      mesh.position.lerp(anchor,weight);
      mesh.rotation.y=bank.mesh.rotation.y+Math.PI;
      reach=weight;
    }
    for(const {side,sleeve,arm,thigh,shin,shoe,hand} of limbs){
      const swing=step*side, pull=reach*(.5+side*.5*Math.sin(time*.41));
      const shoulder=new Vector3(.259*side,1.49,0);
      const elbow=new Vector3(.344*side,1.192+reach*.53+pull*.11,-swing*.18+.07);
      hand.position.set(side*(.32+.08*reach),.94+reach*.875+pull*.35,.139-swing*.32+reach*.29);
      const leg=new Vector3(.119*side,.922,0);
      const knee=new Vector3(side*(.127+reach*.22),.509+.23*pull,.07+swing*.195+reach*.17);
      shoe.position.set(side*(.138+reach*.14),.079+Math.max(0,swing)*.09+pull*.36,.05+swing*.339+reach*.29);
      segment(sleeve,shoulder,elbow);segment(arm,elbow,hand.position);
      segment(thigh,leg,knee);segment(shin,knee,shoe.position);
    }
    feet.copy(mesh.position);
    head.copy(feet); head.y+=2.18*mesh.scale.y;
  }
  return {mesh,pose,head,feet};
}
