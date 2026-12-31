import {
  Raycaster, Scene, Vector2, Vector3,
  WebGLRenderer,
} from 'three';
import type { CreateWorld } from '../shared/contract';
import { illuminate } from './lighting';
import { controls, GymCamera } from './orbit/camera';
import { alpine } from './orbit/alpine';
import { stringLights } from './orbit/festival';
import { crowd } from './orbit/climber';
import { labels } from './orbit/labels';
import { gradeSigns } from './orbit/grades';
import { caption, conversation } from './orbit/social';
import { gymFloor, valley, windows } from './orbit/setting';
import { decor, pickFurniture } from './orbit/decor';
import { wallFade } from './orbit/fade';
import { wallBank } from './orbit/wall';
import { motionClock } from './orbit/motionClock';

export const createWorld:CreateWorld = (container, layout) => {
  const scene=new Scene();
  const renderer=new WebGLRenderer({antialias:true,alpha:false,stencil:true});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','3D climbing gym. Drag to orbit and tilt. Right-drag or use two fingers to pan. Scroll or pinch to zoom.');
  container.append(canvas);
  const camera=new GymCamera(layout);
  const overlay=labels(container,camera.eye);
  const updateLight=illuminate(scene,renderer);
  const landscape=valley(layout);
  const renderValley=alpine(renderer);
  const room=decor();
  scene.add(gymFloor(layout),landscape.group,room);
  const banks=layout.zones.filter(w=>w.kind==='wall').map(wallBank);
  const fairy=stringLights(banks);
  const panes=windows(layout);
  for(const wall of [...banks,...panes])scene.add(wall.mesh);
  scene.add(fairy.group,fairy.desk);
  const fades=[...banks.map(b=>b.fade),...panes.map(wallFade),
    wallFade({mesh:fairy.group,normal:new Vector3(0,0,1)})];
  const guests=crowd(banks);
  const grades=gradeSigns(camera.eye,banks.reduce((n,b)=>n+b.zone.spots.length,0));
  scene.add(guests.mesh,grades.mesh);

  let width=0,height=0;
  let selected:number|null=null,highlighted:string|null=null,dialogue=true;
  let hoverCustomer:number|null=null,hoverRoute:string|null=null;
  let select:(id:number|null)=>void=()=>{};
  let choose:(id:string)=>void=()=>{};
  let fixture:ReturnType<typeof pickFurniture>=null;
  const animation=motionClock();
  const towardEye=new Vector3();
  const ray=new Raycaster();

  function resize(){
    width=container.clientWidth; height=container.clientHeight;
    if(!width||!height)return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    renderer.setPixelRatio(Math.min(1.5,dpr));
    renderer.setSize(width,height,false);
    camera.resize(width,height);
    overlay.resize(width,height,dpr);
  }
  new ResizeObserver(resize).observe(container);
  resize();

  function clearHover(){hoverCustomer=null;hoverRoute=null;}
  function pick(p:Vector2,click:boolean){
    clearHover();
    if(!width||!height)return false;
    if(click)fixture=null;
    ray.setFromCamera(new Vector2(2*p.x/width-1,1-2*p.y/height),camera.eye);
    hoverRoute=overlay.hit(p)??null;
    // If a visitor covers part of a badge, the exposed ink is still clickable.
    hoverCustomer=hoverRoute?guests.onSign(ray):overlay.hitsCustomer(p);
    if(hoverCustomer!==null){
      hoverRoute=null;
      if(click)select(hoverCustomer);
      return true;
    }
    const furniture=!hoverRoute?pickFurniture(room,ray):null;
    if(furniture){
      if(click){select(null);fixture=furniture;}
      return true;
    }
    if(!hoverRoute){
      let best=Infinity;
      for(const bank of banks){
        if(!bank.fade.interactive)continue;
        for(const [id,lane] of bank.lanes){
          const first=ray.intersectObject(lane.mesh)[0];
          if(first&&first.distance<best){best=first.distance;hoverRoute=id;}
        }
      }
      // Small holds still need a comfortable touch target at room scale.
      if(!hoverRoute){
        best=10;
        for(const bank of banks)if(bank.fade.interactive){
          for(const [id,lane] of bank.lanes)for(const hold of lane.holds){
            const d=overlay.screen(hold).distanceTo(p);
            if(d<best){best=d;hoverRoute=id;}
          }
        }
      }
    }
    if(click){
      if(hoverRoute)choose(hoverRoute);
      else select(null);
    }
    return !!hoverRoute;
  }
  controls(canvas,camera,pick,clearHover);

  return {
    render(state,dt){
      if(!width||!height)return;
      camera.update(dt);
      camera.eye.getWorldDirection(towardEye).negate();
      let changed=false;
      for(const route of state.routes){
        if(banks.find(w=>w.zone.id===route.zoneId)?.sync(route))changed=true;
      }
      const {day,lamps}=updateLight(state.tick,changed);
      const pixels=height*camera.eye.zoom/(camera.eye.top-camera.eye.bottom);
      fairy.update(lamps,pixels);
      for(const fade of fades)fade.update(towardEye,dt);
      landscape.update(towardEye,day);
      const time=animation(state.tick,state.speed,dt);

      const lanes=banks.flatMap(b=>Array.from(b.lanes.values()));
      overlay.begin(grades.update(lanes,hoverRoute??highlighted,width,height,dt));
      if(fixture)overlay.fixture(fixture.name,fixture.point);
      const chat=conversation(state);
      const line=dialogue?caption(state,chat):undefined;
      guests.draw(state,time,dt,(g,feet,head)=>{
        overlay.customer(g,feet,head,g.id===(hoverCustomer??selected),
          line?.id===g.id&&g.id!==selected?line.text:'');
      },chat);
      renderValley(towardEye,width/height,state.tick);
      renderer.render(scene,camera.eye);
    },
    onSelectCustomer(fn){select=fn;},
    onSelectRoute(fn){choose=fn;},
    focusRoute(id){highlighted=id;if(id!==null)fixture=null;},
    focusCustomer(id){selected=id;if(id!==null)fixture=null;},
    zoom(factor){camera.zoom(factor);},
    recenter(){camera.recenter();clearHover();fixture=null;},
    setDialogue(value){dialogue=value;},
  };
};
