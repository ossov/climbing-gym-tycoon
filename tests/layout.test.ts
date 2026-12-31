import { openingDay, tick } from '../src/sim/game';
import { crowd } from '../src/world/orbit/climber';
import { design, guestDesign, lookCount, roles } from '../src/world/characters/cast';
import { updateTalk, oneLiner } from '../src/sim/dialogue';
import { caption, conversation } from '../src/world/orbit/social';
import { visitorPose } from '../src/world/orbit/visitor';
import { motionClock } from '../src/world/orbit/motionClock';
import { breakPlan, seatOffset } from '../src/world/orbit/breaks';
import { leadDesign, leadPartners } from '../src/world/characters/cast';
import { figure } from '../src/world/characters/model';
import { release, v } from '../src/world/characters/form';
import { routeMotion, seatedFall, sequence } from '../src/world/orbit/technique';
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
import { gradeLayout } from '../src/world/orbit/grades';
import { wallBank } from '../src/world/orbit/wall';
import { GYM_LAYOUT, spectatorBench } from '../src/world/layout';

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
    // The weekday rush arrives after work.
    while(state.tick<7800&&state.customers.length<30)tick(state,GYM_LAYOUT);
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

  it('allows simple routes to stay simple and removes flags when the footholds support the reach',()=>{
    const {banks,state}=fullGym();
    const g={...state.customers[0],completes:true};
    const d=design(0);
    const slab=banks.find(b=>b.zone.id==='slab')!;
    for(const lane of slab.lanes.values()){
      expect(sequence(g,d,lane).steps.every(m=>m.type==='reach')).toBe(true);
    }
    const lane=banks.find(b=>b.zone.id==='vert')!.lanes.get('vert1')!;
    const plan=sequence(g,d,lane);
    expect(plan.flag).toBeGreaterThan(0);
    const grips=lane.grips.map((grip,i)=>({...grip,x:i%2?-.276:.276}));
    expect(sequence(g,d,{...lane,grips}).flag).toBe(-1);
  });

  it('crosses only onto a usable hold, then matches there before releasing the upper hand',()=>{
    const {banks,state}=fullGym();
    const g:Customer={...state.customers[0],activity:'climbing',completes:true};
    const bank=banks.find(b=>b.zone.id==='cave')!,lane=bank.lanes.get('cave1')!,d=design(0);
    const plan=sequence(g,d,lane);
    const cross=plan.steps.find(s=>s.type==='cross')!;
    const unwind=plan.steps.find(s=>s.type==='uncross')!;
    expect(unwind.n).toBe(cross.n+1);
    const narrow=lane.grips.map(grip=>({...grip,width:.21}));
    expect(sequence(g,d,{...lane,grips:narrow}).cross).toBe(-1);
    const elapsed=unwind.start+(unwind.end-unwind.start)*.49;
    const m=routeMotion(g,d,bank,lane,new Vector3(),.079+(.93-.079)*elapsed/plan.length);
    expect(m.technique).toBe('match');
    const target=lane.holds[cross.n+plan.gap+2];
    for(const hand of m.f.hands){
      const palm=hand.clone().add(new Vector3(0,.07,.06)).multiplyScalar(d.height)
        .applyAxisAngle(new Vector3(0,1,0),m.yaw).add(m.base);
      expect(palm.distanceTo(target)).toBeLessThan(.157);
    }
  });

  it('keeps three contacts while chalking and skips a rest without a bag or reliable grip',()=>{
    const {banks,state}=fullGym();
    const g:Customer={...state.customers[0],activity:'climbing',completes:true};
    const bank=banks.find(b=>b.zone.id==='rope')!,lane=bank.lanes.get('rope0')!,d=design(0);
    const plan=sequence(g,d,lane);
    const pause=plan.steps.find(s=>s.type==='chalk')!;
    expect(pause).toBeDefined();
    const poses=[.01,.49,.99].map(t=>{
      const u=(pause.start+t*(pause.end-pause.start))/plan.length;
      return routeMotion(g,d,bank,lane,new Vector3(),.079+u*(.93-.079));
    });
    const free=poses[1].chalkHand,other=1-free;
    for(const pose of poses){
      expect(pose.f.hands[other].distanceTo(poses[0].f.hands[other])).toBeLessThan(.001);
      pose.f.feet.forEach((foot,i)=>expect(foot.distanceTo(poses[0].f.feet[i])).toBeLessThan(.001));
    }
    expect(poses[1].f.hands[free].z).toBeLessThan(poses[1].f.hip.z-.15);
    expect(poses[1].f.dust).toBeGreaterThan(0);
    const grips=lane.grips.map(grip=>({...grip,positive:false}));
    expect(sequence(g,d,{...lane,grips}).chalk).toBe(-1);
    expect(sequence(g,design(2),lane).chalk).toBe(-1);
  });

  it('matches the real finish at both heights and never seats a belayed climber',()=>{
    const {banks,state}=fullGym();
    const g:Customer={...state.customers[0],activity:'climbing',completes:true};
    const types=new Set<boolean>();
    for(const bank of banks)for(const lane of bank.lanes.values()){
      for(const d of [design(3),design(4)]){
        const m=routeMotion(g,d,bank,lane,new Vector3(),1);
        for(const wrist of m.f.hands){
          const contact=wrist.clone().add(new Vector3(0,.07,.06)).multiplyScalar(d.height)
            .applyAxisAngle(new Vector3(0,1,0),m.yaw).add(m.base);
          expect(contact.distanceTo(lane.holds[lane.holds.length-1])).toBeLessThan(.13);
        }
      }
      for(const profile of Object.values(state.profiles)){
        const seated=seatedFall({...g,completes:false,highPoint:undefined,id:profile.id},guestDesign(profile),lane);
        if(bank.zone.discipline==='boulder')types.add(seated);
        else expect(seated).toBe(false);
      }
    }
    expect(types.size).toBe(2);
  });

  it('keeps floor rests against real benches and all visitors out of the middle when sitting',()=>{
    const {state}=fullGym();
    const d=design(0);
    const [a,b]=state.customers;
    const zones=GYM_LAYOUT.zones;
    const gallery=zones.find(z=>z.id==='gallery')!.spots;
    const poses=new Set<string>();
    state.customers=[a,b];
    for(const [i,g] of [a,b].entries()){
      delete g.sideline;
      delete g.waiting;delete g.visit;delete g.brushing;
      Object.assign(g,{activity:'resting',zoneId:'gallery',routeId:null,duration:60,
        ticksLeft:30,position:gallery[i],destination:gallery[i]});
    }
    const ids:[number,number]=[Math.min(a.id,b.id),Math.max(a.id,b.id)];
    state.social={bonds:{},nextTalk:0};
    expect(seatOffset(state,a)).toBe(0);
    state.social.bonds[ids.join('/')]={ids,meetings:3,visitsTogether:2,climbs:1,lastMet:100,visits:[2,2]};
    expect(gallery[1].x+seatOffset(state,b)-gallery[0].x-seatOffset(state,a)).toBeCloseTo(.82);
    for(let t=0;t<120;t+=10){
      const pos=v(a.position.x,0,a.position.z);
      const p=visitorPose(a,d,t+30,pos);
      poses.add(p.technique);
      if(p.technique==='floor'){
        expect(p.f.lean).toBeLessThan(0);
        expect(p.base.z).toBeCloseTo(spectatorBench.galleryZ-spectatorBench.halfDepth-.204*d.height);
        expect(p.yaw).toBeCloseTo(Math.PI);
        const rail=GYM_LAYOUT.zones.find(z=>z.id==='rail')!.spots[0];
        const other=visitorPose({...a,zoneId:'rail',destination:rail,position:rail},d,t+30,v(rail.x,0,rail.z));
        expect(other.base.x).toBeCloseTo(spectatorBench.railX-spectatorBench.halfDepth-.204*d.height);
        expect(other.yaw).toBeCloseTo(-Math.PI/2);
        expect(p.f.hip.y).toBeLessThan(.16);
      }
      for(const zoneId of ['lounge','chalk','rail','warmup']){
        const g={...a,zoneId,destination:{x:.2,z:-1.3}};
        expect(breakPlan(g,d,t).floor).toBe(false);
      }
    }
    for(const activity of ['floor','phone','water','tape','Rest'])expect(poses.has(activity)).toBe(true);
  });

  it('pins the active autobelay to the animated harness and parks it when empty',()=>{
    const {banks,state}=fullGym();
    const bank=banks.find(b=>b.zone.id==='auto')!;
    const lane=bank.lanes.get('auto0')!,line=lane.belay!;
    const model=crowd(banks),pos=bank.zone.spots[0];
    const guest:Customer={...state.customers[0],activity:'climbing',routeId:'auto0',zoneId:'auto',
      position:pos,destination:pos,completes:true,duration:100,ticksLeft:60};
    const d=guestDesign(state.profiles[guest.id]),rig=figure(d,true);
    for(const [i,remaining] of [82,61,26,2,43,32,20,9,1].entries()){
      if(i===4){guest.activity='celebrating';guest.duration=43}
      guest.ticksLeft=remaining;
      model.draw({...state,customers:[guest]},state.tick+i,1/60,()=>{});
      const pose=visitorPose(guest,d,state.tick+i,v(pos.x,.207,pos.z),bank);
      rig.root.position.copy(pose.base);rig.root.rotation.y=pose.yaw;
      rig.pose(pose.clip,pose.phase,pose.f);
      const clip=rig.belt.localToWorld(v(0,.008,.151));
      expect(line.localToWorld(v(0,.5)).distanceTo(clip)).toBeLessThan(.0001);
      expect(line.localToWorld(v(0,-.5)).distanceTo(lane.anchor)).toBeLessThan(.0001);
      expect(lane.connector!.localToWorld(v(0,.061)).distanceTo(clip)).toBeLessThan(.0001);
      const other=bank.lanes.get('auto1')!;
      expect(other.belay!.localToWorld(v(0,.5)).distanceTo(other.parked!)).toBeLessThan(.0001);
    }
    model.draw({...state,customers:[]},state.tick+9,1/60,()=>{});
    expect(line.localToWorld(v(0,.5)).distanceTo(lane.parked!)).toBeLessThan(.0001);
    release(rig.root);
  });

  it('keeps the original looks, with independently recognisable returning visitors',()=>{
    expect(lookCount).toBeGreaterThanOrEqual(24);
    for(const [i,kind] of roles.entries()){
      const looks=Array.from({length:lookCount},(_,variant)=>design(i,variant));
      expect(new Set(looks.map(d=>d.style)).size).toBeGreaterThanOrEqual(6);
      expect(new Set(looks.map(d=>[d.style,d.shirt,d.skin,d.hair].join())).size).toBe(lookCount);
      const p={kind,look:32717};
      expect(guestDesign(p)).toEqual(guestDesign({...p}));
      expect(guestDesign(p).seed).toBe(p.look);
    }
  });

  it('drops a knee only with opposing footholds and keeps the opposite hand fixed',()=>{
    const {banks,state}=fullGym();
    const bank=banks.find(b=>b.zone.id==='cave')!,lane=bank.lanes.get('cave0')!;
    const g:Customer={...state.customers[0],activity:'climbing',completes:true};
    const d=design(0),plan=sequence(g,d,lane);
    const step=plan.steps.find(s=>s.type==='drop knee')!;
    expect(step).toBeDefined();
    expect(sequence(g,d,{...lane,grips:lane.grips.map(h=>({...h,x:0}))}).drop).toBe(-1);
    expect(sequence(g,d,{...lane,wall:{...lane.wall,angle:'vertical'}}).drop).toBe(-1);
    expect(sequence(g,design(1),lane).drop).toBe(-1);
    const poses=[0,.5].map(t=>routeMotion(g,d,bank,lane,new Vector3(),
      .079+.851*(step.start+t*(step.end-step.start))/plan.length));
    const lead=poses[1].f.drop.indexOf(1);
    expect(lead).toBeGreaterThanOrEqual(0);
    const contact=(k:number,p:Vector3)=>p.clone().applyAxisAngle(new Vector3(0,1,0),poses[k].yaw).add(poses[k].base);
    for(const key of ['feet','hands'] as const){
      const points=poses.map((pose,i)=>contact(i,pose.f[key][1-lead]));
      expect(points[0].distanceTo(points[1])).toBeLessThan(.001);
    }
  });

  it('plants the pivot toe and keeps the knee on a continuous arc through release',()=>{
    const {banks,state}=fullGym();
    const g:Customer={...state.customers[0],activity:'climbing',completes:true};
    let tested=0;
    for(const d of [design(0),design(2),design(4)]){
      const rig=figure(d,true);
      for(const bank of banks)for(const lane of bank.lanes.values()){
        const plan=sequence(g,d,lane),step=plan.steps.find(s=>s.type==='drop knee');
        if(!step)continue;
        tested++;
        const index=(step.n+plan.gap)%2===0?1:0;
        let pivot:Vector3|undefined,prev:Vector3|undefined;
        for(let i=0;i<=100;i++){
          const u=.079+.851*(step.start+i*.01*(step.end-step.start))/plan.length;
          const m=routeMotion(g,d,bank,lane,v(),u);
          rig.pose('Climb',u,m.f);
          const world=(p:Vector3)=>p.clone().multiplyScalar(d.height).applyAxisAngle(v(0,1),m.yaw).add(m.base);
          const {calf,shoe}=rig.parts[index];
          const toe=world(v(index?.012:-.012,-.06,d.index===2?.186:.17)
            .applyQuaternion(shoe.quaternion).add(shoe.position));
          const knee=world(calf.position);
            if(i===50){
              const hip=rig.parts[index].thigh.position;
              const inward=(index?1:-1)*(hip.x-calf.position.x);
              expect(inward).toBeGreaterThan(.07);
              expect(calf.position.z).toBeGreaterThan(hip.z);
              expect(calf.position.y).toBeLessThan(shoe.position.y);
            }
          pivot??=toe;
          expect(pivot.distanceTo(toe)).toBeLessThan(.0001);
          if(prev)expect(prev.distanceTo(knee)).toBeLessThan(.04);
          expect(calf.scale.y).toBeCloseTo(1,3);
          prev=knee;
        }
      }
      release(rig.root);
    }
    expect(tested).toBeGreaterThan(5);
  });

  it('keeps sub-tick time on irregular frames, pauses, and seeks',()=>{
    const advance=motionClock();
    expect(advance(10,1,0)).toBe(10);
    expect(advance(10,1,.084)).toBeCloseTo(10.84);
    expect(advance(11,1,.023)).toBeCloseTo(11.07);
    expect(advance(11,0,.2)).toBeCloseTo(11.07);
    expect(advance(11,2,.019)).toBeCloseTo(11.45);
    expect(advance(8,1,.1)).toBe(8);
  });

  it('keeps authored adult partners on one scale outside the random visitor pool',()=>{
    const tall=leadDesign(0),short=leadDesign(1);
    expect(tall.height/short.height).toBeCloseTo(74/59,5);
    expect(leadPartners.map(p=>p.age)).toEqual([22,26]);
    for(const d of [tall,short]){
      expect(guestDesign({kind:d.role,look:d.seed}).lead).toBeUndefined();
      const rig=figure(d);
      expect(rig.root.scale.y).toBe(d.height);
      release(rig.root);
    }
  });

  it('uses a double dyno only across a real gap and distinguishes a catch from a miss',()=>{
    const {banks,state}=fullGym();
    const bank=banks.find(b=>b.zone.id==='cave')!,lane=bank.lanes.get('cave1')!;
    const g:Customer={...state.customers[0],id:3,activity:'climbing',completes:true};
    const d=design(0),plan=sequence(g,d,lane),step=plan.steps.at(-1)!;
    expect(step.type).toBe('dyno');
    for(const b of banks)for(const l of b.lanes.values()){
      if(l!==lane)expect(sequence(g,d,l).dyno).toBe(-1);
    }
    const holds=lane.holds.map(p=>p.clone());
    holds.at(-1)!.y=holds.at(-2)!.y+.41;
    expect(sequence(g,d,{...lane,holds}).dyno).toBe(-1);
    const grips=lane.grips.map(h=>({...h}));
    grips.at(-1)!.positive=false;
    expect(sequence(g,d,{...lane,grips}).dyno).toBe(-1);
    const mid=routeMotion(g,d,bank,lane,new Vector3(),.079+.851*(step.start+step.end)/2/plan.length);
    const up=new Vector3(0,1,0);
    const world=(p:Vector3,m:typeof mid)=>p.clone().applyAxisAngle(up,m.yaw).add(m.base);
    for(const limb of [...mid.f.hands,...mid.f.feet]){
      expect(Math.min(...lane.holds.map(p=>p.distanceTo(world(limb,mid))))).toBeGreaterThan(.21);
    }
    for(const completes of [true,false]){
      const end=routeMotion({...g,completes},d,bank,lane,new Vector3(),1);
      for(const hand of end.f.hands){
        expect(world(hand,end).distanceTo(lane.holds.at(-1)!)<.2).toBe(completes);
      }
    }
    bank.sync({...lane.route,grade:2,revision:1});
    expect(sequence(g,d,bank.lanes.get('cave1')!).dyno).toBe(-1);
  });

  it('lets three nearby visitors take turns on a shared break without touching the save',()=>{
    const {state}=fullGym();
    const spots=GYM_LAYOUT.zones.find(z=>z.id==='gallery')!.spots;
    state.tick=58*40;
    state.customers=state.customers.slice(0,3).map((g,i)=>({...g,activity:'resting',zoneId:'gallery',
        routeId:null,visit:undefined,sideline:undefined,waiting:undefined,brushing:undefined,position:spots[i],destination:spots[i],duration:60,ticksLeft:40}));
    state.social={bonds:{},nextTalk:0};
    const turns=new Set<number>();
    let order:number[]=[];
    for(let t=0;t<30;t++){
      updateTalk(state,false);
      const before=JSON.stringify(state);
      const chat=conversation(state)!;
      if(t===0)order=chat.people.map(c=>c.id);
      expect(chat.people.map(c=>c.id)).toEqual(order);
      const line=caption(state,chat);
      if(line)turns.add(line.id);
      for(const g of state.customers){
        const pose=visitorPose(g,guestDesign(state.profiles[g.id]),state.tick,new Vector3(),undefined,chat);
        expect(pose.clip).toBe('Rest');
        expect(pose.technique).toBe(g.id===chat.people[chat.turn].id?'talk':'listen');
      }
      expect(JSON.stringify(state)).toBe(before);
      state.tick++;
      for(const c of state.customers)c.ticksLeft--;
    }
    expect(turns.size).toBe(3);
    expect(conversation(state)).toBeUndefined();
    state.tick=2400;
    for(const g of state.customers)g.ticksLeft=15;
    updateTalk(state,false);
    expect(conversation(state)).toBeUndefined();
    for(const [i,g] of state.customers.entries()){g.ticksLeft=50;g.position={x:i*5,z:0}}
    updateTalk(state,false);
    expect(conversation(state)).toBeUndefined();
  });

  it('lets the first speaker finish a thought while both people are still on break',()=>{
    const {state}=fullGym();
    const spots=GYM_LAYOUT.zones.find(z=>z.id==='lounge')!.spots;
    state.tick=58*120;
    state.customers=[48,51].map((id,i)=>{
      const spot=spots[i+2];
      const g=state.customers[i];
      state.profiles[id]={...state.profiles[g.id],id,kind:i?'Gym bro':'Beginner',look:i?88524:47361,project:null};
      return {...g,id,position:spot,destination:spot,zoneId:'lounge',routeId:null,
          activity:'resting',ticksLeft:45,duration:50,visit:undefined,sideline:undefined,waiting:undefined,brushing:undefined};
    });
    state.social={bonds:{},nextTalk:state.tick+90,chat:{ids:[51,48],start:state.tick,span:15,
      kind:'break',lines:['did you walk here?','yeah why','bro its cold outside']}};
    state.customers.forEach(g=>g.speechUntil=0);
    const lines=[];
    for(let t=0;t<45;t++){
      updateTalk(state,false);
      const chat=conversation(state)!;
      const line=caption(state,chat);
      if(t%15===0)expect(line).toBeUndefined();
      if(t%15===5){
        lines.push(line);
        const pose=visitorPose(state.customers[1],design(2),state.tick,new Vector3(),undefined,chat);
        expect(pose.technique).toBe(line!.id===51?'talk':'listen');
        expect(Number.isFinite(pose.f.turn)).toBe(true);
      }
      state.tick++;
      state.customers.forEach(c=>c.ticksLeft--);
    }
    expect(lines).toEqual([
      {id:51,text:'did you walk here?'},{id:48,text:'yeah why'},{id:51,text:'bro its cold outside'},
    ]);
    expect(conversation(state)).toBeUndefined();
    state.tick-=45;
    state.customers[0].ticksLeft=44;
    state.customers[1].ticksLeft=45;
    expect(conversation(state)).toBeUndefined();
  });

  it('keeps grade jokes specific to the actual boulder',()=>{
    const {state}=fullGym();
    state.tick=58*40;
    const g=state.customers[0];
    state.profiles[g.id].kind='Gym bro';
    state.customers=[g];
    for(const id of ['cave0','rope0','cave1']){
      state.social={bonds:{},nextTalk:0};
      Object.assign(g,{activity:'climbing',duration:80,ticksLeft:80,speech:'',speechUntil:0,routeId:id});
      for(let i=0;i<150&&!g.speech;i++)oneLiner(state,g,'start');
      expect(g.speech).not.toBe('');
      expect(caption(state)?.text.includes('v3')).toBe(id==='cave0');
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

  it('eases collision offsets independently of camera motion, then returns to the route',()=>{
    const layout=gradeLayout();
    const a={x:140,y:130,w:26,h:16,id:'a'};
    const b={...a,x:200,id:'b'};
    expect(layout([a,b],.016).map(r=>r.offset)).toEqual([0,0]);
    const near={...b,x:151};
    const first=layout([a,near],1/60)[1];
    expect(first.x).toBe(151);
    expect(first.offset).toBeGreaterThan(0);
    expect(first.offset).toBeLessThan(19);
    const steady=layout([a,near],1)[1];
    expect(steady.offset).toBeCloseTo(19);
    const pan=layout([a,near].map(r=>({...r,x:r.x+8,y:r.y-54})),.016)[1];
    expect(pan.x).toBe(159);
    expect(pan.y).toBeCloseTo(steady.y-54);
    const apart=layout([a,b],.016)[1];
    expect(apart.offset).toBeLessThan(steady.offset);
    expect(apart.offset).toBeGreaterThan(0);
    expect(layout([a,b],1)[1].y).toBeCloseTo(b.y);
  });

  it.each([[440,534],[1280,720]])('separates grades at minimum zoom and reserves them before speech at %i × %i',(width,height)=>{
    const {banks}=fullGym();
    const camera=new GymCamera(GYM_LAYOUT);
    camera.resize(width,height);
    camera.zoom(.1);
    const lanes=banks.flatMap(b=>Array.from(b.lanes.values()));
    const layout=gradeLayout();
    for(const tilt of [0,-1000,1000]){
      camera.orbit(0,tilt);
      for(let angle=0;angle<360;angle+=15){
        camera.update(1);
        const anchors=lanes.map(({label,route,wall})=>{
          const p=label.clone().project(camera.eye);
          return {id:route.id,x:width/2*(1+p.x),y:height/2*(1-p.y),w:wall.discipline==='boulder'?25:40,h:16};
        });
        const grades=layout(anchors,1);
        expect(grades).toHaveLength(12);
        const used=grades.map(({x,y,w,h})=>({x,y,w,h}));
        const bubble={x:width/2,y:height/2,w:112,h:28};
        expect(placeLabel(bubble,used,width,height)).toBe(true);
        expect(used.every((r,j)=>used.slice(0,j).every(other=>
          Math.abs(other.x-r.x)>=(r.w+other.w)/2||Math.abs(other.y-r.y)>=(r.h+other.h)/2))).toBe(true);
        const again=layout(anchors,.016);
        expect(again.every((r,i)=>r.x===grades[i].x&&Math.abs(r.y-grades[i].y)<.01)).toBe(true);
        camera.orbit(Math.max(620,width*.92)/24,0);
      }
    }
  });
});
