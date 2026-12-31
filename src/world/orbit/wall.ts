import { wallFade } from './fade';
import { BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial, Euler, Group, MeshBasicMaterial, Vector3 } from 'three';
import type { Route, WallZone } from '../../shared/contract';
import { holdType, type HoldId } from '../../shared/holds';
import { seeded, tint } from '../art';
import { releaseBatches, Solids } from './solids';

const colours:Record<string,string[]>={
  slab:['#f4d5ac','#c2d7c3','#80b3a5'], vert:['#7fa3aa','#a0baba','#527b86'],
  cave:['#e78c63','#edac78','#bf5546'], lead:['#d8a478','#f3ca86','#b37b50'],
  garden:['#8fae8b','#b3c79d','#5d8466'], kids:['#f3c66b','#f9dc97','#e08a55'],
  comp:['#e9e6dc','#f6f3ea','#3f5a78'],
  rope:['#eed6ad','#f7e3bb','#c6916a'], auto:['#6b9d9e','#90b8b0','#46747e'],
};

const lean=new Euler(), offset=new Vector3();
/** Bolt one hold from the catalogue onto a wall leaning at `angle`. */
export function holdPieces(batch:Solids,id:HoldId,colour:string,x:number,y:number,z:number,size:number,angle=0,twist=0){
  for(const {shape,at,size:[w,h,d],shade=0} of holdType(id).parts){
    offset.set(...at).multiplyScalar(size).applyEuler(lean.set(angle,0,twist,'YXZ'));
    const paint=shade?tint(colour,shade):colour;
    const px=x+offset.x,py=y+offset.y,pz=z+offset.z;
    // Discs and pyramids are modelled standing up, so tip them out of the wall.
    if(shape==='disc')batch.piece('post',paint,px,py,pz,w*size,d*size,h*size,angle+Math.PI/2);
    else if(shape==='wedge')batch.piece('wedge',paint,px,py,pz,w*size,d*size,h*size,angle+Math.PI/2);
    else batch.piece(shape,paint,px,py,pz,w*size,h*size,d*size,angle,0,twist);
  }
  if(!holdType(id).big){
    const front=Math.max(...holdType(id).parts.map(p=>p.at[2]+p.size[2]/2))*size;
    batch.piece('box',tint(colour,-86),x,y,z+front,.055,.055,.03,angle,0,twist);
  }
}

export interface Lane {
  route:Route;
  mesh:Group;
  holds:Vector3[];
  label:Vector3;
  anchor:Vector3;
  foot:Vector3;
  belay?:Mesh;
}

// Local +Z is always out of the climbing surface. The two perpendicular
// banks use the same construction, with mirrored lane order along the rope wall.
export function wallBank(w:WallZone){
  const across=w.facing==='+z', sign=across?1:-1;
  const turned=w.turn!==undefined, lanesWide=w.spots.length;
  const span=turned||across?w.width:w.depth, h=w.height;
  const slope=w.angle==='overhang'?1.32:w.angle==='slab'?-.78:0;
  const angle=Math.atan2(slope,h), height=Math.hypot(h,slope);
  const surface=(y:number)=>.18+Math.max(0,-slope)+slope*y/h;
  const b=new Solids(), lights=new Solids();
  const comp=w.style==='comp';
  const palette=colours[w.id]??colours[w.id.split('-')[0]]??colours[{slab:'slab',vertical:'vert',overhang:'cave'}[w.angle]];
  const panels=new Solids();
  for(let i=0;i<3;i++){
    const x=span*(i-1)*.33;
    b.box('#353b3c',x,h+.04,surface(h)+.243,.78,.15,.35);
    lights.box('#fff3c2',x,h-.038,surface(h)+.28,.66,.046,.274);
  }
  for(let i=0;i<4;i++){
    const x=span*((i+.5)/4-.5);
    panels.piece('box',palette[0],x,h/2,surface(h/2)-.14,span/4-.014,height,.28,angle);
    // Perforated plywood, horizontal joints and contrasting panel edges.
    for(let u=-1;u<=1;u++)for(let y=.4;y<h-.1;y+=.404){
      b.piece('box',tint(palette[0],-64),x+span*u/12,y,surface(y)+.015,.038,.038,.02,angle);
    }
    for(const y of [.34,.72]){
      b.piece('box',tint(palette[0],-32),x,y*h,surface(y*h)+.017,span/4-.02,.018,.025,angle);
    }
  }
  for(const side of [-1,1]){
    const x=side*(span/2-.078);
    b.piece('box','#88482b',x,h/2,surface(h/2)-.11,.155,height+.1,.41,angle);
    b.piece('box','#e19a56',x,h/2,surface(h/2)+.102,.082,height,.035,angle);
  }
  b.box('#593323',0,h+.08,surface(h)-.075,span,.26,.54);
  b.box('#9b643f',0,h+.24,surface(h)-.075,span,.066,.58);
  b.box(palette[2],0,.34,surface(.34)+.03,span,.24,.09);
  const cave=w.angle==='overhang';
  const bump=surface(h*.605);
  if(comp){
    // Large volumes in the open wall beside the routes, some with a round macro on top.
    const lanes=w.spots.map((_,n)=>((n+.5)/lanesWide-.5)*span);
    const places=[-.5,.5,...(lanesWide>1?[0]:[])].map(p=>p*(span-1.5));
    const paint=['#3f5a78','#e4603f','#f0b840'];
    places.forEach((x,n)=>{
      if(lanes.some(lane=>Math.abs(lane-x)<1))return;
      for(const [level,scale] of [[.24+n*.06,1.5],[.62+n*.08,1.25]]){
        const y=h*level,colour=paint[(n+Number(level>.5)+w.id.charCodeAt(w.id.length-1))%3];
        b.piece('wedge',colour,x,y,surface(y)+.2,scale,.5,scale,angle+Math.PI/2,0,.6*n);
        b.piece('dome',tint(colour,50),x+.1,y+.12,surface(y)+.3,scale*.36,scale*.36,.4,angle);
      }
    });
  }else{
  b.piece('wedge',cave?'#723e41':w.id==='vert'?'#ebb179':'#385365',0,h*.606,bump+.187,
    span*.369,.453,h*.345,angle+Math.PI/2,0,.23);
  b.piece('wedge',w.id==='auto'?'#ffbc68':'#f1e7c8',sign*(cave?-.226:.247)*span,h*.322,surface(h*.322)+.131,
    span*.282,.322,h*.235,angle+Math.PI/2,0,-.45);
  }
  const trim=seeded(w.id.charCodeAt(0)*128);
  if(!comp)for(let i=0;i<11;i++){
    const y=h*(.08+.82*trim());
    b.piece('rock',i%2?'#f0e5c9':'#2e5057',span*(trim()-.5)*.149,y,surface(y)+.077,.161,.116,.174,.016,0,trim());
  }
  // Bevels and the exposed cheek behind the overhang have actual depth.
  if(slope!==0)for(const s of [-1,1]){
    const x=s*(span/2-.165);
    b.rod('#673f2d',new Vector3(x,.24,.025),new Vector3(x,h,.025),.156);
    for(let i=1;i<=4;i++){
      const y=h*i/4;
      b.rod('#ad6b37',new Vector3(x,y,.025),new Vector3(x,y,surface(y)-.04),.14);
    }
  }
  b.box('#b77b4e',0,.23,surface(.23),span,.082,.21);
  // Cap the overhangs with timber like the original plywood banks.
  if(slope>0){
    b.box('#724333',0,h+.019,surface(h)*.5,span,.158,surface(h));
  }
  const mesh=b.build();
  if(slope!==0){
    const cheeks=new BufferGeometry();
    const sides:number[]=[];
    for(const side of [-1,1]){
      const x=side*(span*.5-.083);
      sides.push(x,0,0, x,h,0, x,h,surface(h)-.089,
                 x,0,0, x,h,surface(h)-.089, x,0,surface(0)-.089);
    }
    cheeks.setAttribute('position',new Float32BufferAttribute(sides,3));
    cheeks.computeVertexNormals();
    const cap=new Mesh(cheeks,new MeshLambertMaterial({color:'#80503c',side:DoubleSide}));
    cap.receiveShadow=true;
    mesh.add(cap);
  }
  // Backing is drawn after the hardware. From the interior the depth
  // buffer preserves the grips. From the exterior it tints them gently.
  const backing=panels.build();
  backing.children.forEach(p=>p.renderOrder=3);
  mesh.add(backing);
  // Painted facets follow the plane's actual slope and the original palette.
  const xyz:number[]=[],rgb:number[]=[];
  function patch(colour:string,...points:number[][]){
    const c=new Color(colour);
    for(let i=2;i<points.length;i++)for(const [u,y] of [points[0],points[i-1],points[i]]){
      xyz.push(sign*(u-.5)*span,h*y,surface(h*y)+.009);
      rgb.push(c.r,c.g,c.b);
    }
  }
  if(comp){
    patch(palette[1],[0,.5],[.46,1],[0,1]);
    patch(palette[2],[.62,.04],[1,.04],[1,.3]);
    patch('#e4603f',[.5,.04],[.6,.04],[1,.33],[1,.4]);
  }else if(w.angle==='slab'){
    patch(palette[1],[0,.04],[.7,.04],[.35,.49],[0,.72]);
    patch(palette[2],[.57,.04],[1,.04],[1,.82]);
    patch('#ffefcd',[.24,.57],[.6,.04],[.68,.04]);
  }else if(cave){
    patch(palette[1],[0,1],[.56,1],[.32,.46],[0,.3]);
    patch(palette[2],[1,1],[.95,1],[.42,.34],[1,.22]);
  }else{
    patch(palette[1],[.1,1],[.68,1],[.46,.58],[.27,.41]);
    patch(palette[2],[.52,.04],[1,.04],[1,.73],[.85,.52]);
    patch(tint(palette[0],24),[0,.78],[.24,.51],[0,.15]);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  const motif=new Mesh(geo,new MeshLambertMaterial({side:DoubleSide,vertexColors:true}));
  motif.receiveShadow=true;
  motif.renderOrder=2;
  mesh.add(motif);
  mesh.add(lights.build(new MeshBasicMaterial()));
  if(turned)mesh.position.set(w.x,0,w.z);
  else mesh.position.set(w.x-(across?0:w.width/2),0,w.z-(across?w.depth/2:0));
  mesh.rotation.y=w.turn??(across?0:Math.PI/2);
  mesh.updateMatrixWorld();
  const normal=new Vector3(0,0,1).applyQuaternion(mesh.quaternion);
  const lanes=new Map<string,Lane>();
  const fade=wallFade({mesh,normal});

  function sync(route:Route){
    // A pending reset increments the command revision before the wall is free.
    const revision=route.revision-Number(!!route.pending);
    const old=lanes.get(route.id);
    if(old&&old.mesh.userData.revision===revision&&old.mesh.userData.colour===route.colour
      &&old.mesh.userData.grade===route.grade&&old.mesh.userData.holds===route.holds){
      old.route=route;
      return false;
    }
    if(old){
      fade.unbind(old.mesh);
      releaseBatches(old.mesh);
    }
    const batch=new Solids();
    const rand=seeded(w.id.charCodeAt(0)*957+route.lane*67+revision*128+(turned?w.id.charCodeAt(w.id.length-1)*31:0));
    const centre=sign*((route.lane+.5)/lanesWide-.5)*span;
    const {big,parts}=holdType(route.holds);
    const holds:Vector3[]=[];
    const place=(x:number,y:number,size:number,twist:number)=>
      holdPieces(batch,route.holds,route.colour,x,y,surface(y),size,angle,twist);
    const grip=(x:number,y:number,out:number)=>holds.push(mesh.localToWorld(new Vector3(x,y,surface(y)+out)));
    const startTag=(x:number,y:number)=>batch.piece('box',route.colour,x,y,surface(y)+.043,.163,.052,.058,angle);
    if(big){
      // Few large pieces, swinging from side to side. Each gives two places to
      // hold, so climbers can still move one hand or foot at a time.
      const count=Math.max(5,Math.round((h-.9)/.72));
      const depth=Math.max(...parts.map(p=>p.at[2]+p.size[2]/2));
      for(let i=0;i<count;i++){
        const side=i%2?1:-1,last=i===count-1;
        const size=.78+rand()*.2;
        const y=.62+i*(h-1.15)/(count-1),x=centre+side*(.27+rand()*.1);
        place(x,y,size,(rand()-.5)*.5);
        for(const s of [-1,1])grip(x+s*side*-.17*size,y+s*.2*size,depth*size*.62);
        if(i===1||last)startTag(x,y-size*.62);
      }
    }else{
      const count=Math.round((h-.64)/.371);
      for(let i=0;i<count;i++){
        const y=.53+i*(h-1.05)/(count-1),last=i===count-1;
        const sway=.24*Math.sin(y*1.58+route.lane*2+revision);
        const x=centre+sway+(i%2?1:-1)*(.224+rand()*.191);
        place(x,y,last?.56:.37+rand()*.12,(rand()-.5)*.6);
        grip(x,y,.086);
        if(i===4||i===5||last)startTag(x,y-.23);
      }
    }
    const anchor=new Vector3(centre,h-.07,surface(h)+.36);
    if(w.discipline!=='boulder'){
      batch.piece('post','#273c47',anchor.x,anchor.y,anchor.z,.34,.18,.34,Math.PI/2);
      batch.piece('post','#ed9957',anchor.x,anchor.y,anchor.z+.087,.16,.09,.16,Math.PI/2);
      if(w.discipline==='lead')for(let i=1;i<=6;i++){
        const y=h*i/7,z=surface(y)+.13;
        batch.rod('#253a39',new Vector3(centre,y,z),new Vector3(centre+.07,y-.27,z+.05),.068);
        batch.piece('globe','#efb343',centre+.07,y-.29,z+.079,.088,.166,.119);
      }
      if(w.discipline==='topRope')batch.rod('#ec733e',anchor,new Vector3(centre-.18,.27,surface(.27)+.44),.04);
      if(w.discipline==='autobelay')batch.box('#1b4c49',centre,h-.265,anchor.z-.061,.31,.47,.262);
    }
    const group=batch.build();
    group.userData={revision,grade:route.grade,colour:route.colour,holds:route.holds};
    mesh.add(group);
    const label=mesh.localToWorld(new Vector3(centre,.465,surface(.465)+.21));
    let belay:Mesh|undefined;
    if(w.discipline!=='boulder'){
      belay=new Mesh(lineGeometry,lineMaterial);
      belay.scale.y=0;
      group.add(belay);
    }
    fade.bind(group);
    const foot=mesh.localToWorld(new Vector3(centre,.3,surface(.3)+.4));
    const lane={route,belay,mesh:group,holds,label,foot,anchor:mesh.localToWorld(anchor)};
    lanes.set(route.id,lane);
    parkLine({mesh,zone:w},lane);
    return true;
  }
  return {mesh,fade,normal,lanes,sync,zone:w,slope:slope/h,surface,span};
}

export type Bank=ReturnType<typeof wallBank>;

/** Whether a solid wall stands between a point and the viewer, who is in direction `toward`. */
export function behindWall(banks:Bank[],point:Vector3,toward:Vector3){
  return banks.some(({fade,normal,mesh,span,zone})=>{
    if(!fade.interactive)return false;
    const distance=mesh.position.clone().sub(point).dot(normal)/toward.dot(normal);
    if(!(distance>.05))return false;
    const crossing=mesh.worldToLocal(point.clone().addScaledVector(toward,distance));
    return Math.abs(crossing.x)<span/2&&crossing.y>0&&crossing.y<zone.height;
  });
}

const lineGeometry=new CylinderGeometry(.023,.023,1,7);
const lineMaterial=new MeshLambertMaterial({color:'#ffc559'});
const up=new Vector3(0,1,0);

type RopeWall=Pick<Bank,'mesh'|'zone'>;
function stretch(bank:RopeWall,rope:Mesh,from:Vector3,to:Vector3){
  const a=bank.mesh.worldToLocal(from.clone());
  const b=bank.mesh.worldToLocal(to.clone());
  rope.position.lerpVectors(a,b,.5);
  rope.scale.y=a.distanceTo(b);
  rope.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
}

// Each lane has one climber's rope. It belongs to the route, not to the opaque
// body batches. Nobody on it: it hangs to the floor, or is pulled down on lead.
export function parkLine(bank:RopeWall,lane:Lane){
  if(!lane.belay)return;
  if(bank.zone.discipline==='lead')lane.belay.scale.y=0;
  else stretch(bank,lane.belay,lane.anchor,lane.foot);
}

// Autobelays and top ropes run from the anchor down to the climber, so they
// shorten on the way up. A leader trails the rope from the floor until lowered.
export function attachLine(bank:RopeWall,lane:Lane,belt:Vector3,ascending:boolean){
  if(!lane.belay)return;
  const from=bank.zone.discipline==='lead'&&ascending?lane.foot:lane.anchor;
  stretch(bank,lane.belay,from,belt);
}
