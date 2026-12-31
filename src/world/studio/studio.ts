import { clamp } from '../art';
import { cast, design, lookCount, roles } from '../characters/cast';
import { icon, alpine } from './graphics';
import { clips, onWall, seconds, type Clip } from '../characters/motion';
import { studio, type Mode } from './stage';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const canvas=el<HTMLCanvasElement>('scene'),seek=el<HTMLInputElement>('seek');
const guide=el<HTMLDialogElement>('guide');
const views:Mode[]=['Single','Lineup','Compare'];
const speeds=[.25,.5,1,2];
const digits=(n:number)=>String(n).padStart(2,'0');
const pressed=(button:Element,value:boolean)=>button.setAttribute('aria-pressed',String(value));
const choose=(id:string,i:number)=>[...el(id).children].forEach((b,n)=>pressed(b,i===n));
function button(id:string,markup:string,fn:()=>void){
  const b=document.createElement('button');b.innerHTML=markup;b.onclick=fn;
  el(id).appendChild(b);
  return b;
}

function start(){
  const stage=studio(canvas);
  alpine(el('landscape'));
  for(const item of document.querySelectorAll<HTMLElement>('[data-icon]'))item.innerHTML=icon(item.dataset.icon!,item.id==='help'?22:19);
  let mode:Mode='Single',who=0,clip:Clip='Idle',time=0,speed=1;
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,turning=false;
  let angle=.36,tilt=.161,zoom=1,dx=0,dy=0,dirty=true;
  const variants=cast.map(()=>0);
  const portraits:HTMLCanvasElement[]=[];
  function home(){
    angle=onWall(clip)?Math.PI-.48:.36;tilt=onWall(clip)?.093:.161;
    dx=dy=0;zoom=1;auto(false);
  }
  function auto(on:boolean){
    turning=on;pressed(el('spin'),on);dirty=true;
  }
  function setPlay(go:boolean){
    playing=go;dirty=true;
    const name=go?'Pause':'Play';
    el('play').innerHTML=icon(name);
    el('play').setAttribute('aria-label',name+' animation');
    el('play').title=name+' (Space)';
  }
  function inspect(){
    const d=design(who,variants[who]);
    el('role').textContent=d.role;el('name').textContent=d.name;
    el('note').textContent=d.note;
    el('gear').innerHTML=d.kit.map((item,i)=>'<span><b style="background:'+ [d.shirt,d.pants,d.shoe][i]+'"></b>'+item+'</span>').join('');
    el('variant').textContent='Look '+digits(variants[who]+1);
    choose('cast',who);dirty=true;
  }
  function setMode(view:Mode){
    mode=view;document.body.dataset.mode=mode;
    choose('modes',views.indexOf(mode));
    el('labels').replaceChildren();
    if(view==='Lineup')cast.forEach(({name},i)=>{
      const b=button('labels',name,()=>{select(i);setMode('Single')});
      b.title='Inspect '+name;
      pressed(b,i===who);
    });
    if(view==='Compare')for(const name of ['Current gym','New design'])button('labels',name,()=>{}).disabled=true;
    home();
  }
  function select(index:number){
    who=index;inspect();
    if(mode==='Lineup')setMode('Single');
  }
  function variant(step:number){
    const next=(variants[who]+lookCount+step)%lookCount;
    variants[who]=next;
    stage.set(design(who,next),portraits[who]);
    inspect();
  }
  function showMotion(next:Clip){
    if(onWall(next)!==onWall(clip)){clip=next;home()}
    clip=next;time=0;choose('clips',clips.indexOf(clip));
    el('total').textContent=seconds[clip].toFixed(2)+'s';dirty=true;
  }
  cast.forEach((person,i)=>{
    const b=button('cast','<canvas aria-hidden="true"></canvas><span><strong>'+person.name+'</strong><small>'+roles[i]+'</small></span>'+icon('right',17),()=>select(i));
    const portrait=b.querySelector('canvas')!;
    portrait.style.background=person.backdrop;
    portraits.push(portrait);
    stage.set(design(i),portrait);
  });
  views.forEach(m=>button('modes',icon(m,17)+m,()=>setMode(m)));
  clips.forEach(m=>button('clips',icon(m,22)+m,()=>showMotion(m)));
  speeds.forEach((s,i)=>button('speeds',s+'×',()=>{speed=s;choose('speeds',i)}));
  choose('speeds',2);inspect();setMode('Single');showMotion('Idle');setPlay(playing);
  el('play').onclick=()=>setPlay(!playing);
  seek.oninput=()=>{time=Number(seek.value)/1000;setPlay(false)};
  el('prior').onclick=()=>variant(-1);el('next').onclick=()=>variant(1);
  el('random').onclick=()=>variant(1+crypto.getRandomValues(new Uint8Array(1))[0]%(lookCount-1));
  el('help').onclick=()=>guide.showModal();
  el('close').onclick=()=>guide.close();
  guide.addEventListener('click',e=>{if(e.target===guide&&e.clientX<guide.getBoundingClientRect().left)guide.close()});
  el('spin').onclick=()=>auto(!turning);el('home').onclick=home;
  function magnify(factor:number,x=.5,y=.5){
    const prev=zoom;
    zoom=clamp(zoom*factor,.57,mode==='Lineup'?1.85:4.8);
    dx=(dx-x+.5)*zoom/prev+x-.5;
    dy=(dy-y+.5)*zoom/prev+y-.5;
    dirty=true;
  }
  el('minus').onclick=()=>magnify(1/1.22);el('plus').onclick=()=>magnify(1.22);
  canvas.onwheel=e=>{
    e.preventDefault();
    const r=canvas.getBoundingClientRect();
    magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?14:1),-200,200)*.00142),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
  };
  const touches=new Map<number,PointerEvent>();
  function center(){
    const [a,b=a]=touches.values();
    return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,span:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);auto(false);
  };
  canvas.onpointermove=e=>{
    const last=touches.get(e.pointerId);
    if(!last)return;
    const a=center();
    touches.set(e.pointerId,e);
    const b=center(),r=canvas.getBoundingClientRect();
    if(touches.size>1||e.shiftKey||e.buttons===2){
      dx+=(b.x-a.x)/r.width;dy+=(b.y-a.y)/r.height;
      if(a.span>2)magnify(b.span/a.span,(b.x-r.left)/r.width,(b.y-r.top)/r.height);
    }else{
      angle+=(b.x-a.x)*.012;tilt=clamp(tilt+(b.y-a.y)*.006,.012,1.16);
    }
    dirty=true;
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{touches.delete(e.pointerId)};
  addEventListener('keydown',e=>{
    if(guide.open||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.target===seek&&e.key.startsWith('Arrow'))return;
    switch(e.key){
      case ' ':setPlay(!playing);break;
      case '0':home();break;
      case '+':case '=':magnify(1.2);break;
      case '-':magnify(1/1.2);break;
      case 'ArrowLeft':angle-=.18;break;
      case 'ArrowRight':angle+=.18;break;
      case 'ArrowUp':tilt=clamp(tilt+.07,.012,1.16);break;
      case 'ArrowDown':tilt=clamp(tilt-.07,.012,1.16);break;
      default:if(/^[1-5]$/.test(e.key))select(Number(e.key)-1);else return;
    }
    e.preventDefault();dirty=true;
  });
  new ResizeObserver(()=>{dirty=true}).observe(canvas);
  let prev=performance.now();
  function loop(now:number){
    const dt=clamp((now-prev)/1000,0,.08);prev=now;
    if((playing||turning||dirty)&&!guide.open){
      if(playing)time=(time+speed*dt/seconds[clip])%1;
      if(turning)angle+=dt*.59;
      const coords=stage.render(mode,who,clip,time,angle,tilt,zoom,dx,dy);
      const labels=el('labels').children;
      for(let i=0;coords&&i<labels.length;i++){
        const label=labels[i] as HTMLElement;
        label.style.left=(50+coords[i].x*50)+'%';
        label.style.top=Math.min(50-coords[i].y*50+1.55,90)+'%';
      }
      el('now').textContent=(time*seconds[clip]).toFixed(2)+'s';
      seek.value=String(Math.round(time*1000));
      seek.style.setProperty('--progress',time*100+'%');
      dirty=false;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

try {start()} catch(error){
  el('error').hidden=false;
  el('error').textContent='The 3D studio could not start. Check that WebGL 2 is enabled. '+String(error);
  throw error;
}
