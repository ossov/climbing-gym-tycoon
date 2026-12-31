import {
  BufferGeometry, Color, DataTexture, DoubleSide, Float32BufferAttribute, Group, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import type { Vec2, WallZone } from '../../shared/contract';
import { seeded } from '../art';
import { surfaceAt, topAt, type Point3, type Relief } from '../folds';
import { RELIEFS } from '../rooms';
import { Solids } from './solids';

// Bolt holes every 20 cm, drawn as a texture so large walls stay cheap.
const bolts=(()=>{
  const size=32,data=new Uint8Array(size*size*4).fill(255);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const d=Math.hypot(x-15.5,y-15.5);
    if(d<2.4)for(let c=0;c<3;c++)data[(y*size+x)*4+c]=150;
  }
  const texture=new DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=RepeatWrapping;
  texture.magFilter=LinearFilter;
  texture.minFilter=LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.colorSpace=SRGBColorSpace;
  texture.needsUpdate=true;
  return texture;
})();
const board=new MeshLambertMaterial({vertexColors:true,flatShading:true,side:DoubleSide,map:bolts});
const plain=new MeshLambertMaterial({vertexColors:true,flatShading:true,side:DoubleSide});

class Sheet {
  private xyz:number[]=[];
  private rgb:number[]=[];
  private uv:number[]=[];
  tri(colour:string,...points:Point3[]){
    const {r,g,b}=new Color(colour);
    for(const [x,y,z] of points){
      this.xyz.push(x,y,z);
      this.rgb.push(r,g,b);
      this.uv.push(x*5,y*5);
    }
  }
  quad(colour:string,a:Point3,b:Point3,c:Point3,d:Point3){this.tri(colour,a,b,c);this.tri(colour,a,c,d);}
  build(material:MeshLambertMaterial){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(this.xyz,3));
    geometry.setAttribute('color',new Float32BufferAttribute(this.rgb,3));
    geometry.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geometry.computeVertexNormals();
    const mesh=new Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }
}

export function foldedWall(relief:Relief,zone:WallZone){
  const face=new Sheet(),trim=new Sheet(),group=new Group();
  for(const {points,colour} of relief.facets)face.tri(colour,...points);
  const {top,back,ends,banner}=relief;
  for(let i=1;i<top.length;i++){
    // Plywood closes the top. Islands get a crown instead.
    if(!zone.name.startsWith('Island'))trim.quad('#8a6748',top[i-1],top[i],back[i],back[i-1]);
    if(banner){
      const up=([x,y,z]:Point3,by:number):Point3=>[x,y+by,z];
      const [a,b]=[top[i-1],top[i]];
      const middle:Point3=[(a[0]+b[0])/2,(a[1]+b[1])/2+banner*.8,(a[2]+b[2])/2+.02];
      const low=(p:Point3):Point3=>[p[0],p[1]+.04,p[2]+.02];
      trim.quad('#244a7c',a,b,up(b,banner),up(a,banner));
      // A row of peaks, echoing the gym's badge.
      trim.tri(i%2?'#f0b840':'#f4f1e6',low(a),low(b),middle);
    }
  }
  for(const outline of ends)for(let i=2;i<outline.length;i++)trim.tri('#9b7450',outline[0],outline[i-1],outline[i]);

  // Triangular volumes fill the open wall between routes.
  const volumes=new Solids(),comp=zone.style==='comp';
  const random=seeded(zone.id.charCodeAt(0)*31+zone.id.charCodeAt(zone.id.length-1)*977);
  const lanes=zone.spots.map((_,n)=>((n+.5)/zone.spots.length-.5)*zone.width);
  const colours=comp?['#3565a8','#353d47','#f2f1ec']:['#ee8a4a','#2f4a63','#f4f1e6','#4f9c98'];
  for(let tries=0,made=0;tries<60&&made<zone.width/(comp?2.2:1.7);tries++){
    const x=(random()-.5)*(zone.width-1.4),y=1+random()*(topAt(relief,x)-1.9),size=(comp?1:.65)+random()*.75;
    if(lanes.some(lane=>Math.abs(lane-x)<(comp?.95:1.3)+size*.3))continue;
    const {z,pitch,yaw}=surfaceAt(relief,x,y);
    volumes.piece('wedge',colours[made++%colours.length],x,y,z+size*.12,size,size*.34,size,pitch+Math.PI/2,yaw,random()*6);
  }
  group.add(volumes.build());
  // Drawn after the holds, like the panelled walls, so grips stay clear when it fades.
  for(const mesh of [face.build(board),trim.build(plain)]){mesh.renderOrder=3;group.add(mesh);}
  return group;
}

/** Closes the top of a ring of walls with sloping facets. */
export function crown(walls:WallZone[]){
  const ring=walls.flatMap(w=>{
    const relief=RELIEFS.get(w.id);
    if(!relief)return [];
    const turn=w.turn??0,world=relief.top.map(([x,y,z])=>new Vector3(x,y,z).applyAxisAngle(new Vector3(0,1,0),turn).add(new Vector3(w.x,0,w.z)));
    return world.slice(0,-1).map((p,i)=>[p,world[i+1]] as const);
  });
  const middle=ring.reduce((sum,[p])=>sum.add(p),new Vector3()).divideScalar(ring.length);
  middle.y+=.25;
  const sheet=new Sheet(),point=({x,y,z}:Vector3):Point3=>[x,y,z];
  // A bevelled rim around a flat, padded top to stand on.
  const inner=(p:Vector3)=>p.clone().lerp(middle,.3).setY(middle.y);
  for(const [a,b] of ring){
    sheet.quad('#e9e6dc',point(a),point(b),point(inner(b)),point(inner(a)));
    sheet.tri('#a9b3b6',point(inner(a)),point(inner(b)),point(middle));
  }
  // The walls below already cast the island's shadow. A second one would stripe the top.
  const mesh=sheet.build(plain);
  mesh.castShadow=false;
  return mesh;
}

/** Crash mats across the floor, with seams between the pads and a bright front edge. */
export function padding(outline:Vec2[],colour:string,edge:string){
  const shape=new Shape(outline.map(({x,z})=>new Vector2(x,-z)));
  const mat=new Mesh(new ShapeGeometry(shape).rotateX(-Math.PI/2).translate(0,.022,0),new MeshLambertMaterial({color:colour}));
  mat.receiveShadow=true;
  const seams=new Solids(),group=new Group();
  const xs=outline.map(p=>p.x);
  for(let x=Math.min(...xs)+2;x<Math.max(...xs)-.2;x+=2){
    const hits=outline.flatMap((a,i)=>{
      const b=outline[(i+1)%outline.length];
      return a.x>x!==b.x>x?[a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x)]:[];
    }).sort((a,b)=>a-b);
    for(let i=0;i+1<hits.length;i+=2)
      seams.box(new Color(colour).multiplyScalar(.8).getStyle(),x,.018,(hits[i]+hits[i+1])/2,.045,.02,hits[i+1]-hits[i]);
  }
  const last=outline[outline.length-1];
  for(const [a,b] of outline.length>6?[[outline[5],last],[last,outline[0]]]:[[last,outline[0]]]){
    const length=Math.hypot(b.x-a.x,b.z-a.z);
    seams.piece('box',edge,(a.x+b.x)/2,.02,(a.z+b.z)/2,length,.03,.12,0,Math.atan2(-(b.z-a.z),b.x-a.x));
  }
  const lines=seams.build();
  lines.traverse(o=>{o.castShadow=false;});
  group.add(mat,lines);
  return group;
}
