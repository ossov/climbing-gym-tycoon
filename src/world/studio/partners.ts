import { DirectionalLight, HemisphereLight, OrthographicCamera, PCFShadowMap, Scene, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { leadDesign } from '../characters/cast';
import { Form, tau, v } from '../characters/form';
import { ropeCoil } from '../characters/leadKit';
import { figure } from '../characters/model';
import { frame } from '../characters/motion';
import { alpine, icon } from './graphics';
import { shoulderInk, mothInk } from './shoulder';

const canvas=document.querySelector('canvas')!;
const el=(id:string)=>document.getElementById(id)!;
alpine(el('landscape'));
const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=PCFShadowMap;
const scene=new Scene();
const key=new DirectionalLight('#ffedda',2.23);
key.position.set(-3,5,3);
key.castShadow=true;
key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.1,far:12});
key.shadow.normalBias=.004;
key.shadow.radius=4;
const rim=new DirectionalLight('#dbeaff',1.9);
rim.position.set(3,2,-3);
scene.add(key,rim,new HemisphereLight('#fffaf2','#ffd0af',1.79));

const podium=new Form();
podium.rings('#285047',[[-.106,1.205,1.205],[-.073,1.245,1.245],[-.02,1.244,1.244]],112);
podium.rings('#c28752',[[-.038,1.247,1.247],[-.014,1.25,1.25],[0,1.239,1.239]],112);
podium.rings('#f1c387',[[0,1.238,1.238],[.001,1.238,1.238]],112);
podium.rings('#b47c4f',[[.001,1.149,1.149],[.002,1.149,1.149]],112);
podium.rings('#f8d5a4',[[.002,1.144,1.144],[.003,1.144,1.144]],112);
for(let i=0;i<96;i++){
  const a=i*tau/96;
  podium.box('#ad7545',1.19*Math.sin(a),.001,1.19*Math.cos(a),.006,.002,i%4?.016:.042,0,a);
}
podium.bake();
const rope=ropeCoil();
rope.position.set(.817,.004,.074);
scene.add(podium,rope);
const pair=([0,1] as const).map(i=>{
  const d=leadDesign(i),rig=figure(d);
  if(i){
    void shoulderInk(rig.parts[0].upper);
    mothInk(rig.parts[0].fore);
  }
  rig.root.position.set(i?.414:-.414,.009,0);
  rig.root.rotation.y=i?-.105:.094;
  scene.add(rig.root);
  return {rig,d};
});

const camera=new OrthographicCamera(-1,1,1,-1,.05,30);
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;
controls.dampingFactor=.18;
controls.maxPolarAngle=Math.PI*.495;
controls.maxZoom=9;controls.minZoom=.45;
controls.autoRotateSpeed=1.8;
const views=[
  [0,.906,.03,.098,2.27,2.76],[0,.906,Math.PI,.126,2.27,2.76],
  [.06,.907,.28,.134,1.02,1.71],[0,.87,Math.PI-.22,.194,.89,1.52],
  [.222,.951,-.94,.066,.581,.495],[.173,.168,.366,.332,.72,1.918],
  [-.411,1.622,.25,.052,.687,.66],[.105,.894,.69,.04,.379,.431]
];
const presets=[...document.querySelectorAll<HTMLButtonElement>('nav button')];
let selected=0;
function fit(i:number){
  selected=i;
  const [x,y,a,t,h,w]=views[i];
  controls.autoRotate=false;
  el('spin').setAttribute('aria-pressed','false');
  controls.enableDamping=false;controls.update();controls.enableDamping=true;
  controls.target.set(x,y,0);
  camera.position.copy(controls.target).add(v(Math.sin(a)*Math.cos(t),Math.sin(t),Math.cos(a)*Math.cos(t)).multiplyScalar(6));
  camera.zoom=2/Math.max(h,w*canvas.clientHeight/canvas.clientWidth);
  camera.updateProjectionMatrix();controls.update();
  presets.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
}
new ResizeObserver(()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setSize(w,h,false);
  camera.left=-w/h;camera.right=w/h;
  fit(selected);
}).observe(canvas);
presets.forEach((b,i)=>b.onclick=()=>fit(i));
for(const name of ['minus','plus','reset','spin'])el(name).innerHTML=icon(name);
el('reset').onclick=()=>fit(0);
el('spin').onclick=()=>{
  controls.autoRotate=!controls.autoRotate;
  el('spin').setAttribute('aria-pressed',String(controls.autoRotate));
};
function zoom(k:number){
  camera.zoom=Math.max(controls.minZoom,Math.min(controls.maxZoom,camera.zoom*k));
  camera.updateProjectionMatrix();
}
el('plus').onclick=()=>zoom(1.3);el('minus').onclick=()=>zoom(1/1.3);
let paused=false,time=0,previous=0;
el('pause').innerHTML=icon('Pause');
el('pause').onclick=()=>{
  paused=!paused;el('pause').innerHTML=icon(paused?'Play':'Pause');
  el('pause').setAttribute('aria-label',paused?'Play movement':'Pause movement');
};
window.addEventListener('keydown',e=>{
  if(e.key==='0')fit(0);
  if(e.key==='+'||e.key==='=')zoom(1.25);
  if(e.key==='-')zoom(.8);
});
function draw(now:number){
  const dt=Math.min(.1,(now-previous)*.001);
  previous=now;controls.update(dt);
  if(!paused)time+=dt;
  pair.forEach(({rig,d},i)=>{
    const u=(time/(i?6.8:7.7)+i*.37)%1;
    const f=frame(d,'Idle',u);
    const glance=Math.max(0,Math.sin(time*.71-1.1-i*.55))**3;
    f.hip.x=.012*Math.sin(tau*u);
    f.turn=.084*Math.sin(tau*u)+(i?-.54:.49)*glance;
    f.nod=-.026+(i?-.22:.22)*glance;
    f.smile=.53+glance*.57;
    f.swing*=.32;
    f.hands[1].set(.278,.851,.022+.026*Math.sin(u*tau));
    f.hands[0].set(-.278,.861,.137+.028*Math.cos(u*tau));
    if(selected===7&&i)f.hands[0].set(-.32,1.04,.39);
    rig.pose('Idle',u,f);
  });
  renderer.render(scene,camera);
  requestAnimationFrame(draw);
}
fit(0);requestAnimationFrame(draw);
