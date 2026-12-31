import { ExtrudeGeometry, Group, Mesh, MeshLambertMaterial, Shape, Vector3 } from 'three';
import type { Edge, GymLayout, RoomPlan, WallZone } from '../../shared/contract';
import { centreX, centreZ } from '../layout';
import { wallFade, type WallSection } from './fade';
import { Solids } from './solids';
import { crown, padding } from './folded';
import { equip, type Load } from './training';
import { wallBank } from './wall';

// PLACEHOLDER ROOMS. Plain floors, glass and blocks that follow the floor plan
// in ../rooms.ts, ready for the graphics side to replace with real models.

const GLASS_HEIGHT=3.8;
const FLOORS:Record<RoomPlan['id'],string>={
  kids:'#e6b85c',cafe:'#c98f5e',garden:'#c9a77d',training:'#66727b',tower:'#c7a37e',comp:'#77818a',
};

// Real bouldering areas are padded from wall to wall, in metres from the hall's corner.
const PADS:Partial<Record<RoomPlan['id'],{outline:[number,number][];colour:string;edge:string}>>={
  garden:{outline:[[3,-4],[3,-10],[9,-18],[23,-18],[29,-12],[29,-4]],colour:'#a9b3b6',edge:'#ee8a4a'},
  comp:{outline:[[37,0],[41,0],[43,4],[43,9],[39,13],[34.6,13],[37,9]],colour:'#2f3843',edge:'#f0b840'},
};

function slab(outline:RoomPlan['outline'],top:number,depth:number,colour:string){
  // Shapes are drawn upright, so flip z and lay them down.
  const shape=new Shape();
  outline.forEach(({x,z},i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));
  const geometry=new ExtrudeGeometry(shape,{depth,bevelEnabled:false});
  geometry.rotateX(-Math.PI/2).translate(0,top-depth,0);
  const mesh=new Mesh(geometry,new MeshLambertMaterial({color:colour,flatShading:true}));
  mesh.receiveShadow=true;
  return mesh;
}

/** One glazed edge, just inside the outline, with gaps for any doors on it. */
function glazing(edge:Edge,middle:Vector3,doors:Edge[]):WallSection{
  const from=new Vector3(edge.from.x,0,edge.from.z),to=new Vector3(edge.to.x,0,edge.to.z);
  const along=to.clone().sub(from),length=along.length();
  along.normalize();
  const normal=new Vector3(-along.z,0,along.x);
  if(normal.dot(middle.clone().sub(from))<0)normal.negate();
  const gaps=doors.flatMap(({from:a,to:b})=>{
    const offset=(p:Edge['from'])=>new Vector3(p.x,0,p.z).sub(from);
    if(Math.abs(offset(a).dot(normal))>.01||Math.abs(offset(b).dot(normal))>.01)return [];
    const ends=[offset(a).dot(along),offset(b).dot(along)].sort((p,q)=>p-q);
    return ends[1]>0&&ends[0]<length?[ends]:[];
  }).sort((a,b)=>a[0]-b[0]);

  const frame=new Solids(),glass=new Solids();
  const piece=(start:number,end:number)=>{
    const span=end-start,centre=(start+end)/2;
    if(span<.05)return;
    frame.box('#b5754b',centre,.42,0,span,.84,.14);
    glass.box('#93b6b5',centre,(GLASS_HEIGHT+.84)/2,0,span,GLASS_HEIGHT-.84,.05);
    const posts=Math.max(1,Math.round(span/2.6));
    for(let i=0;i<=posts;i++)frame.box('#784328',start+span*i/posts,GLASS_HEIGHT/2,0,.12,GLASS_HEIGHT,.13);
  };
  let start=0;
  for(const [a,b] of gaps){piece(start,a);start=b;}
  piece(start,length);
  frame.box('#78422a',length/2,GLASS_HEIGHT,0,length+.1,.16,.2);

  const mesh=frame.build();
  const pane=new MeshLambertMaterial({transparent:true,opacity:.37,depthWrite:false});
  pane.userData.pane=true;
  const panes=glass.build(pane);
  panes.traverse(o=>{o.castShadow=false;});
  mesh.add(panes);
  mesh.position.copy(from).addScaledVector(normal,.1);
  mesh.rotation.y=Math.atan2(-along.z,along.x);
  return {mesh,normal};
}

export function buildRoom(plan:RoomPlan,layout:GymLayout){
  const group=new Group();
  const middle=plan.outline.reduce<Vector3>((sum,p)=>sum.add(new Vector3(p.x,0,p.z)),new Vector3()).divideScalar(plan.outline.length);
  // The deep base reaches the hillside, which falls away beyond the terrace.
  group.add(slab(plan.outline,0,.35,FLOORS[plan.id]),slab(plan.outline,-.35,9,'#6f715f'));

  const walls=plan.zones.filter((z):z is WallZone=>z.kind==='wall');
  const props=new Solids();
  props.name=plan.name;
  const loads:Load[]=plan.zones.flatMap(z=>z.kind==='training'?equip(props,z):[]);
  // Rooms with modelled equipment need no stand-in blocks.
  if(!plan.zones.some(z=>z.kind==='training'))for(const o of plan.obstacles){
    props.box('#a5673f',(o.left+o.right)/2,.42,(o.back+o.front)/2,o.right-o.left,.84,o.front-o.back);
  }
  const furniture=props.build();
  const mats=new Solids();
  const pad=PADS[plan.id];
  if(pad)group.add(padding(pad.outline.map(([x,z])=>({x:x-centreX,z:z-centreZ})),pad.colour,pad.edge));
  else for(const {x,z,turn=0,width} of walls){
    mats.piece('box','#7e9da9',x+1.6*Math.sin(turn),.012,z+1.6*Math.cos(turn),width,.024,3.2,0,turn);
  }
  group.add(furniture,mats.build(),...loads.map(l=>l.mesh));
  if(plan.islands)group.add(crown(walls.filter(w=>w.name.startsWith('Island'))));

  const doors=layout.rooms.map(r=>r.door);
  const glass=plan.glass.map(edge=>glazing(edge,middle,doors));
  const banks=walls.map(wallBank);
  for(const {mesh} of [...glass,...banks])group.add(mesh);
  group.updateMatrixWorld();
  return {group,furniture,banks,loads,fades:[...glass.map(wallFade),...banks.map(b=>b.fade)]};
}
