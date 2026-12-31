import {
  Plane, Raycaster, Scene, Vector2, Vector3,
  WebGLRenderer,
} from 'three';
import { zonesOf } from '../shared/contract';
import type { CreateWorld, GradeDisplay, RoomId, Vec2 } from '../shared/contract';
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
import { motionClock } from './orbit/motionClock';
import { behindWall, wallBank } from './orbit/wall';
import { buildRoom } from './orbit/rooms';
import type { Load } from './orbit/training';
import { releaseBatches } from './orbit/solids';

/** Whether a point is inside an outline, by counting the edges to one side of it. */
function contains(outline:Vec2[],{x,z}:Vec2){
  return outline.filter((a,i)=>{
    const b=outline[(i+1)%outline.length];
    return a.z>z!==b.z>z&&x<a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z);
  }).length%2===1;
}

export const createWorld:CreateWorld = (container, layout) => {
  const scene=new Scene();
  const renderer=new WebGLRenderer({antialias:true,alpha:false,stencil:true});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','3D climbing gym. Click a section to focus on it. Drag to orbit and tilt. Right-drag or use two fingers to pan. Scroll or pinch to zoom.');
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
  const grades=gradeSigns(camera.eye,zonesOf(layout).reduce((n,z)=>n+(z.kind==='wall'?z.spots.length:0),0));
  scene.add(guests.mesh,grades.mesh);

  let section:RoomId|null=null,rendered=false;
  function home(){section=null;camera.recenter();}
  const opened:RoomId[]=[];
  const furniture=[room];
  const loads:Load[]=[];
  /** Add newly built rooms, and open the hall up to them. */
  function expand(ids:readonly RoomId[]){
    const first=!rendered;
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
    home();
    if(first)camera.update(10);
  }

  let width=0,height=0;
  let selected:number|null=null,highlighted:string|null=null,dialogue=true;
  let gradeDisplay:GradeDisplay='hover';
  const pointer=new Vector2();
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

  const hidden=(p:Vector3)=>behindWall(banks,p,towardEye);
  const ground=new Plane(new Vector3(0,1,0),0);
  /** Turn the camera to the part of the gym under the pointer. */
  function focusSection(){
    let best=Infinity,point:Vector3|null=null,zone='';
    for(const bank of banks)if(bank.fade.interactive){
      const hit=ray.intersectObject(bank.mesh)[0];
      if(hit&&hit.distance<best){best=hit.distance;point=hit.point;zone=bank.zone.id;}
    }
    const floorPoint=ray.ray.intersectPlane(ground,new Vector3());
    if(floorPoint&&floorPoint.distanceTo(ray.ray.origin)<best){point=floorPoint;zone='';}
    if(!point)return;
    const {x,z}=point;
    const plan=layout.rooms.find(r=>opened.includes(r.id)&&(zone?r.zones.some(w=>w.id===zone):contains(r.outline,point)));
    if(plan&&section!==plan.id){
      // First show the whole room. Clicking again inside it picks an exact spot.
      const xs=plan.outline.map(p=>p.x),zs=plan.outline.map(p=>p.z);
      const width=Math.max(...xs)-Math.min(...xs),depth=Math.max(...zs)-Math.min(...zs);
      const tall=Math.max(3,...plan.zones.map(w=>w.kind==='wall'?w.height:0));
      camera.focus(Math.min(...xs)+width/2,Math.min(...zs)+depth/2,Math.max(tall*.6,Math.hypot(width,depth)*.5),tall*.3);
      section=plan.id;
    }else if(plan||zone||(Math.abs(x)<layout.width/2&&Math.abs(z)<layout.depth/2)){
      camera.focus(x,z,5.5,Math.max(1.4,point.y));
      section=plan?.id??null;
    }
  }
  function clearHover(){hoverCustomer=null;hoverRoute=null;}
  function pick(p:Vector2,click:boolean){
    clearHover();
    if(!width||!height)return false;
    if(click)fixture=null;
    ray.setFromCamera(new Vector2(2*p.x/width-1,1-2*p.y/height),camera.eye);
    pointer.copy(p);
    hoverRoute=gradeDisplay==='always'?overlay.hit(p)??null:null;
    // If a visitor covers part of a badge, the exposed ink is still clickable.
    hoverCustomer=hoverRoute?guests.onSign(ray):overlay.hitsCustomer(p);
    if(hoverCustomer!==null){
      hoverRoute=null;
      if(click)select(hoverCustomer);
      return true;
    }
    const item=hoverRoute?null:furniture.map(f=>pickFurniture(f,ray)).find(Boolean)??null;
    if(item){
      if(click){select(null);focusSection();fixture=item;}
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
      else {select(null);focusSection();}
    }
    const matched=!!hoverRoute;
    if(click)clearHover();
    return matched;
  }
  controls(canvas,camera,pick,clearHover);

  return {
    render(state,dt){
      if(!width||!height)return;
      const grew=state.rooms.length>opened.length;
      if(grew)expand(state.rooms);
      rendered=true;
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
      const time=animation(state.tick,state.speed,dt);

      grades.mesh.visible=gradeDisplay==='always';
      if(grades.mesh.visible){
        const lanes=banks.flatMap(b=>Array.from(b.lanes.values())).filter(l=>!hidden(l.label));
        overlay.begin(grades.update(lanes,hoverRoute??highlighted,width,height,dt));
      }else{
        overlay.begin([]);
        if(gradeDisplay==='hover'&&hoverRoute){
          const route=state.routes.find(r=>r.id===hoverRoute);
          if(route)overlay.grade(route,pointer);
        }
      }
      // A racked barbell leaves the rack while someone lifts it.
      for(const {x,z,mesh} of loads){
        mesh.visible=!state.customers.some(g=>g.activity==='training'&&g.destination.x===x&&g.destination.z===z);
      }
      if(fixture)overlay.fixture(fixture.name,fixture.point);
      const chat=conversation(state);
      const line=dialogue?caption(state,chat):undefined;
      guests.draw(state,time,dt,(g,feet,head)=>{
        const active=g.id===(hoverCustomer??selected);
        if(!active&&hidden(head))return;
        overlay.customer(g,feet,head,active,
          line?.id===g.id&&g.id!==selected?line.text:'');
      },chat);
      renderValley(towardEye,width/height,state.tick);
      renderer.render(scene,camera.eye);
    },
    onSelectCustomer(fn){select=fn;},
    onSelectRoute(fn){choose=fn;},
    focusRoute(id){highlighted=id;if(id!==null)fixture=null;},
    focusCustomer(id){selected=id;if(id!==null)fixture=null;},
    zoom(factor){clearHover();camera.zoom(factor);},
    recenter(){home();clearHover();fixture=null;},
    setDialogue(value){dialogue=value;},
    setGradeDisplay(value){gradeDisplay=value;clearHover();},
  };
};
