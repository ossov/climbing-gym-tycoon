import {
  Color, DirectionalLight, Fog, HemisphereLight, Raycaster, Scene, Vector2, Vector3,
  WebGLRenderer,
} from 'three';
import type { CreateWorld, Customer } from '../shared/contract';
import { controls, GymCamera } from './orbit/camera';
import { mannequin } from './orbit/climber';
import { labels } from './orbit/labels';
import { gymFloor, valley, windows } from './orbit/setting';
import { visibleFrom, wallBank } from './orbit/wall';

export const createWorld:CreateWorld = (container, layout) => {
  const scene=new Scene();
  scene.background=new Color('#c6e6e3');
  scene.fog=new Fog('#d4eced',106,145);
  const renderer=new WebGLRenderer({antialias:true,alpha:false});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','3D climbing gym. Drag to orbit and tilt. Right-drag or use two fingers to pan. Scroll or pinch to zoom.');
  container.append(canvas);
  const camera=new GymCamera(layout);
  const overlay=labels(container,camera.eye);
  const sun=new DirectionalLight('#ffe4bd',2.04);
  sun.position.set(10,19,8);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:.2,far:55});
  sun.shadow.normalBias=.035;
  sun.shadow.bias=-.0004;
  renderer.shadowMap.enabled=true;
  renderer.localClippingEnabled=true;
  const landscape=valley(layout);
  scene.add(new HemisphereLight('#fff9ef','#e1d4ce',1.81),sun,gymFloor(layout),landscape.group);
  const banks=layout.zones.filter(w=>w.kind==='wall').map(wallBank);
  const walls=[...banks,...windows(layout)];
  for(const wall of walls)scene.add(wall.mesh);
  const actor=mannequin();
  scene.add(actor.mesh);

  let width=0,height=0,person:Customer|undefined;
  let selected:number|null=null,highlighted:string|null=null,dialogue=true;
  let hoverCustomer=false,hoverRoute:string|null=null;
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

  function clearHover(){hoverCustomer=false;hoverRoute=null;}
  function pick(p:Vector2,click:boolean){
    clearHover();
    if(!width||!height)return false;
    ray.setFromCamera(new Vector2(2*p.x/width-1,1-2*p.y/height),camera.eye);
    if(person&&(overlay.hitsCustomer(p)||ray.intersectObject(actor.mesh).length)){
      hoverCustomer=true;
      if(click)select(person.id);
      return true;
    }
    hoverRoute=overlay.hit(p)??null;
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
      landscape.update(towardEye);
      for(const wall of walls)wall.mesh.visible=visibleFrom(wall.normal,towardEye);
      for(const route of state.routes)banks.find(w=>w.zone.id===route.zoneId)?.sync(route);
      if(state.tick!==lastTick||!state.speed)time=lastTick=state.tick;
      else time=Math.min(lastTick+.99,time+dt*10*state.speed);

      // Camera checkpoint: keep following one real visitor until they leave
      // or the player chooses another current visitor from the directory.
      const previous=person?.id;
      person=state.customers.find(g=>g.id===selected)??state.customers.find(g=>g.id===previous)
        ??state.customers.find(g=>g.activity==='climbing')??state.customers[0];
      actor.mesh.visible=!!person;
      overlay.begin();
      if(person){
        const zone=person.zoneId;
        const bank=banks.find(b=>b.zone.id===zone);
        actor.pose(person,state.profiles[person.id],time,bank);
        overlay.customer(person,actor.feet,actor.head,hoverCustomer||person.id===selected,
          dialogue&&person.speechUntil>state.tick&&person.id!==selected);
      }
      overlay.routes(banks,hoverRoute??highlighted);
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
