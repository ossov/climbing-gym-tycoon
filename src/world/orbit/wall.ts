import { edgesAt, surfaceAt, topAt } from '../folds';
import { RELIEFS } from '../rooms';
import { wallFade } from './fade';
import { foldedWall } from './folded';
import { BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial, Euler, Group, MeshBasicMaterial, Vector3 } from 'three';
import type { Route, WallZone } from '../../shared/contract';
import { holdType, type HoldId } from '../../shared/holds';
import { seeded, tint } from '../art';
import { releaseBatches, Solids } from './solids';

const colours:Record<string,string[]>={
  slab:['#f4d5ac','#c2d7c3','#80b3a5'], vert:['#7fa3aa','#a0baba','#527b86'],
  cave:['#e78c63','#edac78','#bf5546'], lead:['#d8a478','#f3ca86','#b37b50'],
  garden:['#8fae8b','#b3c79d','#5d8466'], kids:['#f3c66b','#f9dc97','#e08a55'],
  rope:['#eed6ad','#f7e3bb','#c6916a'], auto:['#6b9d9e','#90b8b0','#46747e'],
};

const lean=new Euler(), offset=new Vector3();
/** Bolt one hold from the catalogue onto a wall leaning at `angle`. */
export function holdPieces(batch:Solids,id:HoldId,colour:string,x:number,y:number,z:number,size:number,angle=0,twist=0,yaw=0){
  for(const {shape,at,size:[w,h,d],shade=0} of holdType(id).parts){
    offset.set(...at).multiplyScalar(size).applyEuler(lean.set(angle,yaw,twist,'YXZ'));
    const paint=shade?tint(colour,shade):colour;
    const px=x+offset.x,py=y+offset.y,pz=z+offset.z;
    // Discs and pyramids are modelled standing up, so tip them out of the wall.
    if(shape==='disc')batch.piece('post',paint,px,py,pz,w*size,d*size,h*size,angle+Math.PI/2,yaw);
    else if(shape==='wedge')batch.piece('wedge',paint,px,py,pz,w*size,d*size,h*size,angle+Math.PI/2,yaw);
    else batch.piece(shape,paint,px,py,pz,w*size,h*size,d*size,angle,yaw,twist);
  }
  if(!holdType(id).big){
    const front=Math.max(...holdType(id).parts.map(p=>p.at[2]+p.size[2]/2))*size;
    offset.set(0,0,front).applyEuler(lean.set(angle,yaw,twist,'YXZ'));
    batch.piece('box',tint(colour,-86),x+offset.x,y+offset.y,z+offset.z,.055,.055,.03,angle,yaw,twist);
  }
}

export interface Lane {
  route:Route;
  wall:WallZone;
  grips:{x:number;width:number;positive:boolean}[];
  mesh:Group;
  holds:Vector3[];
  label:Vector3;
  anchor:Vector3;
  foot:Vector3;
  belay?:Mesh;
  connector?:Mesh;
  parked?:Vector3;
}

// Local +Z is always out of the climbing surface. The two perpendicular
// banks use the same construction, with mirrored lane order along the rope wall.
export function wallBank(w:WallZone){
  const across=w.facing==='+z', sign=across?1:-1;
  const turned=w.turn!==undefined, lanesWide=w.spots.length;
  const span=turned||across?w.width:w.depth, h=w.height;
  const slope=w.angle==='overhang'?1.32:w.angle==='slab'?-.78:0;
  const angle=Math.atan2(slope,h), height=Math.hypot(h,slope);
  const relief=RELIEFS.get(w.id);
  const surface=(y:number,x=0)=>relief?surfaceAt(relief,x,y).z:.18+Math.max(0,-slope)+slope*y/h;
  const leanAt=(y:number,x:number)=>relief?surfaceAt(relief,x,y):{pitch:angle,yaw:0};
  function panels(){
  const b=new Solids(), lights=new Solids();
  const palette=colours[w.id]??colours[w.id.split('-')[0]]??colours[{slab:'slab',vertical:'vert',overhang:'cave'}[w.angle]];
  const boards=new Solids();
  for(let i=0;i<3;i++){
    const x=span*(i-1)*.33;
    b.box('#353b3c',x,h+.04,surface(h)+.243,.78,.15,.35);
    lights.box('#fff3c2',x,h-.038,surface(h)+.28,.66,.046,.274);
  }
  for(let i=0;i<4;i++){
    const x=span*((i+.5)/4-.5);
    boards.piece('box',palette[0],x,h/2,surface(h/2)-.14,span/4-.014,height,.28,angle);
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
  b.piece('wedge',cave?'#723e41':w.id==='vert'?'#ebb179':'#385365',0,h*.606,bump+.187,
    span*.369,.453,h*.345,angle+Math.PI/2,0,.23);
  b.piece('wedge',w.id==='auto'?'#ffbc68':'#f1e7c8',sign*(cave?-.226:.247)*span,h*.322,surface(h*.322)+.131,
    span*.282,.322,h*.235,angle+Math.PI/2,0,-.45);
  const trim=seeded(w.id.charCodeAt(0)*128);
  for(let i=0;i<11;i++){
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
  const backing=boards.build();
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
  if(w.angle==='slab'){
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
  return mesh;
  }
  const mesh=relief?foldedWall(relief,w):panels();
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
    const holds:Vector3[]=[],grips:Lane['grips']=[];
    const place=(x:number,y:number,size:number,twist:number,id=route.holds)=>{
      const {pitch,yaw}=leanAt(y,x);
      holdPieces(batch,id,route.colour,x,y,surface(y,x),size,pitch,twist,yaw);
    };
    const grip=(x:number,y:number,out:number,width:number,positive:boolean)=>{
      grips.push({x:-x,width,positive});
      const {pitch,yaw}=leanAt(y,x);
      offset.set(0,0,out).applyEuler(lean.set(pitch,yaw,0,'YXZ'));
      holds.push(mesh.localToWorld(new Vector3(x,y,surface(y,x)).add(offset)));
    };
    const startTag=(x:number,y:number)=>{
      const {pitch,yaw}=leanAt(y,x);
      batch.piece('box',route.colour,x,y,surface(y,x)+.043,.163,.052,.058,pitch,yaw);
    };
    const summit=relief?topAt(relief,centre)-.1:h;
    // Steep walls are longer than they are tall, so they need more holds.
    let length=summit;
    if(relief){
      length=0;
      for(let y=0;y<summit;y+=.2)length+=Math.hypot(.2,surface(y+.2,centre)-surface(y,centre));
      length*=1.12;
    }
    // Set routes wander across a folded wall instead of climbing like a ladder.
    const room=Math.min(1.15,span/lanesWide/2-.72),phase=turned?rand()*6:0,sweep=turned?.45+rand()*.25:0;
    const wander=(y:number)=>room*(Math.sin(phase+y*sweep)-Math.sin(phase));
    const inside=(x:number,y:number,margin:number)=>{
      if(!relief)return x;
      const [left,right]=edgesAt(relief,y);
      return Math.max(left+margin,Math.min(right-margin,x));
    };
    if(!turned&&!big){
      const count=Math.round((h-.64)/.371);
      // One Cave set leaves a real blank section above two launch edges.
      // A reset to an easier grade (or the other set) restores the ladder.
      const jump=w.angle==='overhang'&&w.discipline==='boulder'&&route.lane===1&&route.grade>=6&&revision%2===0;
      for(let i=0;i<count;i++){
        const original=.53+i*(h-1.05)/(count-1);
        const launch=jump&&(i===count-4||i===count-3);
        const y=jump&&i<count-1?.53+i*(h-2.33)/(count-3):original;
        const sway=.24*Math.sin(original*1.58+route.lane*2+revision);
        const x=centre+sway+(i%2?1:-1)*(.224+rand()*.191);
        const z=surface(y)+.086;
        const size=i===count-1?.56:.35+rand()*.16-route.grade*.015;
        const twist=rand()-.5;
        // Keep the original foot and hand sequence when fitting catalogue holds.
        const radius=i===count-1?size*1.12:launch?.39:size*.946;
        const kind=rand();
        if(jump&&i===count-2)continue;
        // From the climber's perspective +X runs the other way along the wall.
        // Store what was built, including the backed jugs, for movement planning.
        grips.push({x:-x,width:radius,positive:launch||(kind>=.35&&kind<=.57)||i===4||i===5||i===count-1});
        place(x,y,radius,twist);
        if(launch||i===4||i===5||i===count-1){
          batch.piece('box',route.colour,x,y-.191,z-.043,.163,.052,.058,angle);
        }
        holds.push(mesh.localToWorld(new Vector3(x,y,z)));
      }
    }else if(big){
      // Few large pieces, swinging from side to side. Each gives two places to
      // hold, so climbers can still move one hand or foot at a time.
      const count=Math.max(5,Math.round((length-.9)/.72));
      const depth=Math.max(...parts.map(p=>p.at[2]+p.size[2]/2));
      for(let i=0;i<count;i++){
        const side=i%2?1:-1,last=i===count-1;
        // Set like a competition problem: one giant piece, then something smaller.
        const size=relief?(i%3===1?1+rand()*.25:.55+rand()*.2):.78+rand()*.2;
        const y=.62+i*(summit-1.15)/(count-1),x=inside(centre+(relief?wander(y)+side*(.2+rand()*.08):side*(.27+rand()*.1)),y,size*.55);
        place(x,y,size,(rand()-.5)*.5);
        const hug=relief?Math.min(size,.8):size;
        for(const s of [-1,1])grip(x+s*side*-.17*hug,y+s*.2*hug,depth*size*(relief?.45:.62),.45*hug,true);
        if(i===1||last)startTag(x,y-size*.62);
      }
    }else{
      const count=Math.round((length-.64)/.371);
      for(let i=0;i<count;i++){
        const y=.53+i*(summit-1.05)/(count-1),last=i===count-1;
        const sway=relief?wander(y):.24*Math.sin(y*1.58+route.lane*2+revision);
        const x=inside(centre+sway+(i%2?1:-1)*(relief?.12+rand()*.24:.224+rand()*.191),y,.25);
        // Mixed sizes: generous handholds among small feet.
        const size=relief?(rand()<.35?.56+rand()*.16:.27+rand()*.16):.37+rand()*.12;
        place(x,y,last?.56:size,(rand()-.5)*(relief?1.3:.6));
        grip(x,y,.086,last?.56:size,last||size>=.45||route.holds==='jug');
        if(i===4||i===5||last)startTag(x,y-.23);
      }
    }
    const anchor=new Vector3(centre,h-.07,surface(h)+.36);
    const auto=w.discipline==='autobelay';
    if(auto){
      // Stand the reel out past the volumes. The webbing has a clear
      // path down to the clip even at the top of the route.
      anchor.z+=.32;
      batch.box('#34494d',centre,h-.22,surface(h)+.31,.152,.166,.62);
    }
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
    const label=mesh.localToWorld(new Vector3(centre,.465,surface(.465,centre)+.21));
    let belay:Mesh|undefined,connector:Mesh|undefined;
    if(w.discipline!=='boulder'){
      belay=new Mesh(auto?webbing:lineGeometry,auto?strap:lineMaterial);
      belay.scale.y=0;
      group.add(belay);
      if(auto){
        connector=new Mesh(clipGeometry,clipMaterial);
        group.add(connector);
      }
    }
    fade.bind(group);
    const foot=mesh.localToWorld(auto?new Vector3(centre,.44,surface(.44,centre)+.51):new Vector3(centre,.3,surface(.3,centre)+.4));
    if(auto)anchor.set(centre,h-.496,anchor.z+.017);
    const lane:Lane={route,wall:w,grips,belay,connector,mesh:group,holds,label,foot,parked:auto?foot:undefined,anchor:mesh.localToWorld(anchor)};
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
const webbing=new CylinderGeometry(.032,.032,1,8);
const strap=new MeshBasicMaterial({color:'#ffae31'});
const clipGeometry=new CylinderGeometry(.05,.038,.122,7);
const clipMaterial=new MeshBasicMaterial({color:'#352a26'});
strap.userData.movingLine=clipMaterial.userData.movingLine=true;
const up=new Vector3(0,1,0);

type RopeWall=Pick<Bank,'mesh'|'zone'>;
function stretch(bank:RopeWall,lane:Lane,from:Vector3,to:Vector3){
  const rope=lane.belay!;
  const a=bank.mesh.worldToLocal(from.clone());
  const b=bank.mesh.worldToLocal(to.clone());
  rope.position.lerpVectors(a,b,.5);
  rope.scale.y=a.distanceTo(b);
  if(lane.connector){
    lane.connector.position.copy(b).lerp(a,.061/Math.max(.122,rope.scale.y));
  }
  rope.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
  lane.connector?.quaternion.copy(rope.quaternion);
}

// Each lane has one climber's rope. It belongs to the route, not to the opaque
// body batches. Nobody on it: it hangs to the floor, or is pulled down on lead.
export function parkLine(bank:RopeWall,lane:Lane){
  if(!lane.belay)return;
  if(bank.zone.discipline==='lead')lane.belay.scale.y=0;
  else stretch(bank,lane,lane.anchor,lane.foot);
}

// Autobelays and top ropes run from the anchor down to the climber, so they
// shorten on the way up. A leader trails the rope from the floor until lowered.
export function attachLine(bank:RopeWall,lane:Lane,belt:Vector3,ascending:boolean){
  if(!lane.belay)return;
  const from=bank.zone.discipline==='lead'&&ascending?lane.foot:lane.anchor;
  stretch(bank,lane,from,belt);
}
