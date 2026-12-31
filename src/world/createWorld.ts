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
import { gymFloor, valley, windows } from './orbit/setting';
import { visibleFrom, wallBank } from './orbit/wall';

export const createWorld:CreateWorld = (container, layout) => {
  const scene=new Scene();
  const renderer=new WebGLRenderer({antialias:true,alpha:false});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','3D climbing gym. Drag to orbit and tilt. Right-drag or use two fingers to pan. Scroll or pinch to zoom.');
  container.append(canvas);
  const camera=new GymCamera(layout);
  const overlay=labels(container,camera.eye);
  const updateLight=illuminate(scene,renderer);
  const landscape=valley(layout);
  const renderValley=alpine(renderer);
  scene.add(gymFloor(layout),landscape.group);
  const banks=layout.zones.filter(w=>w.kind==='wall').map(wallBank);
  const walls=[...banks,...windows(layout)];
  for(const wall of walls)scene.add(wall.mesh);
  for(const bank of banks)scene.add(bank.cutaway);
  const fairy=stringLights(banks);
  scene.add(fairy.group,fairy.desk);
  const guests=crowd(banks);
  scene.add(guests.mesh);

  let width=0,height=0;
  let selected:number|null=null,highlighted:string|null=null,dialogue=true;
  let hoverCustomer:number|null=null,hoverRoute:string|null=null;
  let select:(id:number|null)=>void=()=>{};
  let choose:(id:string)=>void=()=>{};
  let lastTick=-1, time=0;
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
    ray.setFromCamera(new Vector2(2*p.x/width-1,1-2*p.y/height),camera.eye);
    hoverRoute=overlay.hit(p)??null;
    if(!hoverRoute)hoverCustomer=overlay.hitsCustomer(p);
    if(hoverCustomer!==null){
      if(click)select(hoverCustomer);
      return true;
    }
    if(!hoverRoute){
      let best=Infinity;
      for(const bank of banks){
        if(!bank.mesh.visible)continue;
        for(const [id,lane] of bank.lanes){
          const first=ray.intersectObject(lane.mesh)[0];
          if(first&&first.distance<best){best=first.distance;hoverRoute=id;}
        }
      }
      // Small holds still need a comfortable touch target at room scale.
      if(!hoverRoute){
        best=10;
        for(const bank of banks)if(bank.mesh.visible){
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
      for(const wall of walls){
        const visible=visibleFrom(wall.normal,towardEye);
        if(wall.mesh.visible!==visible)changed=true;
        wall.mesh.visible=visible;
      }
      for(const bank of banks)bank.cutaway.visible=!bank.mesh.visible;
      for(const route of state.routes){
        if(banks.find(w=>w.zone.id===route.zoneId)?.sync(route))changed=true;
      }
      const {day,lamps}=updateLight(state.tick,changed);
      const pixels=height*camera.eye.zoom/(camera.eye.top-camera.eye.bottom);
      fairy.update(lamps,pixels,banks.some(bank=>bank.zone.facing==='+z'&&bank.mesh.visible));
      landscape.update(towardEye,day);
      if(state.tick!==lastTick||!state.speed)time=lastTick=state.tick;
      else time=Math.min(lastTick+.99,time+dt*10*state.speed);

      overlay.begin();
      guests.draw(state,time,dt,(g,feet,head)=>{
        overlay.customer(g,feet,head,g.id===(hoverCustomer??selected),
          dialogue&&g.speechUntil>state.tick&&g.id!==selected);
      });
      overlay.routes(banks,hoverRoute??highlighted);
      renderValley(towardEye,width/height,state.tick);
      renderer.render(scene,camera.eye);
    },
    onSelectCustomer(fn){select=fn;},
    onSelectRoute(fn){choose=fn;},
    focusRoute(id){highlighted=id;},
    focusCustomer(id){selected=id;},
    zoom(factor){camera.zoom(factor);},
    recenter(){camera.recenter();clearHover();},
    setDialogue(value){dialogue=value;},
  };
};
