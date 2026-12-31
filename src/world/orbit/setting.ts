import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3 } from 'three';
import type { GymLayout, RoomPlan } from '../../shared/contract';
import { seeded, smooth } from '../art';
import type { WallSection } from './fade';
import { releaseBatches, Solids } from './solids';

const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);

function fir(b:Solids,x:number,y:number,z:number,h:number,index:number){
  const colour=['#234e46','#2c6353','#447657','#2e5954'][index%4];
  b.piece('post','#663c26',x,y+h*.191,z,h*.071,h*.382,h*.071);
  for(let k=0;k<5;k++){
    const w=h*(.494-k*.066);
    b.piece('pine',k===4?'#628e63':colour,x,y+h*(.387+k*.124),z,w,h*(.382-k*.017),w,0,index*.5+k*.29);
  }
}

// Within a margin of a room's bounding box.
function near({outline}:RoomPlan,x:number,z:number,margin:number){
  const xs=outline.map(p=>p.x),zs=outline.map(p=>p.z);
  return x>Math.min(...xs)-margin&&x<Math.max(...xs)+margin&&z>Math.min(...zs)-margin&&z<Math.max(...zs)+margin;
}

// Build a rocky terrace rather than a backdrop. The approach path begins at
// the same door as the visitor simulation, on the positive Z edge.
export function valley(layout:GymLayout) {
  const b=new Solids(),rand=seeded(308);
  const w=layout.width/2,d=layout.depth/2;
  const meadow=new Solids();
  const level=-1.64;

  for(let i=0;i<420;i++){
    const a=i*2.4, r=10+rand()*10;
    meadow.piece('rock',i%2?'#9fb495':'#8aa18a',r*Math.sin(a),level-.004,r*Math.cos(a),
      2+rand()*6,.031,.23+rand()*.96,0,.65+rand()*.27);
  }
  b.box('#6f715f',0,-1.196,0,w*2+1.44,.915,d*2+1.44);
  b.box('#92ac5d',0,-.77,0,w*2+1.58,.202,d*2+1.58);
  for(let i=0;i<95;i++){
    const a=i*Math.PI*2/95,dx=Math.cos(a),dz=Math.sin(a);
    const r=Math.min((w+.648)/Math.abs(dx),(d+.648)/Math.abs(dz));
    const x=r*dx,z=r*dz;
    b.piece('rock',i%2?'#727863':'#7f7b62',x,-1.243,z,.68,.976,1.597,0,-a);
    if(z>0&&Math.abs(x-layout.entrance.x)<1.91)continue;
    b.piece('rock','#a1ad5b',x,-.674,z,.358,.234,.33,0,a);
    for(let n=0;n<3;n++)b.piece('wedge',n%2?'#598556':'#cbbb58',x+n*.055,-.522,z,.127,.248,.098,-.2,0,.41*n-.5);
  }
  for(let i=0;i<7;i++){
    const x=layout.entrance.x;
    b.box(i%2?'#ad835f':'#cba574',x,-.123-i*.236,d+.21+i*.46,2.995,.236,.469);
    b.box('#ebbf83',x,-.026-i*.236,d+.412+i*.46,2.995,.041,.092);
  }
  for(let i=0;i<7;i++)b.piece('rock','#7d8268',layout.entrance.x-1.71-i*.438,level+.041,d+3.24+rand()*.48,.47,.213,.428);
  // Soft contact shade for the ledge, steps and stepping stones.
  meadow.box('#697e65',0,level+.014,0,w*2+1.88,.013,d*2+1.84);
  meadow.piece('post','#778865',layout.entrance.x,level+.023,d+2.958,3.51,.009,2.18);
  const group=b.build();
  const grass=new MeshLambertMaterial({flatShading:true});
  // The meadow falls away beyond the tree line without a visible plinth.
  const ground=new Mesh(new CylinderGeometry(23.8,92,54,96),
    new MeshLambertMaterial({color:'#9bb191',flatShading:true}));
  ground.position.y=level-27;
  group.add(ground,meadow.build(grass));
  // A grove can disappear below the edge of the terrace when it would
  // obstruct the player, while the trees to either side stay in frame.
  const groves=Array.from({length:40},(_,i)=>{
    const a=i*Math.PI/20, x=Math.sin(a),z=Math.cos(a);
    const grove=new Solids();
    for(let j=0;j<3;j++){
      const dx=rand()*3.6-1.8,dz=rand()*2.94-1.47;
      const h=3.4+rand()*4.93;
      fir(grove,dx,-.055,dz,h,j);
      grove.piece('post','#708767',dx, .021,dz,h*.46,.017,h*.387);
    }
    // A second tree line frames the foreground at the home angle.
    for(let j=0;j<2;j++){
      const d=4.2+rand()*1.9;
      fir(grove,x*d+j-1,-(d-1.91)*.792,z*d,7.57+rand()*4.37,j);
    }
    const mesh=grove.build(grass);
    mesh.position.set(x*21.51,level,z*21.51);
    group.add(mesh);
    return {mesh,x,z};
  });
  // Populate the hillside visible at minimum zoom. Short trees on the lip
  // keep sight lines clear even when the player lowers the camera.
  const slope=54/(92-23.8);
  const pineColours=['#295852','#486c5a','#345b4a','#557852','#376657'];
  const firs=Array.from({length:620},(_,i)=>{
    const a=2.4*i,r=26.9+rand()*29;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    const y=level-(r-23.8)*slope-.16;
    const h=Math.min(5.6+rand()*6.78,level-y+2.37);
    return {a,x,y,z,h,colour:pineColours[i%pineColours.length]};
  });
  function plant(rooms:RoomPlan[]){
    const forest=new Solids();
    for(const {a,x,y,z,h,colour} of firs){
    if(rooms.some(r=>near(r,x,z,1.5)))continue;
    forest.piece('post','#624533',x,y+h*.18,z,h*.072,h*.39,h*.072);
    for(let j=0;j<3;j++){
      const w=h*(.53-.121*j);
      forest.piece('pine',colour,x,y+h*(.42+.18*j),z,w,h*(.55-.055*j),w,0,a+.1*j);
    }
    }
    return forest.build(grass);
  }
  let forest=plant([]);
  group.add(forest);
  const flat=(root:Group)=>root.traverse(m=>{m.castShadow=false;m.receiveShadow=false;});
  flat(group);
  let cleared:RoomPlan[]=[];
  return {group,
  /** Fell the trees standing where rooms have been built. */
  clear(rooms:RoomPlan[]){
    cleared=rooms;
    releaseBatches(forest);
    forest=plant(rooms);
    flat(forest);
    group.add(forest);
  },
  update(eye:Vector3,day:number){
    const span=Math.hypot(eye.x,eye.z);
    grass.color.set('#ffffff').multiplyScalar(.61+.39*day);
    grass.emissive.setRGB(.008+.047*day,.018+.058*day,.03+.069*day);
    ground.material.color.set('#849e85').multiplyScalar(.61+.39*day);
    ground.material.emissive.copy(grass.emissive);
    for(const g of groves){
      const along=(eye.x*g.x+eye.z*g.z)/span;
      const side=smooth((Math.abs(along)-.532)/.224)*(1-smooth((eye.y-.76)/.147));
      // Keep the far slope wooded even when looking through the entrance.
      const scale=1-side*(along<0?.439:1);
      g.mesh.visible=scale>.15&&!cleared.some(r=>near(r,g.mesh.position.x,g.mesh.position.z,3.5));
      g.mesh.scale.setScalar(Math.max(.01,scale));
    }
  }};
}

export function gymFloor(layout:GymLayout,rooms:RoomPlan[]=[]) {
  const b=new Solids(),rand=seeded(84);
  const w=layout.width,d=layout.depth,x=-w/2,z=-d/2;
  b.box('#513326',0,-.41,0,w+.55,.57,d+.55);
  b.box('#b16d41',0,-.22,0,w+.68,.219,d+.68);
  b.box('#835639',0,-.079,0,w+.38,.13,d+.38);
  const wood=['#d7a372','#e9b481','#eec08c','#e5b57d','#e3b67e','#edba81'];
  for(let i=0;i<d*2;i++){
    let start=x;
    while(start<-x){
      const width=Math.min(-x-start,start===x?1+rand()*4:4+rand()*3.7);
      const center=start+width/2;
      b.box(wood[Math.floor(rand()*wood.length)],center,-.043,z+.25+i/2,width-.009,.086,.493);
      if(width>3)b.box('#dca469',center+.37,.002,z+.13+i/2,width*.33,.003,.015);
      start+=width;
    }
  }
  b.box('#39596c',x+2.366,.074,z+8.39,4.732,.148,16.78);
  b.box('#405b67',x+13.88,.074,z+2.45,18.28,.148,4.9);
  for(let i=0;i<10;i++){
    b.box(i%2?'#7e9da9':'#81a3af',x+2.36,.167,z+.839+i*1.678,4.69,.078,1.656);
    b.box(i%2?'#83a9ac':'#86a9aa',x+5.646+i*1.826,.167,z+2.45,1.809,.078,4.871);
    b.box('#c3d6cd',x+2.36,.209,z+.011+i*1.678,4.64,.007,.022);
    b.box('#c3d6cd',x+4.743+i*1.826,.209,z+2.45,.022,.007,4.848);
  }
  for(let i=0;i<46;i++){
    b.box('#f4d89b',x+4.91+i*.39,.211,z+4.564,.247,.011,.057);
    if(i<30)b.box('#f4d89b',x+4.399,.211,z+5+i*.389,.057,.011,.247);
  }
  // A fine stitched selvage and chalk flecks along the two landing strips.
  for(let i=0;i<85;i++){
    const u=rand()*15,off=rand()*.25;
    if(i%2)b.box('#c1d1cc',x+4.33-off,.213,z+.65+u,.032,.005,.069);
    else b.box('#c1d1cc',x+6.4+u,.213,z+4.28-off,.09,.005,.037);
  }
  for(const side of [-1,1]){
    b.box('#774328',side*(w/2+.08),.14,0,.18,.32,d+.36);
    b.box('#774328',0,.14,side*(d/2+.08),w,.32,.18);
  }
  // The café opens through the long railing.
  const rails=[[12.35,13.94],...(rooms.some(r=>r.id==='cafe')?[]:[[-7.03,2.61]])];
  for(const [from,to] of rails){
    b.box('#e9ad67',(from+to)/2,.789,d/2,to-from,.115,.204);
    for(let u=from;u<to;u+=.506)b.box('#a66e47',u,.497,d/2,.106,.653,.122);
  }
  return b.build();
}

export function windows(layout:GymLayout,rooms:RoomPlan[]=[]):WallSection[] {
  // Middle of each built room's doorway into the hall, by the side it is on.
  const doors=(axis:'x'|'z',edge:number)=>rooms.filter(r=>!r.via&&Math.abs(r.door.from[axis]-edge)<.01&&
    Math.abs(r.door.to[axis]-edge)<.01).map(({door:{from,to}})=>axis==='x'?(from.z+to.z)/2:(from.x+to.x)/2);
  const w=layout.width,d=layout.depth;
  function side(length:number,x:number,z:number,rotation:number,openings:number[]=[],behind=false,tall=6.27){
    const b=new Solids(),bulbs=new Solids(),glass=new Solids();
    const bays=Math.max(1,Math.round(length/2.6));
    const height=behind?tall:4.08;
    for(let i=0;i<=bays;i++){
      const u=length*(i/bays-.5);
      b.box('#784328',u,height/2,0,.132,height,.137);
      if(i===bays)break;
      const centre=u+length/bays/2;
      const opening=openings.some(door=>Math.abs(centre-door)<1.56);
      const span=length/bays;
      if(!opening){
        b.box('#b5754b',centre,.423,0,span,.84,.17);
        b.box('#6d3a25',centre,.919,0,span,.131,.277);
        b.box('#434c46',centre,(height+.944)*.5,0,.078,height-.944,.12);
        glass.box('#93b6b5',centre,(height+.944)*.5,0,span,height-.944,.056);
      }
      b.box('#424740',centre,height*.624,0,span,.069,.121);
      b.box('#ad7140',centre,height-.297,0,span,.112,.211);
      b.piece('box','#a16536',u+.365,height-.365,0,.125,1.03,.139,0,0,-Math.PI/4);
    }
    b.box('#78422a',0,height,0,length+.169,.165,.217);
    b.box('#d49149',0,height+.093,0,length+.187,.066,.25);
    // String lights share the opacity of their timber frame.
    const lights=behind?0:Math.ceil(length/.701);
    const point=(i:number)=>v(length*(i/lights-.5),height-.476-.556*Math.sin(Math.PI*i/lights),-.27);
    for(let i=0;i<lights;i++){
      const p=point(i);
      b.rod('#423d30',p,point(i+1),.029);
      b.box('#685338',p.x,p.y-.065,p.z,.094,.132,.094);
      bulbs.piece('globe','#ffe6a4',p.x,p.y-.181,p.z,.159,.191,.159);
    }
    const mesh=b.build();
    const glazing=new MeshLambertMaterial({transparent:true,opacity:.37,depthWrite:false});
    glazing.userData.pane=true;
    const panes=glass.build(glazing);
    panes.traverse(o=>o.castShadow=false);
    mesh.add(panes,bulbs.build(new MeshBasicMaterial()));
    mesh.position.set(x,0,z);mesh.rotation.y=rotation;
    return {mesh,normal:v(0,0,-1).applyQuaternion(mesh.quaternion)};
  }
  return [
    side(w,0,d/2,0,[layout.entrance.x,...doors('z',d/2)]),side(d,w/2,0,Math.PI/2,doors('x',w/2).map(z=>-z)),
    side(2.8,-w/2+1.4,-d/2,Math.PI,[],true,9.42),
    side(w-22,11,-d/2,Math.PI,doors('z',-d/2).map(x=>11-x),true),
    side(2.5,-w/2,-d/2+1.25,-Math.PI/2,[],true,9.42),
    side(d-16.3,-w/2,8.15,-Math.PI/2,doors('x',-w/2).map(z=>z-8.15),true,7.1),
  ];
}
