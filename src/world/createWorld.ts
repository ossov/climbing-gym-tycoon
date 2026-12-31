import type { CreateWorld, GameState, WallZone } from '../shared/contract';
import { add, clamp, iso, lerp, line, poly, rect, smooth, type Ctx, type Pt } from './art';
import { room, frontDesk } from './interior';
import { drawPerson, receptionist } from './people';
import { paintSky } from './valley';
import { holdsFor } from './walls';

const bounds = { left:-842, top:-360, width:1930, height:1215 };
const centre:Pt=[120,181];
const ratio = () => Math.min(2,window.devicePixelRatio || 1);

function bubble(c:Ctx, p:Pt, text:string, width:number, occupied:number[][]) {
  c.save();
  c.font='bold 12px "Segoe UI", Arial, sans-serif';
  const size=c.measureText(text).width+22;
  const x=clamp(p[0]-size/2,8,width-size-8), y=p[1]-34;
  if(occupied.length>=2 || y<82 || occupied.some(([a,b,w])=>Math.abs(y-b)<42&&a+w+6>x&&a<x+size+6)){
    c.restore(); return;
  }
  occupied.push([x,y,size]);
  rect(c,'#142c3436',x+1,y+3,size,27,10);
  rect(c,'#fff9e8',x,y,size,27,10);
  poly(c,'#fff9e8',[p[0]-5,y+26],[p[0]+6,y+26],[p[0]-1,y+33]);
  c.textBaseline='middle'; c.fillStyle='#203b38';
  c.fillText(text,x+11,y+13.5);
  c.restore();
}

export const createWorld:CreateWorld = (container, layout) => {
  const surface=document.createElement('canvas');
  surface.setAttribute('aria-label','Isometric climbing gym. Drag to pan, scroll to zoom, select a climber or route.');
  surface.tabIndex=0;
  surface.style.touchAction='none';
  const c=surface.getContext('2d',{alpha:false})!;
  container.append(surface);
  const sky=document.createElement('canvas');
  const scene=document.createElement('canvas');
  const walls=layout.zones.filter((z):z is WallZone=>z.kind==='wall');
  const byId=new Map(walls.map(w=>[w.id,w]));
  const targets=new Map<string,Pt[]>();
  const humans=new Map<number,Pt>();
  const walking=new Map<number,Pt>();
  let width=0,height=0, scale=1, panX=0,panY=0, zoom=1;
  let midX=0,midY=0;
  let cacheKey='';
  let selected:number|null=null, highlighted:string|null=null, dialogue=true;
  let select:(id:number|null)=>void=()=>{};
  let choose:(id:string)=>void=()=>{};
  let drawnTick=-1, displayTime=0;
  let hoverRoute:string|null=null, hoverHuman:number|null=null;

  function sizeScene(state:Readonly<GameState>) {
    const density=zoom>=1.52?2:1.25;
    const key=density+'-'+state.routes.map(r=>r.id+r.revision+r.grade+r.colour+!!r.pending).join(',');
    if(cacheKey===key) return;
    cacheKey=key;
    scene.width=bounds.width*density; scene.height=bounds.height*density;
    const pen=scene.getContext('2d')!;
    pen.scale(density,density);
    pen.translate(-bounds.left,-bounds.top);
    room(pen,walls,state.routes);
    targets.clear();
    for (const route of state.routes) {
      const w=byId.get(route.zoneId)!;
      targets.set(route.id,holdsFor(w,route).map(h=>h.p));
    }
  }
  function resize() {
    width=container.clientWidth; height=container.clientHeight;
    const d=ratio();
    if(!width||!height) return;
    surface.width=sky.width=Math.round(width*d);
    surface.height=sky.height=Math.round(height*d);
    const brush=sky.getContext('2d')!;
    brush.scale(d,d);
    paintSky(brush,width,height);
    const small=width<720;
    const safeTop=small?105:76, bottom=small?83:86;
    const fit=Math.min(width/(small?1510:1780),Math.max(200,height-safeTop-bottom)/992);
    scale=Math.max(.22, fit);
    midX=width/2;midY=(height+safeTop-bottom)/2;
    constrain();
  }
  function constrain(){
    const hx=scale*zoom*780,hy=scale*zoom*524;
    panX=clamp(panX,-hx,hx);panY=clamp(panY,-hy,hy);
  }
  const screen=(p:Pt):Pt=>[midX+panX+(p[0]-centre[0])*scale*zoom,midY+panY+(p[1]-centre[1])*scale*zoom];
  const world=(x:number,y:number):Pt=>[centre[0]+(x-midX-panX)/(scale*zoom),centre[1]+(y-midY-panY)/(scale*zoom)];
  function zoomAt(factor:number,x=midX,y=midY) {
    const next=clamp(zoom*factor,.65,3.5);
    panX=x-midX-(x-midX-panX)*next/zoom;
    panY=y-midY-(y-midY-panY)*next/zoom;
    zoom=next;constrain();
  }
  function hit(x:number,y:number) {
    const [px,py]=world(x,y);
    let distance=1;
    hoverRoute=null;hoverHuman=null;
    for (const [id,p] of humans) {
      const d=Math.hypot((px-p[0])/Math.max(17,10/(scale*zoom)),(py-p[1])/39);
      if(d<distance) { distance=d;hoverHuman=id; }
    }
    if(hoverHuman===null) {
      distance=27;
      for(const [id,points] of targets) for(const p of points) {
        const d=Math.hypot(px-p[0],py-p[1]);
        if(d<distance) {distance=d;hoverRoute=id;}
      }
    }
    surface.style.cursor=hoverRoute||hoverHuman?'pointer':'grab';
  }
  let press:Pt|null=null, moved=false;
  const pointers=new Map<number,Pt>();
  surface.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    surface.setPointerCapture(e.pointerId);
    const p:Pt=[e.offsetX,e.offsetY];
    pointers.set(e.pointerId,p);
    press=p; moved=pointers.size>1;
    surface.style.cursor='grabbing';
  });
  surface.addEventListener('pointermove',e=>{
    const p:Pt=[e.offsetX,e.offsetY];
    const prev=pointers.get(e.pointerId);
    if(!prev||!press) {hit(...p);return;}
    if(pointers.size===2) {
      const other=Array.from(pointers.entries()).find(([id])=>id!==e.pointerId)![1];
      const d=(a:Pt)=>Math.max(1,Math.hypot(a[0]-other[0],a[1]-other[1]));
      zoomAt(d(p)/d(prev),...lerp(p,other,.5));
    } else {
      moved ||= Math.hypot(press[0]-p[0],press[1]-p[1])>4;
      if(moved) {panX+=p[0]-prev[0];panY+=p[1]-prev[1];constrain();}
    }
    pointers.set(e.pointerId,p);
  });
  surface.addEventListener('pointerup',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.delete(e.pointerId);
    if(!moved && press){
      hit(e.offsetX,e.offsetY);
      if(hoverRoute) choose(hoverRoute);
      else select(hoverHuman);
    }
    if(!pointers.size)press=null;
    surface.style.cursor='grab';
  });
  surface.addEventListener('pointercancel',()=>{pointers.clear();press=null;});
  surface.addEventListener('pointerleave',()=>{hoverRoute=hoverHuman=null;});
  surface.addEventListener('wheel',e=>{
    e.preventDefault();
    zoomAt(Math.exp(-clamp(e.deltaY,-120,120)*.0016),e.offsetX,e.offsetY);
  },{passive:false});
  resize();
  new ResizeObserver(resize).observe(container);

  return {
    render(state,dt) {
      if(!width||!height)return;
      sizeScene(state);
      if(drawnTick!==state.tick) { drawnTick=displayTime=state.tick; }
      else displayTime=state.tick+Math.min(.99,displayTime-state.tick+dt*10*state.speed);
      const d=ratio();
      c.setTransform(1,0,0,1,0,0);
      c.drawImage(sky,0,0);
      c.setTransform(d,0,0,d,0,0);
      c.save();
      c.translate(...screen([0,0]));
      c.scale(scale*zoom,scale*zoom);
      c.drawImage(scene,bounds.left,bounds.top,bounds.width,bounds.height);
      const selectedRoute=hoverRoute||highlighted;
      if(selectedRoute) {
        const points=targets.get(selectedRoute);
        if(points) {
          line(c,'#ffffbd8a',7,...points);
          for(const p of points) {
            c.strokeStyle='#fff7cd'; c.lineWidth=2.22;
            c.beginPath();c.arc(...p,11,0,Math.PI*2);c.stroke();
          }
        }
      }
      humans.clear();
      const visitors=[...state.customers].sort((a,b)=>
        a.position.x+a.position.z-b.position.x-b.position.z);
      const speeches:[Pt,string][]=[];
      let desk=false;
      function deskLayer(){
        receptionist(c,displayTime);
        frontDesk(c);
        desk=true;
      }
      for(const person of visitors) {
        const {x,z}=person.position;
        if(!desk&&x+z+21>=32.5)deskLayer();
        const profile=state.profiles[person.id];
        const route=state.routes.find(r=>r.id===person.routeId);
        const wall=byId.get(person.zoneId||'');
        const mat=x+12<4.8||z+9<4.85;
        const destination=iso(x+12,z+9,mat?.22:0);
        const p=lerp(walking.get(person.id)??destination,destination,1-Math.exp(-dt*18));
        walking.set(person.id,p);
        const mark=drawPerson(c,person,profile,wall,route,p,displayTime,person.id===(hoverHuman??selected));
        humans.set(person.id,mark);
        if(dialogue && person.speechUntil>state.tick && person.id!==selected) {
          speeches.push([screen(add(mark,0,-43)),person.speech]);
        }
      }
      if(!desk)deskLayer();
      for (const id of walking.keys()) if(!humans.has(id))walking.delete(id);
      c.restore();
      const hours=(8+state.tick/600)%24;
      const night=smooth((hours-17.5)/3)+1-smooth((hours-5)/3);
      if(night>0) {
        const glow=c.createRadialGradient(width*.5,height*.5,10,width*.5,height*.5,width*.65);
        glow.addColorStop(0,'rgba(69,43,76,'+night*.16+')');
        glow.addColorStop(1,'rgba(15,35,72,'+night*.66+')');
        c.fillStyle=glow; c.fillRect(0,0,width,height);
      }
      const occupied:number[][]=[];
      for(const [p,t] of speeches)bubble(c,p,t,width,occupied);
    },
    onSelectCustomer(fn) {select=fn;},
    onSelectRoute(fn) {choose=fn;},
    focusRoute(id) {highlighted=id;},
    focusCustomer(id) {selected=id;},
    zoom(factor) {zoomAt(factor);},
    recenter() {panX=panY=0;zoom=1;},
    setDialogue(value) { dialogue=value; },
  };
};
