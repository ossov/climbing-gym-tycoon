import {
  BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, IcosahedronGeometry,
  InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, ReplaceStencilOp, Vector3,
} from 'three';
import type { Look } from '../characters/style';
import type { Pose } from './pose';

const yAxis=new Vector3(0,1,0);
const paint=new MeshLambertMaterial({
  flatShading:true, stencilWrite:true, stencilRef:1, stencilZPass:ReplaceStencilOp,
});
const shapes={
  box:new BoxGeometry(),
  limb:new CylinderGeometry(.53,.423,1,7),
  round:new IcosahedronGeometry(.5,1),
  facet:new IcosahedronGeometry(.5),
};
type Shape=keyof typeof shapes;
const colour=new Color();
function pool(shape:Shape,count:number){
  const mesh=new InstancedMesh(shapes[shape],paint,count);
  mesh.count=0;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0,colour);
  mesh.instanceColor!.setUsage(DynamicDrawUsage);
  mesh.receiveShadow=true;
  return mesh;
}

// Four draws for the entire moving crowd. Only the instance transforms and
// colours change. Buffers are reused across arrivals, departures and resets.
export class Actors {
  readonly mesh=new Group();
  private pools:Record<Shape,InstancedMesh>;
  private root=new Matrix4();
  private temp=new Object3D();
  private direction=new Vector3();

  constructor(capacity:number){
    this.pools={
      box:pool('box',capacity*20), limb:pool('limb',capacity*30),
      round:pool('round',capacity*16), facet:pool('facet',capacity*24),
    };
    this.mesh.add(...Object.values(this.pools));
  }
  begin(){
    for(const m of Object.values(this.pools))m.count=0;
  }
  finish(){
    for(const m of Object.values(this.pools)){
      m.instanceMatrix.needsUpdate=m.instanceColor!.needsUpdate=true;
    }
  }
  private place(kind:Shape,tint:string){
    const m=this.pools[kind];
    this.temp.updateMatrix();
    this.temp.matrix.premultiply(this.root);
    m.setMatrixAt(m.count,this.temp.matrix);
    m.setColorAt(m.count++,colour.set(tint));
  }
  private part(kind:Shape,tint:string,at:Vector3,w:number,h:number,d:number,rx=0,ry=0,rz=0){
    this.temp.position.copy(at);
    this.temp.scale.set(w,h,d);
    this.temp.rotation.set(rx,ry,rz,'YXZ');
    this.place(kind,tint);
  }
  private bone(tint:string,a:Vector3,b:Vector3,w:number,d=w){
    this.temp.position.lerpVectors(a,b,.5);
    this.temp.scale.set(w,a.distanceTo(b)+Math.min(.054,w*.29),d);
    this.temp.quaternion.setFromUnitVectors(yAxis,this.direction.subVectors(a,b).normalize());
    this.place('limb',tint);
  }

  private face(p:Pose,l:Look,head:Vector3,t:number){
    const {hair,hat,hairStyle:cut,hatColour:cap,skin}=l;
    const at=(x:number,y:number,z:number)=>new Vector3(x,y,z).applyAxisAngle(right,p.tilt)
      .applyAxisAngle(yAxis,p.turn).add(head);
    this.part('round',skin.base,head,.396*l.face,.464,.406,p.tilt,p.turn);
    this.part('round',hair.base,at(0,.043,-.078),.434,cut==='bob'?.515:.406,.353,p.tilt,p.turn);
    this.part('round',hair.base,at(0,.153,-.013),.44,cut==='buzz'?.184:.256,.425,p.tilt,p.turn);
    if(cut==='curls'&&hat!=='beanie')for(let i=0;i<l.curls;i++){
      const a=i/(l.curls-1)*Math.PI;
      this.part('facet',hair.base,at(.159*Math.cos(a),.164+.054*Math.sin(a),.074),.208,.2,.202);
    }
    if(cut==='sweep')this.part('facet',hair.light,at(-.067,.179,.089),.39,.203,.282,p.tilt,p.turn,.31);
    if(cut==='bun'&&hat!=='beanie')this.part('round',hair.dark,at(.008,.238,-.16),.229,.227,.245);
    if(cut==='tail'){
      this.bone(hair.dark,at(0,.09,-.161),at(.095*p.shift,-.22,-.314),.156);
      this.part('round',l.accent,at(0,.058,-.205),.155,.13,.112);
    }
    if(l.beard)this.part('round',hair.dark,at(0,-.128,.06),.373,.258,.343,p.tilt,p.turn);
    if(hat==='cap'||hat==='beanie'){
      this.part('round',cap.base,at(0,.19,0),.471,hat==='cap'?.262:.375,.479,p.tilt,p.turn);
      this.part('limb',cap.dark,at(0,.139,0),.459,.085,.46,p.tilt,p.turn);
      if(hat==='cap')this.part('box',cap.base,at(0,.097,-.259),.339,.045,.255,p.tilt+.12,p.turn);
      else this.part('box','#ffd299',at(.041,.148,.227),.076,.066,.026,p.tilt,p.turn);
    }
    if(hat==='band')this.part('limb',l.accent,at(0,.102,0),.453,.056,.455,p.tilt,p.turn);
    for(const s of [-1,1]){
      this.part('facet',skin.base,at(.187*s,0,0),.092,.125,.091);
      if((t+l.phase*3)%43>1.19)this.part('facet','#292126',at(.083*s,.012,.184),.05,.058,.035);
    }
    this.part('facet',skin.light,at(0,-.036,.199),.093,.093,.081);
  }

  draw(l:Look,p:Pose,t:number,host=false){
    const {hip,chest}=p;
    this.root.makeRotationY(p.yaw).scale(this.direction.setScalar(l.stature)).setPosition(p.base);
    const head=offset(chest,0,.259,-.068*p.tilt);
    const tank=l.top==='tank', wide=l.cut==='loose'||l.cut==='cuffed';
    const shirt=host?'#236155':l.shirt.base;
    const span=l.build*(tank?.417:l.top==='hoodie'?.57:.52);
    this.bone(l.pants.base,offset(hip,0,.074,0),offset(hip,0,-.087,0),.476*l.waist,.36);
    this.bone(shirt,chest,hip,span,.349);
    this.part('round',shirt,offset(chest,0,-.042,0),span*1.11,.235,.361,0,0,p.roll);
    this.bone(l.skin.dark,head,chest,.222);
    if(l.top==='jersey'||tank||host){
      this.part('box',host?'#fff4c2':l.accent,offset(chest,0,-.146,.166),span*.69,.07,.025,0,0,tank?0:.255);
    }
    if(l.top==='hoodie')this.part('round',l.shirt.dark,offset(chest,0,-.018,-.109),.478,.273,.302);
    this.face(p,l,head,t);
    if(!host&&(!l.rental||p.rope)){
      this.part('limb','#24313a',offset(hip,0,.022,0),.484,.065,.393);
      this.part('limb',l.chalk.base,offset(hip,0,-.074,-.225),.222,.226,.17,.1,0,p.shift*.19);
      this.part('limb','#e9e2c9',offset(hip,0,.032,-.228),.24,.044,.194);
    }
    for(let i=0;i<2;i++){
      const s=i*2-1, shoulder=offset(chest,s*.211*l.build,s*p.roll,0);
      const hand=p.hands[i],shoe=p.feet[i];
      const elbow=bend(shoulder,hand,.343,v(s*(.46+p.climbing),-.5,-.93+.8*p.climbing));
      const base=offset(hip,s*.107*l.waist,0,0);
      const knee=bend(base,shoe,.455,v(s*(.26+1.48*p.climbing),.125,1));
      const width=l.build*.162;
      this.bone(tank?l.skin.base:shirt,shoulder,elbow,width*1.23);
      this.bone(l.top==='hoodie'?shirt:l.skin.base,elbow,hand,width*.888);
      this.part('round',tank?l.skin.base:shirt,shoulder,width*1.28,width*1.24,width*1.29);
      this.part('round',l.skin.base,hand,.157,.163,.145);
      if(l.tape||(!i&&l.watch))this.bone(l.tape?'#fff1d8':'#222c35',
        elbow.clone().lerp(hand,.65),elbow.clone().lerp(hand,.81),width*.99);
      const shorts=l.cut==='shorts';
      this.bone(l.pants.base,base,knee,(wide?.258:.217)*l.waist);
      this.bone(shorts?l.skin.base:l.pants.base,knee,shoe,shorts?.154:wide?.229:.182);
      if(l.patch&&i)this.part('box',l.hatColour.base,offset(knee,0,0,.096),.129,.139,.043);
      if(l.socks&&shorts){
        const sock=knee.clone().lerp(shoe,.39);
        this.bone('#fff7e2',sock,shoe,.16);
        this.bone('#226455',sock,sock.clone().lerp(shoe,.086),.17);
      }else if(wide){
        this.bone(l.pants.light,knee.clone().lerp(shoe,.72),knee.clone().lerp(shoe,.83),.218);
      }
      this.part('round','#19242c',offset(shoe,0,0,.035),.202,.16,.354,p.heel===i?-.94:0,s*.13);
      this.part('round',l.shoe,offset(shoe,0,.043,.04),.192,.117,.311,p.heel===i?-.94:0,s*.13);
      if(p.rope)this.bone('#e99336',hip,base.clone().lerp(knee,.41),.073);
    }
    if(p.load){
      const [a,b]=p.hands;
      const bar=(from:Vector3,to:Vector3,width:number,tint='#c9d1d2')=>this.bone(tint,from,to,width);
      if(p.load==='barbell'){
        const y=(a.y+b.y)/2,z=(a.z+b.z)/2;
        bar(v(-1,y,z),v(1,y,z),.05);
        for(const s of [-1,1]){
          bar(v(s*.7,y,z),v(s*.78,y,z),.46,'#e4573d');
          bar(v(s*.8,y,z),v(s*.88,y,z),.36,'#3f78b8');
        }
      }else for(const hand of [a,b]){
        bar(offset(hand,-.14,0,.03),offset(hand,.14,0,.03),.05);
        for(const s of [-1,1])bar(offset(hand,s*.09,0,.03),offset(hand,s*.18,0,.03),.19,'#27323a');
      }
    }
    if(p.chalk)for(let i=0;i<6;i++){
      const f=(t*.075+i*.32)%1;
      const dust=offset(p.hands[1],(i-3)*.065*f,.36*f,.08);
      this.part('facet','#fff9ee',dust,.048*(1-f),.041*(1-f),.042*(1-f));
    }
    if(p.impact>.34&&!p.rope)for(let i=0;i<6;i++){
      this.part('facet','#ffedd6',v((i-2.5)*.218,.15*p.impact,.21*Math.sin(i)),.065,.062,.062);
    }
    const crown=offset(head,0,.376,0).applyMatrix4(this.root);
    const belt=hip.clone().applyMatrix4(this.root);
    this.root.identity();
    if(p.celebrate)for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      this.part('facet','#ffcd41',offset(crown,Math.sin(a)*.48,.48*p.celebrate,Math.cos(a)*.48),.097,.15,.097);
    }
    return {crown,belt};
  }
}

const right=new Vector3(1,0,0);
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
const offset=(a:Vector3,x:number,y:number,z:number)=>v(x,y,z).add(a);

// Two equal bone lengths. Project the desired bend perpendicular to the limb.
function bend(a:Vector3,b:Vector3,length:number,pole:Vector3){
  const ray=b.clone().sub(a);
  const span=ray.length();
  ray.normalize();
  pole.addScaledVector(ray,-pole.dot(ray)).normalize();
  return a.clone().lerp(b,.5).addScaledVector(pole,Math.sqrt(Math.max(0,length*length-span*span*.25)));
}
