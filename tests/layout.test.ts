import { describe, expect, it } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { Gesture, GymCamera } from '../src/world/orbit/camera';
import { visibleFrom, wallBank } from '../src/world/orbit/wall';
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
      visible.push(visibleFrom(normal,direction(view)));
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
    const route={id:'test',name:'Test',zoneId:zone.id,lane:0,grade:3,colour:'#fd613f',
      revision:0,attempts:0,sends:0,pending:null};
    bank.sync(route);
    const original=bank.lanes.get('test')!;
    bank.sync({...route,revision:1,pending:{grade:4,colour:'#ffd03b'}});
    expect(bank.lanes.get('test')!.mesh).toBe(original.mesh);
    bank.sync({...route,revision:1,grade:4,colour:'#ffd03b'});
    expect(bank.lanes.get('test')!.holds).not.toEqual(original.holds);
    expect(original.mesh.parent).toBeNull();
  });
});
