import { AdditiveBlending, BufferGeometry, CanvasTexture, Group, MeshBasicMaterial,
  Mesh, PlaneGeometry, Points, PointsMaterial, Vector3 } from 'three';
import { centreX, centreZ } from '../layout';
import type { Bank } from './wall';
import { Solids } from './solids';

// Hang the three original spans on the rear posts. Halos add a soft falloff
// at dusk. The actual cable, bulbs and pennants are three-dimensional.
export function stringLights(banks:Bank[]){
  const frame=new Solids(), bulbs=new Solids(), positions:Vector3[]=[];
  const ends=[[0,9.96],[10.2,7.38],[18.4,7.24],[28,7.26]];
  for(let i=1;i<ends.length;i++){
    const [x0,h0]=ends[i-1],[x,h]=ends[i],count=i===1?11:9;
    frame.box('#855431',x,h-1.05,.073,.092,2.184,.092);
    const point=(t:number)=>new Vector3(x0+t*(x-x0),h0+t*(h-h0)-Math.sin(t*Math.PI)*.56,.121);
    for(let j=0;j<count;j++){
      const p=point((j+.5)/count);
      frame.rod('#473830',point(j/count),point((j+1)/count),.032);
      frame.box('#5b4232',p.x,p.y-.062,p.z,.069,.143,.073);
      p.y-=.168;
      bulbs.piece('globe','#ffe090',p.x,p.y,p.z,.159,.181,.159);
      positions.push(p);
      if((i+j)%4===0)frame.piece('wedge',j%3?'#36887b':'#d5723d',p.x+.21,p.y,p.z,.307,.348,.087,Math.PI,0,.08);
    }
  }
  const group=new Group();
  const lit=new MeshBasicMaterial();
  group.add(frame.build(),bulbs.build(lit));
  group.position.set(-centreX,0,-centreZ);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const c=canvas.getContext('2d')!,gradient=c.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,'#fff5c3');gradient.addColorStop(.29,'#ffc55272');gradient.addColorStop(1,'#ffc55200');
  c.fillStyle=gradient;c.fillRect(0,0,64,64);
  const map=new CanvasTexture(canvas);
  // Each fixture washes the sloped panel below it. The six banks share
  // one material, so the lights follow cutaways without extra light sources.
  const wash=new MeshBasicMaterial({map,blending:AdditiveBlending,transparent:true,depthWrite:false});
  const pool=new PlaneGeometry(2.15,2.737);
  for(const bank of banks){
    const h=bank.zone.height;
    const y=h-.93;
    for(const offset of [-.33,0,.33]){
      const light=new Mesh(pool,wash);
      light.rotation.x=Math.atan(bank.slope);
      light.position.set(bank.span*offset,y,bank.surface(y)+.033);
      bank.mesh.add(light);
    }
  }
  const glow=new PointsMaterial({map,transparent:true,depthWrite:false,blending:AdditiveBlending,sizeAttenuation:false});
  const halos=new Points(new BufferGeometry().setFromPoints(positions),glow);
  group.add(halos);
  const desk=new Points(new BufferGeometry().setFromPoints([new Vector3(22.52,1.704,14.667)]),glow.clone());
  desk.position.copy(group.position);
  return {group,desk,update(lamps:number,pixels:number,visible:boolean){
    group.visible=visible;
    wash.opacity=lamps*.255;
    glow.size=Math.min(62,pixels*1.02);
    glow.opacity=lamps*.7;
    desk.material.size=Math.min(127,pixels*2.6);
    desk.material.opacity=lamps*.7;
    lit.color.setScalar(.669+lamps*.75);
  }};
}
