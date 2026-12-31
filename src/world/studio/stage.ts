import {
  CanvasTexture, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, WebGLRenderer
} from 'three';
import { smooth } from '../art';
import type { Design } from '../characters/cast';
import { Form, release, tau, v } from '../characters/form';
import { figure } from '../characters/model';
import { holds, onWall, type Clip } from '../characters/motion';
import { previous } from './previous';

export type Mode='Single'|'Lineup'|'Compare';
function softShadow(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d')!;
  const g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#29190cd9');g.addColorStop(.56,'#2818095c');g.addColorStop(1,'#20180400');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  return new MeshBasicMaterial({transparent:true,depthWrite:false,map:new CanvasTexture(c)});
}
const shade=softShadow();
function shadow(parent:Group,w:number,h:number,y:number){
  const s=new Mesh(new PlaneGeometry(w,h),shade);
  s.rotation.x=-Math.PI/2;
  s.position.y=y;
  parent.add(s);
  return s;
}
function podium(){
  const base=new Form();
  base.rings('#354d44',[[-.105,.668,.668],[-.081,.71,.71],[-.028,.708,.708]],72);
  base.rings('#c78044',[[-.071,.711,.711],[-.055,.711,.711]],72);
  base.rings('#d59959',[[-.04,.712,.712],[-.014,.715,.715],[-.006,.707,.707]],72);
  base.rings('#eac594',[[-.01,.708,.708],[0,.701,.701]],72);
  base.rings('#e0b37e',[[0,.643,.643],[.001,.643,.643]],72);
  base.rings('#f1ce9f',[[.001,.635,.635],[.002,.635,.635]],72);
  for(let i=0;i<60;i++){
    const a=tau*i/60;
    base.box(i?'#ac7747':'#de592c',.669*Math.sin(a),.0009,.669*Math.cos(a),i%5?.004:.01,.001,i%5?.015:.033,0,a);
  }
  base.bake();shadow(base,2.14,2.14,-.108);
  return base;
}
function boulder(){
  const panel=new Form();
  panel.box('#915a38',0,1.48,.52,1.374,2.96,.092);
  panel.box('#855739',0,.051,.46,1.408,.098,.185);
  panel.box('#e2a467',0,.097,.46,1.408,.027,.194);
  for(const s of [-1,1]){
    panel.box(s===1?'#91b2a5':'#a0beb0',.332*s,1.48,.455,.66,2.952,.074);
    panel.box('#c2874e',.678*s,1.48,.461,.035,2.965,.091);
  }
  panel.box('#edc18a',0,2.97,.492,1.412,.042,.142);
  for(let j=0;j<17;j++)for(let n=-3;n<=3;n++)panel.ball('#537069',n*.175,j*.174+.09,.418,.009,.01,.006,0,0,0,true);
  for(const [k,p] of holds.entries()){
    const w=k===8?.193:k<4?.089:.125;
    panel.ball('#a7361c',p.x,p.y-.02,p.z+.031,w,.066,.072,0,.22,.1,true);
    panel.ball('#f77034',p.x,p.y,p.z+.013,w,.067,.068,.15,0,.22*Math.sin(k*124));
    panel.ball('#613b2a',p.x,p.y,p.z-.052,.012,.012,.007);
  }
  panel.bake();
  const face=panel.children[0] as Mesh;
  const material=face.material= new MeshBasicMaterial({vertexColors:true,transparent:true,opacity:1});
  return {panel,material,face};
}
function bench(){
  const seat=new Form();
  for(const s of [-1,1]){
    seat.box('#bb7845',0,.436,.087*s,.98,.06,.162);
    seat.box('#365756',s*.37,.21,0,.073,.412,.312);
    seat.box('#263b3b',s*.37,.02,0,.081,.04,.339);
  }
  seat.bake();return seat;
}

function display(d:Design,old=false){
  const root=new Group(),rotor=new Group(),base=podium();
  const actor=old?previous(d):figure(d);
  const {panel,material,face}=boulder();
  const seat=bench();
  const smudge=shadow(rotor,.92,.68,.003);
  const contact=[shadow(rotor,.29,.43,.004),shadow(rotor,.29,.43,.004)];
  root.add(base,rotor);rotor.add(actor.root,seat,panel);
  panel.scale.setScalar(d.height);
  seat.scale.setScalar(old?1:d.height);
  const draw=(clip:Clip,time:number,angle:number)=>{
    const wall=onWall(clip);
    const p=actor.pose(clip,time);
    rotor.rotation.y=angle;
    panel.visible=wall;
    seat.visible=clip==='Rest';
    if(wall){
      const alpha=1-.77*smooth((Math.cos(angle)+.19)/.46);
      material.opacity=alpha;material.depthWrite=true;
      face.castShadow=false;
    }
    smudge.visible=!wall;
    for(let j=0;j<2;j++){
      const foot=p.feet[j];
      const pool=contact[j];
      pool.visible=!old&&foot.y<.23;
      pool.position.x=foot.x*d.height;
      pool.position.z=(foot.z+.045)*d.height;
      pool.scale.setScalar(Math.max(.01,1-(foot.y-.09)*3));
    }
  };
  return {root,draw,d,dispose(){
    material.dispose();release(base);release(panel);release(seat);
    for(const s of [smudge,...contact])s.geometry.dispose();
    if(old)actor.root.traverse(m=>{if('dispose' in m && typeof m.dispose==='function')m.dispose()});
    else release(actor.root);
    root.removeFromParent();
  }};
}

export function studio(canvas:HTMLCanvasElement){
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=PCFShadowMap;
  const world=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.01,50);
  const key=new DirectionalLight(0xffedd5,2.52);
  key.position.set(-3.2,5.6,4.1);
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-4.8,right:4.8,top:4.8,bottom:-4.8,near:.1,far:18});
  key.shadow.normalBias=.009;
  key.shadow.bias=-.00012;
  key.shadow.radius=2.3;
  const rim=new DirectionalLight(0xffedcb,2.41);
  rim.position.set(1.2,3,-3);
  const fill=new DirectionalLight(0xdff1ff,.68);
  fill.position.set(3,1,3);
  world.add(key,fill,rim,new HemisphereLight(0xfff6ed,0xffddca,1.63));
  const actors:ReturnType<typeof display>[]=[];
  const old=new Map<number,ReturnType<typeof display>>();
  let w=1,h=1;
  function portrait(m:ReturnType<typeof display>,out:HTMLCanvasElement){
    const cam=new OrthographicCamera(-.316,.316,.323,-.309,.01,30);
    cam.position.set(0,1.735,4);cam.lookAt(0,1.611,0);
    const scale=m.root.scale.x;
    m.root.position.set(0,0,0);
    m.root.scale.setScalar(1/m.d.height);
    m.draw('Idle',.016,.39);
    renderer.setSize(180,180,false);
    for(const actor of actors)actor.root.visible=actor===m;
    for(const actor of old.values())actor.root.visible=false;
    renderer.render(world,cam);
    out.width=out.height=180;
    // After the first displayed frame the renderer also applies display scaling.
    // Fit the full drawing buffer into the same thumbnail at any pixel ratio.
    out.getContext('2d')!.drawImage(canvas,0,0,out.width,out.height);
    m.root.scale.setScalar(scale);
    w=0;
  }
  function set(d:Design,out:HTMLCanvasElement){
    const i=d.index;
    const m=display(d);
    actors[i]?.dispose();old.get(i)?.dispose();old.delete(i);
    actors[i]=m;world.add(m.root);
    portrait(m,out);
  }
  function render(mode:Mode,i:number,clip:Clip,u:number,angle:number,tilt:number,zoom:number,panX:number,panY:number){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    if(w!==width||h!==height){
      w=width;h=height;
      renderer.setPixelRatio(Math.min(2,devicePixelRatio));
      renderer.setSize(w,h,false);
    }
    if(mode==='Compare'&&!old.has(i)){
      const m=display(actors[i].d,true);old.set(i,m);world.add(m.root);
    }
    for(const a of [...actors,...old.values()])a.root.visible=false;
    const group=mode==='Lineup'?actors:mode==='Single'?[actors[i]]:[old.get(i)!,actors[i]];
    const full=mode==='Lineup',multi=mode!=='Single',wall=onWall(clip);
    const base=full?1.075:Math.max(.92,actors[i].d.height);
    const unit=wall?3.53:clip==='Rest'?2.12:clip==='Send'?2.71:2.48;
    const pitch=Math.cos(tilt);
    const center=(wall?1.445:clip==='Rest'?.70:clip==='Send'?1:.897)*base;
    const interval=wall?1.94:full?1.615:1.985;
    const padding=multi?1.104:1;
    const span=Math.max(unit*base*padding,interval*group.length*h/w)/zoom;
    const visible=span*w/h;
    const spacing=Math.min(interval*1.5,visible/group.length);
    const cx=-panX*visible,cy=center+panY*span/Math.max(.36,pitch)-(multi?.046:0)*span;
    camera.left=-visible/2;camera.right=-camera.left;
    camera.top=span/2;camera.bottom=-camera.top;
    camera.position.set(cx,cy+Math.sin(tilt)*10,10*pitch);
    camera.lookAt(cx,cy,0);camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const coords=group.map((m,n)=>{
      m.root.visible=true;
      m.root.position.x=(n-(group.length-1)*.5)*spacing;
      m.draw(clip,u,angle);
      return v(m.root.position.x,-.115,.59).project(camera);
    });
    renderer.render(world,camera);
    return coords;
  }
  return {render,set};
}
