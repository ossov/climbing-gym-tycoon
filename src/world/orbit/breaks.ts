import { BatchedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, type Group, type Vector3 } from 'three';
import type { Customer, GameState } from '../../shared/contract';
import { smooth } from '../art';
import { holdPhone } from './spectators';
import { spectatorBench } from '../layout';
import type { Design } from '../characters/cast';
import { Form, v } from '../characters/form';
import { frame, sides } from '../characters/motion';
import { blendPose } from './technique';
import type { VisitorPose } from './visitor';

type Item='phone'|'snack'|'water'|'tape'|'pass'|'brush';
export type Carry={item:Item;size:number;angle:number;centre?:Vector3;rotation?:Quaternion};
const rise=(t:number,a:number,b:number)=>smooth((t-a)/(b-a));

type Prop=Item|'barbell'|'dumbbell';
function equipment(item:Prop){
  const m=new Form(),ink='#243338',paper='#fff1d3';
  if(item==='barbell'||item==='dumbbell'){
    const long=item==='barbell',half=long?1:.18;
    m.rings('#c9d1d2',[[-half,.025,.025],[half,.025,.025]],8);
    for(const s of [-1,1]){
      const mid=s*(long?.74:.135),r=long?.23:.095;
      m.rings(long?'#e4573d':'#27323a',[[mid-.04,r,r],[mid+.04,r,r]]);
      if(long)m.rings('#3f78b8',[[s*.84-.04,.18,.18],[s*.84+.04,.18,.18]]);
    }
    m.bake();
    return (m.children[0] as Mesh).geometry.rotateZ(Math.PI/2);
  }
  if(item==='phone'){
    m.box(ink,0,0,0,.105,.185,.018);
    m.box('#82bed6',0,0,-.011,.092,.162,.004);
    for(let i=0;i<3;i++)m.box(paper,0,.036-i*.028,-.014,.07,.013,.002);
    m.box('#657a86',-.027,.061,.013,.033,.034,.009);
    m.ball('#132026',-.027,.061,.018,.012,.012,.004);
  }else if(item==='brush'){
    m.box('#b27541',0,.083,0,.034,.291,.024);
    m.box('#ebb566',0,.205,0,.055,.091,.029);
    for(let i=-2;i<=2;i++)m.box(paper,0,.205+i*.017,.032,.051,.014,.04);
  }else if(item==='snack'){
    m.box('#9e532e',0,.013,0,.057,.149,.033);
    m.box('#ef7a27',0,-.019,0,.068,.098,.045);
    m.box('#fff6bd',0,-.022,0,.071,.031,.048);
    m.box('#fdcb45',0,.031,0,.075,.016,.049);
  }else if(item==='water'){
    m.rings('#187c8c',[[-.127,.044,.044],[-.114,.053,.053],[.087,.053,.053],[.116,.031,.031]]);
    m.rings(paper,[[-.033,.054,.054],[.009,.054,.054]]);
    m.rings(ink,[[.109,.034,.034],[.145,.034,.034]]);
  }else if(item==='tape'){
    m.rings(paper,[[-.024,.043,.043],[.024,.043,.043]]);
    m.rings('#927851',[[.024,.024,.024],[.026,.024,.024]]);
    m.box(paper,-.048,0,0,.092,.031,.006);
  }else{
    m.box(paper,0,0,0,.13,.009,.084);
    m.box('#257164',0,.006,-.019,.122,.005,.021);
  }
  m.bake();return (m.children[0] as Mesh).geometry;
}

// One shared draw batch. No object or texture creation on every sip.
export function accessories(capacity=32){
  const batch=new BatchedMesh(capacity*2,12000,0,new MeshLambertMaterial({vertexColors:true,flatShading:true}));
  batch.perObjectFrustumCulled=batch.frustumCulled=batch.sortObjects=false;
  const items=new Map((['phone','snack','water','tape','pass','brush','barbell','dumbbell'] as const).map(k=>{
    const geo=equipment(k);const id=batch.addGeometry(geo);geo.dispose();return [k,id] as const;
  }));
  const slots=Array.from({length:capacity*2},()=>batch.addInstance(items.get('phone')!));
  const matrix=new Matrix4(),q=new Quaternion(),up=v(1,0,0);
  let count=0;
  function place(root:Group,item:Prop,point:Vector3,rotation:Quaternion,size:number){
    matrix.compose(point,rotation,v(size,size,size)).premultiply(root.matrixWorld);
    const id=slots[count++];
    batch.setGeometryIdAt(id,items.get(item)!);batch.setVisibleAt(id,true);batch.setMatrixAt(id,matrix);
  }
  function add(root:Group,p:VisitorPose){
    if(p.load){
      const hands=p.f.hands,scale=1/root.scale.y;
      if(p.load==='barbell')place(root,'barbell',hands[0].clone().lerp(hands[1],.5),q.identity(),scale);
      else for(const hand of hands)place(root,'dumbbell',hand,q.identity(),scale);
      return;
    }
    if(!p.carry||p.carry.size<.01)return;
    const {item,size,angle,centre,rotation}=p.carry;
    const point=centre??p.f.hands[0].clone().add(item==='pass'?v(0,-.018,.057):v(.017,.035,.036));
    place(root,item,point,rotation??q.setFromAxisAngle(up,angle),size);
  }
  return {batch,add,finish(){for(let i=count;i<slots.length;i++)batch.setVisibleAt(slots[i],false);count=0}};
}

export function seatOffset(state:Readonly<GameState>,g:Customer){
  if(g.activity!=='resting'||!(g.zoneId==='gallery'||g.zoneId==='rail'))return 0;
  const key=g.zoneId==='rail'?'z':'x';
  let nearest=0,best=1;
  for(const other of state.customers){
    if(g===other||g.zoneId!==other.zoneId||other.activity!=='resting')continue;
    const dx=other.position[key]-g.position[key];
    const link=state.social?.bonds[Math.min(g.id,other.id)+'/'+Math.max(g.id,other.id)];
    if(Math.abs(dx)>1.6||!link||link.meetings<=best)continue;
    best=link.meetings;nearest=dx;
  }
  return Math.sign(nearest)*Math.max(0,(Math.abs(nearest)-.82)/2);
}

export function breakPlan(g:Customer,d:Design,started:number){
  const code=(d.seed+Math.floor(started/10))%12;
  const couch=g.zoneId==='lounge'&&g.destination.z>5;
  const bench=g.zoneId==='gallery'||(g.zoneId==='rail'&&g.destination.z>0);
  // Only a real bench can back a floor rest. The centre aisle and the
  // temporary standing spots never create a seated pose.
  const intent=g.visit?.intent;
  const floor=bench&&[4,8,11].includes(code);
  if(intent){
    const item:Item|undefined=intent==='phone'||intent==='snack'||intent==='water'||intent==='tape'?intent:undefined;
    const board=g.zoneId==='warmup'&&intent==='hangboard';
    return {couch,bench,board,item,floor:floor&&(intent==='recover'||intent==='company')};
  }
  // A break already in progress in an older save has no recorded intention.
  const board=g.zoneId==='warmup'&&g.position.x>12&&d.height>.91&&d.index!==1&&g.duration>=50;
  const item:Item|undefined=couch?(['phone','snack','water',undefined] as const)[code%4]:
    code===0||code===1?'water':code===2?'tape':(bench||floor)&&code===3?'phone':undefined;
  return {couch,bench,floor,board,item};
}

export function checkIn(p:VisitorPose,d:Design,t:number){
  const tap=rise(t,.08,.43)*(1-rise(t,.67,.963)),f=p.f;
  f.hands[0].lerp(v(-.17/d.height,1.31/d.height,.42/d.height),tap);
  f.palm[0]=-1.38*tap;f.grip[0]=.78*tap;
  f.nod=.36*tap-.12*Math.sin(t*6);
  f.lean+=.135*tap;
  p.carry={item:'pass',size:rise(t,0,.14)*(1-rise(t,.85,1)),angle:0};
  p.technique='check in';
}

export function breakPose(p:VisitorPose,g:Customer,d:Design,t:number,started:number,offset:number,talking:boolean){
  const f=p.f,{couch,floor,board,item}=breakPlan(g,d,started);
  const doing=rise(t,.09,.31)*(1-rise(t,.73,.93));
  if(g.zoneId==='warmup'){
    p.base.y=.064;
    if(board){
      // Hands lock on the inside pair of pockets. Let the elbows soften
      // while the feet come off the ground, then lower onto the mat.
      const approach=rise(t,0,.207)*(1-rise(t,.793,1));
      const reach=rise(t,.198,.358)*(1-rise(t,.633,.781));
      const hang=rise(t,.321,.42)*(1-rise(t,.57,.681));
      const facing=Math.atan2(13.143-g.destination.x,-8.943-g.destination.z);
      p.yaw=t>.6?Math.PI+(facing-.03)*rise(t,.74,.826):facing+(Math.PI-facing)*rise(t,.16,.249);
      p.base.lerp(v(13.143,0,-8.943),approach);
      p.base.y+=Math.max(0,2.283-1.93*d.height)*hang;
      f.hip.set(0,.928+.033*hang,0);f.turn=0;f.roll=0;f.lean=.016;f.twist=0;
      f.nod=-.38*reach;
      for(const [i,s] of sides.entries()){
        const y=Math.min(1.981,(2.298-p.base.y)/d.height);
        f.hands[i].set(s*(.261-.067*reach),.94+reach*(y-.94),.098+.158*reach);
        f.grip[i]=reach;f.palm[i]=-2.86*reach;
        f.feet[i].set(s*.104,.09+.167*hang,-.231*hang);
      }
      if(approach<1){
        const walk=frame(d,'Walk',t,(t<.5?approach:1-approach)*2.14);
        blendPose(f,walk,Math.sin(Math.PI*approach)**.42);
      }
      p.technique='hangboard';
    }else{
      p.yaw=Math.PI;
      f.hip.y-=.171*doing;f.lean+=.091*doing;f.nod-=.36*doing;
      for(const [i,s] of sides.entries()){
        f.feet[i].set(s*.128,.09+(s<0?.048:0)*doing,s*.456*doing);
        f.shoe[i]=s<0?.44*doing:0;
        f.hands[i].lerp(v(.127*s,1.754,.161),doing);
        f.palm[i]=-2.94*doing;
      }
      p.technique='yoga';
    }
    return;
  }
  if(couch){
    p.yaw=Math.PI;
    p.base.z=6.15;
    p.base.x=g.position.x<0?-2.65:1.01;
    p.base.y=.817-.466*d.height;
    for(const foot of f.feet)foot.y-=.084;
    p.technique='sofa';
  }else if(floor){
    const side=g.zoneId==='rail';
    const clearance=spectatorBench.halfDepth+.204*d.height;
    if(side){p.base.x=spectatorBench.railX-clearance;p.base.z+=offset}
    else {p.base.z=spectatorBench.galleryZ-clearance;p.base.x+=offset}
    p.base.y=0;
    f.hip.set(.014,.118,0);f.lean=-.184;f.roll=0;f.nod=-.16;
    for(const [i,s] of sides.entries()){
      // The raised edge of the landing mat is just in front of the bench.
      // Keep shoes on its lip, knees tucked and the hips on the timber.
      f.feet[i].set(-s*.066,.093+.207/d.height,(side?.463:.42)/d.height+i*.085);
      f.hands[i].set(.286*s,.378,.232);f.palm[i]=-1.28;
    }
    p.technique='floor';
  }else if(p.clip==='Rest'){
    if(g.zoneId==='gallery')p.base.x+=offset;else p.base.z+=offset;
  }
  if(!item||talking||!doing)return;
  if(item==='phone'){
    holdPhone(p,doing,(t*g.duration+d.seed%9)*.1);
    return;
  }
  const aim=rise(t,.23,.416)*(1-rise(t,.589,.764));
  const y=f.hip.y;
  const hands=f.hands;
  const face=v(.01,y+.635,.17+.295*f.lean);
  let target=v(-.078,y+.344,.392),angle=-.23;
  if(item==='water'||item==='snack'){
    angle=item==='water'?-1.56*aim:-.36*aim;
    f.lean*=1-.7*aim;
    f.nod+=(-.2-f.nod)*aim;f.turn*=1-doing;
    face.z=.189+.57*f.lean;
    target.lerp(face.add(v(-.038,-.075,item==='water'?.137:.018)),aim);
  }else{
    f.nod+=(.45-f.nod)*doing;f.turn*=1-doing;
    const scroll=.029*Math.sin(t*47);
    hands[1].lerp(v(.097,y+.35+scroll,.391),doing);
    f.palm[1]=-1.323*doing;
    if(item==='tape'){
      target.x=.002;target.y+=.041*Math.sin(t*42);angle=-.26*Math.cos(42*t);
    }
  }
  hands[0].lerp(target,doing);f.palm[0]+=(-1.74-f.palm[0])*doing;
  f.grip[0]=doing;f.dust=0;
  p.carry={item,size:rise(doing,0,.36),angle};p.technique=item;
}
