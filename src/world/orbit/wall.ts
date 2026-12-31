import { imprint } from './decor';
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial, Group, MeshBasicMaterial, Vector3 } from 'three';
import type { Route, WallZone } from '../../shared/contract';
import { seeded, tint } from '../art';
import { releaseBatches, Solids } from './solids';

const colours:Record<string,string[]>={
  slab:['#f4d5ac','#c2d7c3','#80b3a5'], vert:['#7fa3aa','#a0baba','#527b86'],
  cave:['#e78c63','#edac78','#bf5546'], lead:['#d8a478','#f3ca86','#b37b50'],
  rope:['#eed6ad','#f7e3bb','#c6916a'], auto:['#6b9d9e','#90b8b0','#46747e'],
};

export interface Lane {
  route:Route;
  mesh:Group;
  holds:Vector3[];
  label:Vector3;
  anchor:Vector3;
  traces:Group;
}

// Local +Z is always out of the climbing surface. The two perpendicular
// banks use the same construction, with mirrored lane order along the rope wall.
export function wallBank(w:WallZone){
  const across=w.facing==='+z', sign=across?1:-1;
  const span=across?w.width:w.depth, h=w.height;
  const slope=w.angle==='overhang'?1.32:w.angle==='slab'?-.78:0;
  const angle=Math.atan2(slope,h), height=Math.hypot(h,slope);
  const surface=(y:number)=>.18+Math.max(0,-slope)+slope*y/h;
  const b=new Solids(), lights=new Solids(), pane=new Solids();
  const palette=colours[w.id];
  // A lightly tinted section remains at the cut plane. A climber seen
  // through the back of the gym still has a surface under their hands.
  pane.piece('box',palette[2],0,h/2,surface(h/2)-.15,span,height,.06,angle);
  for(let i=0;i<3;i++){
    const x=span*(i-1)*.33;
    b.box('#353b3c',x,h+.04,surface(h)+.243,.78,.15,.35);
    lights.box('#fff3c2',x,h-.038,surface(h)+.28,.66,.046,.274);
  }
  for(let i=0;i<4;i++){
    const x=span*((i+.5)/4-.5);
    b.piece('box',palette[0],x,h/2,surface(h/2)-.14,span/4-.014,height,.28,angle);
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
  b.box('#db9052',0,h+.24,surface(h)-.075,span,.09,.58);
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
  const signWidth=Math.min(span*.86,w.name.length*.221+.791);
  b.box('#203d3d',0,h+.326,surface(h)+.241,signWidth,.549,.187);
  b.box('#e7bd77',0,h+.602,surface(h)+.246,signWidth,.049,.201);
  const mesh=b.build();
  imprint(mesh,w.name.toUpperCase(),0,h+.322,surface(h)+.341,signWidth*.889,'#fff6d5');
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
  mesh.add(motif);
  mesh.add(lights.build(new MeshBasicMaterial()));
  const cutaway=pane.build(new MeshBasicMaterial({transparent:true,opacity:.115,depthWrite:false}));
  cutaway.children.forEach(m=>m.castShadow=false);
  mesh.position.set(w.x-(across?0:w.width/2),0,w.z-(across?w.depth/2:0));
  mesh.rotation.y=across?0:Math.PI/2;
  cutaway.position.copy(mesh.position);
  cutaway.rotation.copy(mesh.rotation);
  mesh.updateMatrixWorld();
  const normal=new Vector3(0,0,1).applyQuaternion(mesh.quaternion);
  const lanes=new Map<string,Lane>();
  const ghost=new MeshBasicMaterial({transparent:true,opacity:.33,depthWrite:false});

  function sync(route:Route){
    // A pending reset increments the command revision before the wall is free.
    const revision=route.revision-Number(!!route.pending);
    const old=lanes.get(route.id);
    if(old&&old.mesh.userData.revision===revision&&old.mesh.userData.colour===route.colour
      &&old.mesh.userData.grade===route.grade){
      old.route=route;
      return false;
    }
    if(old){
      releaseBatches(old.mesh);
      releaseBatches(old.traces);
    }
    const batch=new Solids(),contacts=new Solids();
    const rand=seeded(w.id.charCodeAt(0)*957+route.lane*67+revision*128);
    const centre=sign*(route.lane-.5)*span/2;
    const count=Math.round((h-.64)/.371);
    const holds:Vector3[]=[];
    for(let i=0;i<count;i++){
      const y=.53+i*(h-1.05)/(count-1);
      const sway=.24*Math.sin(y*1.58+route.lane*2+revision);
      const x=centre+sway+(i%2?1:-1)*(.224+rand()*.191);
      const z=surface(y)+.086;
      const size=i===count-1?.56:.35+rand()*.16-route.grade*.015;
      const twist=rand()-.5;
      // Pinches, slopers, finish jugs and a central bolt in each hold.
      const radius=i===count-1?size*1.21:size;
      const kind=rand();
      const shape=kind>.57?'globe':'rock';
      batch.piece(shape,route.colour,x,y,z,radius,kind<.35?.198:.275,.345,.27,.2,twist);
      batch.piece('box',tint(route.colour,-86),x,y,z+.16,.053,.053,.031,angle,0,twist);
      if(i===4||i===5||i===count-1){
        batch.piece('box',route.colour,x,y-.191,z-.043,.163,.052,.058,angle);
      }
      // A faint trace of the grips keeps suspended climbers legible through
      // the cut plane. It is outside the pickable, opaque route group.
      contacts.piece('rock',route.colour,x,y,z,radius,.21,.189,.27,.2,twist);
      holds.push(mesh.localToWorld(new Vector3(x,y,z)));
    }
    const anchor=new Vector3(centre,h-.07,surface(h)+.36);
    if(w.discipline!=='boulder'){
      batch.rod('#ffe9b9',anchor,new Vector3(centre,.3,surface(.3)+.4),.046);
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
    group.userData={revision,grade:route.grade,colour:route.colour};
    mesh.add(group);
    const label=mesh.localToWorld(new Vector3(centre,.465,surface(.465)+.21));
    const traces=contacts.build(ghost);
    traces.children.forEach(m=>m.castShadow=false);
    cutaway.add(traces);
    lanes.set(route.id,{route,traces,mesh:group,holds,label,anchor:mesh.localToWorld(anchor)});
    return true;
  }
  return {mesh,cutaway,normal,lanes,sync,zone:w,slope:slope/h,surface,span};
}

export type Bank=ReturnType<typeof wallBank>;

// Orthographic rays are parallel. A negative facing value means this bank
// backs onto the camera, so cut away its panels, ropes and holds together.
export function visibleFrom(normal:Vector3,towardEye:Vector3) {
  return normal.dot(towardEye)>.045*Math.hypot(towardEye.x,towardEye.z);
}
