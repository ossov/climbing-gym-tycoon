import { Group, Vector3 } from 'three';
import type { Route, WallZone } from '../../shared/contract';
import { seeded } from '../art';
import { releaseBatches, Solids } from './solids';

const colours:Record<string,string[]>={
  slab:['#efcf9e','#a9cabc','#68a8a0'], vert:['#648a95','#80a9ad','#406270'],
  cave:['#ed9468','#f5bc72','#da6246'], lead:['#e0ac73','#f7d783','#cb8052'],
  rope:['#e9d3a7','#f9e8c0','#d6b48c'], auto:['#78aaa7','#a3cac2','#47878a'],
};

export interface Lane {
  route:Route;
  mesh:Group;
  holds:Vector3[];
  label:Vector3;
}

// Local +Z is always out of the climbing surface. The two perpendicular
// banks use the same construction, with mirrored lane order along the rope wall.
export function wallBank(w:WallZone){
  const across=w.facing==='+z', sign=across?1:-1;
  const span=across?w.width:w.depth, h=w.height;
  const slope=w.angle==='overhang'?1.32:w.angle==='slab'?-.78:0;
  const angle=Math.atan2(slope,h), height=Math.hypot(h,slope);
  const surface=(y:number)=>.18+Math.max(0,-slope)+slope*y/h;
  const b=new Solids(), palette=colours[w.id];
  for(let i=0;i<4;i++){
    const x=span*((i+.5)/4-.5);
    b.piece('box',palette[i%2],x,h/2,surface(h/2)-.14,span/4-.018,height,.28,angle);
    for(const y of [.34,.72]){
      b.piece('box',palette[2],x,y*h,surface(y*h)+.01,span/4-.02,.038,.025,angle);
    }
  }
  for(const side of [-1,1]){
    const x=side*(span/2-.078);
    b.piece('box','#88482b',x,h/2,surface(h/2)-.11,.155,height+.1,.41,angle);
    b.piece('box','#e19a56',x,h/2,surface(h/2)+.102,.082,height,.035,angle);
  }
  b.box('#593323',0,h+.08,surface(h)-.075,span,.26,.54);
  b.box('#db9052',0,h+.24,surface(h)-.075,span,.09,.58);
  b.box(palette[2],0,.34,surface(.34)+.03,span,.24,.09);
  const mesh=b.build();
  mesh.position.set(w.x-(across?0:w.width/2),0,w.z-(across?w.depth/2:0));
  mesh.rotation.y=across?0:Math.PI/2;
  mesh.updateMatrixWorld();
  const normal=new Vector3(0,0,1).applyQuaternion(mesh.quaternion);
  const title=mesh.localToWorld(new Vector3(0,h+.64,surface(h)));
  const lanes=new Map<string,Lane>();

  function sync(route:Route){
    // A pending reset increments the command revision before the wall is free.
    const revision=route.revision-Number(!!route.pending);
    const old=lanes.get(route.id);
    if(old&&old.mesh.userData.revision===revision&&old.mesh.userData.colour===route.colour
      &&old.mesh.userData.grade===route.grade){
      old.route=route;
      return;
    }
    if(old)releaseBatches(old.mesh);
    const batch=new Solids();
    const rand=seeded(w.id.charCodeAt(0)*957+route.lane*67+revision*128);
    const centre=sign*(route.lane-.5)*span/2;
    const count=Math.round((h-.64)/.4);
    const holds:Vector3[]=[];
    for(let i=0;i<count;i++){
      const y=.53+i*(h-1.05)/(count-1);
      const sway=.28*Math.sin(y*1.58+route.lane*2+revision);
      const x=centre+sway+(i%2?1:-1)*(.22+rand()*.24);
      const z=surface(y)+.086;
      const size=i===count-1?.56:.35+rand()*.16-route.grade*.015;
      const twist=rand()-.5;
      batch.piece('rock',route.colour,x,y,z,size,.25,.345,.27,.2,twist);
      holds.push(mesh.localToWorld(new Vector3(x,y,z)));
    }
    if(w.discipline!=='boulder'){
      const anchor=new Vector3(centre,h-.07,surface(h)+.36);
      batch.rod('#ffe9b9',anchor,new Vector3(centre,.3,surface(.3)+.4),.046);
      batch.piece('rock','#33424b',anchor.x,anchor.y,anchor.z,.32,.42,.27);
    }
    const group=batch.build();
    group.userData={revision,grade:route.grade,colour:route.colour};
    mesh.add(group);
    const label=mesh.localToWorld(new Vector3(centre,.43,surface(.43)+.64));
    lanes.set(route.id,{route,mesh:group,holds,label});
  }
  return {mesh,normal,title,lanes,sync,zone:w};
}

export type Bank=ReturnType<typeof wallBank>;

// Orthographic rays are parallel. A negative facing value means this bank
// backs onto the camera, so cut away its panels, ropes and holds together.
export function visibleFrom(normal:Vector3,towardEye:Vector3) {
  return normal.dot(towardEye)>.045*Math.hypot(towardEye.x,towardEye.z);
}
