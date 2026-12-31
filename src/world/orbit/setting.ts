import { Group, MeshLambertMaterial, Plane, Vector3 } from 'three';
import type { GymLayout } from '../../shared/contract';
import { seeded, smooth } from '../art';
import { Solids } from './solids';

// Block out the valley all the way around the playable floor, including the
// foreground. Keep the nearby trees low enough for the shallowest camera.
export function valley(layout:GymLayout) {
  const b=new Solids(), random=seeded(308);
  b.box('#74bfca',0,-3.5,0,240,1,240);
  b.piece('post','#618e78',0,-2.01,0,43,2.35,37,0,.29);
  b.piece('post','#92b578',0,-1.14,0,42,.82,36,0,.29);
  // Clip only the foreground terrain. The mountains stay fixed in world
  // space and cannot cross the sightline to the gym, even at minimum tilt.
  const peaks=new Solids(), cut=new Plane();
  const ring=['#6694aa','#7c9aae','#65999d','#64889d'];
  for(let i=0;i<36;i++){
    const a=i/36*2*Math.PI,r=31+random()*12,h=9+random()*11;
    const x=Math.cos(a)*r,z=Math.sin(a)*r,d=13+random()*14;
    peaks.piece('pine',ring[i%4],x,h/2-4,z,d,h,d,0,a);
    if(h>13)peaks.piece('pine','#fbf6e7',x,h*.88-3.96,z,d*.25,h*.25,d*.25,0,a);
    peaks.piece('rock','#529583',x*.76,-3,z*.76,d*.6,7+random()*5,d*.67,0,-a);
  }
  for(let i=0;i<130;i++){
    const a=i/130*2*Math.PI,r=15+random()*2.4;
    const x=Math.cos(a)*r*1.12,z=Math.sin(a)*r*.94;
    const distance=Math.max(Math.abs(x)-layout.width/2,Math.abs(z)-layout.depth/2);
    if(distance<1.65 || (x>6&&x<10&&z>0))continue;
    const h=.84+random()*Math.min(1.36,distance*.21);
    const green=['#2c6254','#407d66','#589166','#366e62'][i%4];
    b.piece('post','#70553a',x,-.24,z,.19,1,.19);
    b.piece('pine',green,x,-.45+h*.34,z,h*.57,h*.78,h*.57,0,a);
    b.piece('pine',i%2?'#45845d':'#629568',x,-.45+h*.71,z,h*.43,h*.64,h*.43,0,a);
  }
  const group=b.build();
  group.add(peaks.build(new MeshLambertMaterial({flatShading:true,clippingPlanes:[cut]})));
  group.traverse(m=>m.castShadow=false);
  return {group, update(towardEye:Vector3){
    cut.normal.set(-towardEye.x,0,-towardEye.z).normalize();
    // At high tilt the peaks no longer obstruct the gym. Bring back the
    // entire ring instead of cutting the overhead landscape in half.
    cut.constant=65*smooth((towardEye.y-.83)/.14);
  }};
}

export function gymFloor(layout:GymLayout) {
  const b=new Solids();
  const w=layout.width,d=layout.depth;
  const x=-w/2,z=-d/2;
  b.box('#574032',0,-.46,0,w+.55,.72,d+.55);
  b.box('#b16d41',0,-.22,0,w+.68,.24,d+.68);
  b.box('#663c2d',0,-.08,0,w+.35,.13,d+.35);
  const wood=['#eebc83','#e7ac70','#f3c58a','#eab576'];
  for(let i=0;i<d*2;i++){
    b.box(wood[i%4],0,-.045,z+.25+i/2,w,.09,.49);
  }
  // Deep blue edges read even when looking from the reverse side.
  b.box('#38576a',x+2.33,.07,z+8.36,4.66,.14,16.72);
  b.box('#3b5462',x+13.72,.07,z+2.31,18.14,.14,4.62);
  for(let i=0;i<10;i++){
    b.box(i%2?'#83adba':'#8cb6c0',x+2.33,.167,z+.836+i*1.672,4.59,.075,1.646);
    b.box(i%2?'#9bbdbb':'#a6c5c1',x+5.55+i*1.81,.167,z+2.31,1.788,.075,4.55);
  }
  b.box('#f5d792',x+4.44,.212,z+10.55,.064,.012,11.81);
  b.box('#f5d792',x+13.75,.212,z+4.4,17.9,.012,.064);
  // Low masses to judge parallax and walking clearances during camera review.
  const [desk,shelves,sofa,table,bench,chalk,entry]=layout.obstacles;
  function block(area:typeof desk,base:string,top:string,height:number){
    const cx=(area.left+area.right)/2,cz=(area.back+area.front)/2;
    const width=area.right-area.left,depth=area.front-area.back;
    b.box(base,cx,height*.5,cz,width*.93,height,depth*.9);
    b.box(top,cx,height,cz,width,.12,depth);
  }
  block(desk,'#265953','#ac643e',1.04);
  block(shelves,'#8b5638','#f7c178',.86);
  block(sofa,'#a34431','#df7043',.48);
  b.box('#c55a39',(sofa.left+sofa.right)/2,.73,sofa.front-.2,sofa.right-sofa.left,.68,.41);
  block(table,'#734332','#f3c589',.55);
  block(bench,'#76432a','#d48a4f',.46);
  block(chalk,'#356768','#e79458',.82);
  block(entry,'#8e5533','#e1a66a',.68);
  b.box('#367368',layout.entrance.x,.01,d/2-.78,3.12,.02,1.5);
  b.box('#ecbd71',layout.entrance.x,.025,d/2-.16,2.85,.01,.07);
  // Slim perimeter rails leave an unambiguous silhouette when cut away.
  for(const side of [-1,1]){
    b.box('#774328',side*(w/2+.08),.14,0,.18,.32,d+.36);
    b.box('#774328',0,.14,side*(d/2+.08),w,.32,.18);
  }
  return b.build();
}

export interface Cutaway {
  mesh:Group;
  normal:Vector3;
}

export function windows(layout:GymLayout):Cutaway[] {
  const w=layout.width,d=layout.depth;
  function side(length:number,x:number,z:number,rotation:number,door?:number){
    const b=new Solids();
    const bays=Math.round(length/3);
    for(let i=0;i<=bays;i++){
      const u=length*(i/bays-.5);
      b.box('#945332',u,1.92,0,.22,3.84,.24);
      if(i===bays)break;
      const center=u+length/bays/2;
      if(door!==undefined&&Math.abs(center-door)<1.45)continue;
      b.box('#c28a4d',center,.46,0,length/bays,.92,.17);
      b.box('#743d2a',center,1,0,length/bays,.13,.26);
      b.box('#dfb073',center,2.35,0,.083,2.7,.12);
    }
    b.box('#683823',0,3.8,0,length+.2,.3,.39);
    b.box('#cc8242',0,3.99,0,length+.27,.11,.46);
    const mesh=b.build();
    mesh.position.set(x,0,z);
    mesh.rotation.y=rotation;
    return {mesh,normal:new Vector3(0,0,-1).applyQuaternion(mesh.quaternion)};
  }
  return [side(w,0,d/2,0,layout.entrance.x),side(d,w/2,0,Math.PI/2)];
}
