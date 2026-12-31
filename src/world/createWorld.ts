import {
  Raycaster, Scene, Vector2, Vector3,
  WebGLRenderer,
} from 'three';
import type { CreateWorld, RoomId } from '../shared/contract';
import { illuminate } from './lighting';
import { controls, GymCamera } from './orbit/camera';
import { alpine } from './orbit/alpine';
import { stringLights } from './orbit/festival';
import { crowd } from './orbit/climber';
import { labels } from './orbit/labels';
import { gymFloor, valley, windows } from './orbit/setting';
import { decor, pickFurniture } from './orbit/decor';
import { wallFade } from './orbit/fade';
import { behindWall, wallBank } from './orbit/wall';
import { buildRoom } from './orbit/rooms';
import type { Load } from './orbit/training';
import { releaseBatches } from './orbit/solids';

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
  let floor=gymFloor(layout);
  scene.add(floor,landscape.group,room);
  const banks=layout.zones.filter(w=>w.kind==='wall').map(wallBank);
  const fairy=stringLights(banks);
  let panes=windows(layout);
  for(const wall of [...banks,...panes])scene.add(wall.mesh);
  scene.add(fairy.group,fairy.desk);
  const lasting=[...banks.map(b=>b.fade),wallFade({mesh:fairy.group,normal:new Vector3(0,0,1)})];
  let paneFades=panes.map(wallFade);
  const guests=crowd(banks);
  scene.add(guests.mesh);

  const opened:RoomId[]=[];
  const furniture=[room];
  const loads:Load[]=[];
  /** Add newly built rooms, and open the hall up to them. */
  function expand(ids:readonly RoomId[]){
    const first=lastTick<0;
    for(const id of ids){
      const plan=layout.rooms.find(r=>r.id===id);
      if(!plan||opened.includes(id))continue;
      opened.push(id);
      const built=buildRoom(plan,layout);
      scene.add(built.group);
      banks.push(...built.banks);
      lasting.push(...built.fades);
      furniture.push(built.furniture);
      loads.push(...built.loads);
    }
    const plans=layout.rooms.filter(r=>opened.includes(r.id));
    for(const pane of panes)releaseBatches(pane.mesh);
    releaseBatches(floor);
    floor=gymFloor(layout,plans);
    panes=windows(layout,plans);
    paneFades=panes.map(wallFade);
    scene.add(floor,...panes.map(p=>p.mesh));
    // This board hangs where the tower's doorway goes.
    const board=room.getObjectByName('events-board');
    if(board)board.visible=!opened.includes('tower');
    landscape.clear(plans);
    camera.fit(plans);
    camera.recenter();
    if(first)camera.update(10);
  }

  let width=0,height=0;
  let selected:number|null=null,highlighted:string|null=null,dialogue=true;
  let hoverCustomer:number|null=null,hoverRoute:string|null=null;
  let select:(id:number|null)=>void=()=>{};
  let choose:(id:string)=>void=()=>{};
  let fixture:ReturnType<typeof pickFurniture>=null;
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

  const hidden=(p:Vector3)=>behindWall(banks,p,camera.eye.getWorldDirection(new Vector3()).negate());
  function clearHover(){hoverCustomer=null;hoverRoute=null;}
  function pick(p:Vector2,click:boolean){
    clearHover();
    if(!width||!height)return false;
    if(click)fixture=null;
    ray.setFromCamera(new Vector2(2*p.x/width-1,1-2*p.y/height),camera.eye);
    hoverRoute=overlay.hit(p)??null;
    if(!hoverRoute)hoverCustomer=overlay.hitsCustomer(p);
    if(hoverCustomer!==null){
      if(click)select(hoverCustomer);
      return true;
    }
    const item=hoverRoute?null:furniture.map(f=>pickFurniture(f,ray)).find(Boolean)??null;
    if(item){
      if(click){select(null);fixture=item;}
      return true;
    }
    if(!hoverRoute){
      let best=Infinity;
      for(const bank of banks){
        if(!bank.fade.interactive)continue;
        for(const [id,lane] of bank.lanes){
          const first=ray.intersectObject(lane.mesh)[0];
          if(first&&first.distance<best&&!hidden(first.point)){best=first.distance;hoverRoute=id;}
        }
      }
      // Small holds still need a comfortable touch target at room scale.
      if(!hoverRoute){
        best=10;
        for(const bank of banks)if(bank.fade.interactive){
          for(const [id,lane] of bank.lanes)for(const hold of lane.holds){
            const d=overlay.screen(hold).distanceTo(p);
            if(d<best&&!hidden(hold)){best=d;hoverRoute=id;}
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
      const grew=state.rooms.length>opened.length;
      if(grew)expand(state.rooms);
      camera.update(dt);
      camera.eye.getWorldDirection(towardEye).negate();
      let changed=grew;
      for(const route of state.routes){
        if(banks.find(w=>w.zone.id===route.zoneId)?.sync(route))changed=true;
      }
      const {day,lamps}=updateLight(state.tick,changed);
      const pixels=height*camera.eye.zoom/(camera.eye.top-camera.eye.bottom);
      fairy.update(lamps,pixels);
      for(const fade of [...lasting,...paneFades])fade.update(towardEye,dt);
      landscape.update(towardEye,day);
      if(state.tick!==lastTick||!state.speed)time=lastTick=state.tick;
      else time=Math.min(lastTick+.99,time+dt*10*state.speed);

      // A racked barbell leaves the rack while someone lifts it.
      for(const {x,z,mesh} of loads){
        mesh.visible=!state.customers.some(g=>g.activity==='training'&&g.destination.x===x&&g.destination.z===z);
      }
      overlay.begin();
      if(fixture)overlay.fixture(fixture.name,fixture.point);
      guests.draw(state,time,dt,(g,feet,head)=>{
        const active=g.id===(hoverCustomer??selected);
        if(!active&&hidden(head))return;
        overlay.customer(g,feet,head,active,
          dialogue&&g.speechUntil>state.tick&&g.id!==selected);
      });
      overlay.routes(banks,hoverRoute??highlighted,hidden);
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
