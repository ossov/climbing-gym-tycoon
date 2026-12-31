import { openingDay, tick } from '../src/sim/game';
import { crowd } from '../src/world/orbit/climber';
import { poseFor } from '../src/world/orbit/pose';
import { makeLook } from '../src/world/characters/style';
import { daylight } from '../src/world/lighting';
import { fitVisitors } from '../src/world/restore';
import type { Customer } from '../src/shared/contract';
import { describe, expect, it } from 'vitest';
import { InstancedMesh, Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { Gesture, GymCamera } from '../src/world/orbit/camera';
import { facing, wallFade } from '../src/world/orbit/fade';
import { windows } from '../src/world/orbit/setting';
import { decor, pickFurniture } from '../src/world/orbit/decor';
import { placeLabel } from '../src/world/orbit/labels';
import { wallBank } from '../src/world/orbit/wall';
import { GYM_LAYOUT } from '../src/world/layout';

describe('gym layout', () => {
  const { zones, width, depth, entrance } = GYM_LAYOUT;

  it('has unique zone ids', () => {
    expect(new Set(zones.map((z) => z.id)).size).toBe(zones.length);
  });

  it('has everything the simulation needs', () => {
    for (const kind of ['reception', 'rest', 'wall']) expect(zones.some((z) => z.kind === kind)).toBe(true);
    const walls = zones.filter((z) => z.kind === 'wall');
    for (const angle of ['slab', 'vertical', 'overhang']) expect(walls.some((w) => w.angle === angle)).toBe(true);
    for (const type of ['boulder', 'topRope', 'lead', 'autobelay']) expect(walls.some((w) => w.discipline === type)).toBe(true);
  });

  it('keeps the entrance and all standing spots inside the room', () => {
    for (const zone of zones) expect(zone.spots.length).toBeGreaterThan(0);
    for (const spot of [entrance, ...zones.flatMap((z) => z.spots)]) {
      expect(Math.abs(spot.x)).toBeLessThanOrEqual(width / 2);
      expect(Math.abs(spot.z)).toBeLessThanOrEqual(depth / 2);
    }
  });
});

describe('3D camera checkpoint', () => {
  function camera(width=1280,height=720){
    const view=new GymCamera(GYM_LAYOUT);
    view.resize(width,height);
    return view;
  }
  const direction=(view:GymCamera)=>view.eye.getWorldDirection(new Vector3()).negate();
  function pixel(view:GymCamera,point:Vector3){
    const p=point.clone().project(view.eye);
    return new Vector2(640*(1+p.x),360*(1-p.y));
  }
  it('circles continuously, stays above ground and resets to the original projection',()=>{
    const view=camera();
    const start=view.eye.position.clone();
    expect(direction(view).y).toBeCloseTo(17/40);
    const normal=new Vector3(0,0,1);
    const visible=[];
    for(let i=0;i<4;i++){
      view.orbit(1280*.92/4,0);
      view.update(1);
      visible.push(facing(normal,direction(view))===1);
    }
    expect(visible).toEqual([true,false,false,true]);
    expect(start.distanceTo(view.eye.position)).toBeLessThan(.0001);
    view.orbit(100,-10000);
    view.update(1);
    expect(direction(view).y).toBeCloseTo(Math.sin(8*Math.PI/180));
    view.orbit(0,10000);
    view.update(1);
    expect(direction(view).y).toBeCloseTo(Math.sin(88*Math.PI/180));
    view.zoom(4);view.pan(300,250);
    view.update(1);
    view.recenter();view.update(1);
    expect(start.distanceTo(view.eye.position)).toBeLessThan(.0001);
    expect(view.eye.zoom).toBeCloseTo(1);
  });

  it.each([[1280,720],[477,534]])('fits the floor at the highest tilt at %i × %i',(width,height)=>{
    const view=camera(width,height);
    view.orbit(0,1000);view.update(1);
    for(const a of [-1,1])for(const b of [-1,1]){
      const p=new Vector3(a*GYM_LAYOUT.width/2,0,b*GYM_LAYOUT.depth/2).project(view.eye);
      expect(Math.abs(p.x)).toBeLessThan(1);
      expect(Math.abs(p.y)).toBeLessThan(1-160/height);
    }
  });

  it('zooms around the pointer and tracks a right drag in screen pixels',()=>{
    const view=camera();
    const point=new Vector3(2,1,1);
    const before=pixel(view,point);
    view.zoom(1.5,before.x,before.y);view.update(1);
    expect(pixel(view,point).distanceTo(before)).toBeLessThan(.01);
    const g=new Gesture(view);
    g.begin(1,before,true);
    const target=before.clone().add(new Vector2(-35,24));
    g.move(1,target);view.update(1);
    expect(pixel(view,point).distanceTo(target)).toBeLessThan(.01);
    expect(g.end(1,target)).toBe(false);
  });

  it('rejects returned drags, cancelled pointers and both fingers after a pinch',()=>{
    const view=camera(),g=new Gesture(view),p=new Vector2(560,360),q=new Vector2(720,360);
    g.begin(1,p,false);
    expect(g.end(1,p)).toBe(true);
    g.begin(1,p,false);g.move(1,q);g.move(1,p);
    expect(g.end(1,p)).toBe(false);
    g.begin(1,p,false);
    expect(g.end(1)).toBe(false);
    g.begin(1,p,false);g.begin(2,q,false);
    g.move(1,new Vector2(490,390));g.move(2,new Vector2(830,390));
    view.update(1);
    expect(view.eye.zoom).toBeCloseTo(340/160);
    expect(pixel(view,new Vector3(0,3.1,0)).distanceTo(new Vector2(660,390))).toBeLessThan(.01);
    expect(g.end(2,q)).toBe(false);
    expect(g.end(1,p)).toBe(false);
  });

  it('keeps a reserved lane in place until a pending reset takes effect',()=>{
    const zone=GYM_LAYOUT.zones.find(w=>w.kind==='wall');
    if(!zone||zone.kind!=='wall')throw Error('Missing wall');
    const bank=wallBank(zone);
    const route={id:'test',name:'Test',zoneId:zone.id,lane:0,grade:3,colour:'#fd613f',holds:'jug' as const,
      revision:0,attempts:0,sends:0,pending:null};
    bank.sync(route);
    const original=bank.lanes.get('test')!;
    bank.sync({...route,revision:1,pending:{grade:4,colour:'#ffd03b',holds:'jug'}});
    expect(bank.lanes.get('test')!.mesh).toBe(original.mesh);
    bank.sync({...route,revision:1,grade:4,colour:'#ffd03b'});
    expect(bank.lanes.get('test')!.holds).not.toEqual(original.holds);
    expect(original.mesh.parent).toBeNull();
    bank.fade.update(bank.normal.clone().negate(),.25);
    const replacement=bank.lanes.get('test')!.mesh;
    expect(replacement.parent).toBe(bank.mesh);
    replacement.traverse(o=>{if(o instanceof Mesh)expect(o.material.opacity).toBe(.25);});
  });
});

it('has room for 12 routes and 18 distinct resting positions clear of furniture',()=>{
  const {width,depth,zones,entrance,obstacles}=GYM_LAYOUT;
  expect([width,depth]).toEqual([28,20]);
  const rest=zones.filter(z=>z.kind==='rest').flatMap(z=>z.spots);
  expect(new Set(rest.map(p=>JSON.stringify(p))).size).toBe(18);
  expect(zones.filter(z=>z.kind==='wall').flatMap(z=>z.spots)).toHaveLength(12);
  for(const p of [entrance,...zones.flatMap(z=>z.spots)]){
    expect(obstacles.some(o=>p.x>o.left&&p.x<o.right&&p.z>o.back&&p.z<o.front)).toBe(false);
  }
});

it('remaps legacy destinations and forgets old detours exactly once',()=>{
  const visitor:Customer={
    id:7,name:'Jo',position:{x:9,z:4},destination:{x:8.1,z:4.3},zoneId:'desk',
    activity:'walking',ticksLeft:0,climbsLeft:3,routeId:null,duration:0,direction:{x:-1,z:0},
    waypoints:[{x:8.5,z:4.4}],paidPrice:20,completes:false,speech:'',speechUntil:0
  };
  const [moved]=fitVisitors([visitor],GYM_LAYOUT,[]);
  expect(moved.waypoints).toBeUndefined();
  expect(visitor.waypoints).toHaveLength(1);
  expect(GYM_LAYOUT.zones.find(z=>z.id==='desk')!.spots).toContainEqual(moved.destination);
  expect(fitVisitors([moved],GYM_LAYOUT,[])[0]).toBe(moved);
  const leaving=[8,9,10].map(id=>({...visitor,id,zoneId:null,destination:{x:8.5,z:8.8}}));
  const waiting={...visitor,zoneId:'rail',destination:{x:-5.3,z:-2.4}};
  const [rerouted]=fitVisitors([waiting,...leaving],GYM_LAYOUT,[]);
  expect(rerouted.destination).toEqual(waiting.destination);
  expect(rerouted.waypoints).toBeUndefined();
  // The same temporary wait in a current save should preserve its valid path.
  expect(fitVisitors([waiting,moved],GYM_LAYOUT,[])[0]).toBe(waiting);
  for(const guest of fitVisitors(leaving,GYM_LAYOUT,[])){
    expect(guest.destination).toEqual(GYM_LAYOUT.entrance);
    expect(guest.waypoints).toBeUndefined();
  }
});

it('switches on the gym lights before dusk and repeats after midnight',()=>{
  const noon=daylight(4*600),dusk=daylight(11*600),night=daylight(15*600);
  expect(noon.lamps).toBe(0);
  expect(dusk.lamps).toBeGreaterThan(.9);
  expect(night.day).toBe(0);
  expect(night.lamps).toBe(1);
  expect(daylight(28*600)).toEqual(noon);
});

describe('Highline in 3D',()=>{
  function fullGym(){
    const state=openingDay(GYM_LAYOUT,73);
    while(state.tick<2400&&state.customers.length<30)tick(state,GYM_LAYOUT);
    expect(state.customers).toHaveLength(30);
    const banks=GYM_LAYOUT.zones.filter(z=>z.kind==='wall').map(wallBank);
    for(const route of state.routes)banks.find(b=>b.zone.id===route.zoneId)!.sync(route);
    return {banks,state};
  }

  it('draws each live visitor once without mutating the save or retaining departed visitors',()=>{
    const {banks,state}=fullGym();
    const before=JSON.stringify(state);
    const guests=crowd(banks);
    for(const customers of [state.customers,[],state.customers]){
      const ids:number[]=[];
      guests.draw({...state,customers},state.tick,1/60,(g,feet,head)=>{
        ids.push(g.id);
        expect(head.y).toBeGreaterThan(feet.y);
      });
      expect(ids).toEqual(customers.map(c=>c.id));
      guests.mesh.traverse(m=>{
        if(!(m instanceof InstancedMesh))return;
        expect(m.count).toBeLessThanOrEqual(m.instanceMatrix.count);
        expect(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite)).toBe(true);
      });
    }
    expect(JSON.stringify(state)).toBe(before);
  });

  it('matches both hands to the last real hold on all twelve routes at different statures',()=>{
    const {banks,state}=fullGym();
    const up=new Vector3(0,1,0);
    expect(banks.flatMap(b=>[...b.lanes])).toHaveLength(12);
    for(const bank of banks)for(const [id,lane] of bank.lanes){
      const g:Customer={...state.customers[0],activity:'climbing',routeId:id,zoneId:bank.zone.id,
        duration:100,ticksLeft:0,completes:true};
      for(const look of [makeLook('Comp kid',76),makeLook('Veteran',76)]){
        const pose=poseFor(g,look,0,new Vector3(),bank);
        for(const hand of pose.hands){
          const contact=hand.clone().multiplyScalar(look.stature).applyAxisAngle(up,pose.yaw).add(pose.base);
          expect(contact.distanceTo(lane.holds[lane.holds.length-1])).toBeLessThan(.16);
        }
      }
    }
  });

  it('keeps every bank drawn at all four sides and near plan view',()=>{
    const walls=GYM_LAYOUT.zones.filter(z=>z.kind==='wall').map(wallBank);
    const count=(eye:Vector3)=>walls.filter(w=>{
      const alpha=w.fade.update(eye.clone().normalize(),.25);
      expect(w.mesh.visible).toBe(true);
      expect(alpha).toBeGreaterThanOrEqual(.25);
      return alpha===1;
    }).length;
    for(const y of [.14,1,29]){
      expect(count(new Vector3(0,y,1))).toBe(3);
      expect(count(new Vector3(1,y,0))).toBe(3);
      expect(count(new Vector3(0,y,-1))).toBe(0);
      expect(count(new Vector3(-1,y,0))).toBe(0);
      expect(count(new Vector3(1,y,1))).toBe(6);
    }
  });

  it('eases all wall parts both ways in 250 ms, including ropes and window frames',()=>{
    const {banks}=fullGym();
    const sections=[...banks,...windows(GYM_LAYOUT).map(w=>({...w,fade:wallFade(w)}))];
    for(const section of sections){
      const {normal,fade,mesh}=section,back=normal.clone().negate();
      const original=new Map<Mesh,number>();
      fade.update(normal,0);
      mesh.traverse(o=>{if(o instanceof Mesh)original.set(o,o.material.opacity);});
      expect(original.size).toBeGreaterThan(0);
      expect(fade.update(back,.125)).toBeCloseTo(.625);
      expect(fade.update(back,.125)).toBe(.25);
      expect(fade.interactive).toBe(false);
      for(const [o,alpha] of original){
        expect(o.visible).toBe(true);
        if(Array.isArray(o.material))throw Error('Unexpected multi-material wall');
        expect(o.material.transparent).toBe(true);
        expect(o.material.opacity).toBeCloseTo(.25);
        expect(alpha).toBeGreaterThan(o.material.opacity);
      }
      expect(fade.update(normal,.125)).toBeCloseTo(.625);
      const before=fade.update(back,0);
      expect(fade.update(normal,.001)-before).toBeLessThan(.005);
      expect(fade.update(normal,.25)).toBe(1);
      expect(fade.interactive).toBe(true);
    }
  });

  it('keeps the staff and visitors opaque and lets rays hit furniture through the near facade',()=>{
    const {banks,state}=fullGym();
    for(const b of banks)b.fade.update(b.normal.clone().negate(),1);
    const guests=crowd(banks);
    guests.draw(state,state.tick,.016,()=>{});
    guests.mesh.traverse(o=>{
      if(o instanceof InstancedMesh&&o.material.stencilWrite){
        expect(o.material.opacity).toBe(1);
        expect(o.material.transparent).toBe(false);
      }
    });
    const room=decor();
    room.updateMatrixWorld();
    const ray=new Raycaster(new Vector3(10.5,2.5,16),new Vector3(0,-2, -11.5).normalize());
    expect(pickFurniture(room,ray)?.name).toBe('Check-in desk');
  });

  it('separates all twelve grade tags at minimum zoom around an occupied speech bubble',()=>{
    const {banks}=fullGym();
    const camera=new GymCamera(GYM_LAYOUT);
    camera.resize(1280,720);
    camera.zoom(.1);
    camera.orbit(1280*.92/8,0);
    for(let i=0;i<4;i++){
      camera.update(1);
      const used=[{x:640,y:350,w:112,h:28}];
      for(const bank of banks)for(const {label} of bank.lanes.values()){
        const p=label.clone().project(camera.eye);
        const r={x:640*(1+p.x),y:360*(1-p.y),w:35,h:14};
        expect(placeLabel(r,used,1280,720)).toBe(true);
        for(const other of used.slice(0,-1)){
          expect(Math.abs(other.x-r.x)>=(r.w+other.w)/2||Math.abs(other.y-r.y)>=(r.h+other.h)/2).toBe(true);
        }
      }
      camera.orbit(1280*.92/4,0);
    }
  });
});
