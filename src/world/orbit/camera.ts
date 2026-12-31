import { MathUtils, OrthographicCamera, Vector2, Vector3 } from 'three';
import type { GymLayout, RoomPlan } from '../../shared/contract';

const TAU = 2 * Math.PI;
const homeAngle = Math.PI / 4;
// The original projection put 17 vertical pixels against 40 horizontal.
const homeTilt = Math.asin(17 / 40);
const minTilt = MathUtils.degToRad(8);
const maxTilt = MathUtils.degToRad(88);
const clamp = MathUtils.clamp;

type View = { yaw:number; tilt:number; zoom:number; x:number; y:number; z:number };
const home = (x=0,z=0): View => ({ yaw:homeAngle, tilt:homeTilt, zoom:1, x, y:3.1, z });

/** The pivot stays inside the floor plan. All distances here are in metres. */
export class GymCamera {
  readonly eye = new OrthographicCamera(-1,1,1,-1,.1,320);
  private current = home();
  private goal = home();
  private pivot = new Vector3();
  private pixels = 1;
  private roomHeight = 1;
  private span = 1;
  private wallHeight=0;
  /** Middle and half size of everything built. */
  private area = { x:0, z:0, halfWidth:0, halfDepth:0 };
  private width = 1;
  private height = 1;
  constructor(private layout: GymLayout) {
    this.fit([]);
  }

  /** Frame the main hall and the given rooms. */
  fit(rooms:RoomPlan[]) {
    const {width,depth,zones}=this.layout;
    const corners=[{x:-width/2,z:-depth/2},{x:width/2,z:depth/2},...rooms.flatMap(r=>r.outline)];
    const xs=corners.map(p=>p.x),zs=corners.map(p=>p.z);
    const left=Math.min(...xs),right=Math.max(...xs),back=Math.min(...zs),front=Math.max(...zs);
    this.area={x:(left+right)/2,z:(back+front)/2,halfWidth:(right-left)/2,halfDepth:(front-back)/2};
    this.wallHeight=Math.max(...[...zones,...rooms.flatMap(r=>r.zones)].map(z=>z.kind==='wall'?z.height:0));
    this.span=Math.hypot(right-left,front-back);
    this.resize(this.width,this.height);
  }

  private scale(tilt:number){
    // In plan view the projected depth of the floor is taller than the
    // isometric composition. Keep the same zoom ratio relative to that fit.
    const extent=this.span*Math.sin(tilt)+this.wallHeight*Math.cos(tilt)+1.4;
    return Math.min(this.pixels,this.roomHeight/extent);
  }

  resize(width:number,height:number) {
    this.width=width;
    this.height=height;
    this.roomHeight=Math.max(140,height-(width<720?183:190));
    this.pixels=width/(this.span+3);
    this.pixels=this.scale(homeTilt);
    const x=width/(2*this.pixels), y=height/(2*this.pixels);
    Object.assign(this.eye,{left:-x,right:x,top:y,bottom:-y});
    this.update(0);
  }

  orbit(dx:number,dy:number) {
    this.goal.yaw-=dx*TAU/Math.max(620,this.width*.92);
    this.goal.tilt=clamp(this.goal.tilt+dy*2.2/Math.max(380,this.height),minTilt,maxTilt);
  }

  // Translate parallel to the screen. This also lets a zoomed-in player
  // pan from the mats to the anchors at a low angle without overshooting.
  private shift(dx:number,dy:number) {
    const v=this.goal, c=Math.cos(v.yaw), s=Math.sin(v.yaw);
    const depth=dy*Math.sin(v.tilt);
    const {x,z,halfWidth,halfDepth}=this.area;
    v.x=clamp(v.x-dx*c-depth*s,x-halfWidth,x+halfWidth);
    v.y=clamp(v.y+dy*Math.cos(v.tilt),0,this.wallHeight);
    v.z=clamp(v.z+dx*s-depth*c,z-halfDepth,z+halfDepth);
  }

  pan(dx:number,dy:number) {
    const scale=this.scale(this.goal.tilt)*this.goal.zoom;
    this.shift(dx/scale,dy/scale);
  }

  zoom(factor:number,x=this.width/2,y=this.height/2) {
    const old=this.goal.zoom;
    this.goal.zoom=clamp(old*factor,.62,5.6);
    // Keep the point under the mouse or between the fingertips stationary.
    const change=(1/this.goal.zoom-1/old)/this.scale(this.goal.tilt);
    this.shift((x-this.width/2)*change,(y-this.height/2)*change);
  }

  /** Make a spot the middle of the view, to orbit around. Keeps the current angle. */
  focus(x:number,z:number,radius:number,y=1.6) {
    // The floor is foreshortened, so its depth needs less of the screen than its width.
    const {tilt}=this.goal;
    const zoom=Math.min(this.width/(2*radius+2),this.roomHeight/(2*radius*Math.sin(tilt)+7))/this.scale(tilt);
    Object.assign(this.goal,{x,y,z,zoom:clamp(zoom,.62,5.6)});
  }

  recenter() {
    this.goal=home(this.area.x,this.area.z);
    this.goal.yaw+=TAU*Math.round((this.current.yaw-homeAngle)/TAU);
  }

  update(dt:number) {
    const v=this.current;
    const fraction=1-Math.exp(-22*Math.max(0,dt));
    for(const key of ['yaw','tilt','zoom','x','y','z'] as const){
      const d=this.goal[key]-v[key];
      v[key]+=Math.abs(d)<.00001?d:d*fraction;
    }
    this.pivot.set(v.x,v.y,v.z);
    this.eye.position.setFromSphericalCoords(95,Math.PI/2-v.tilt,v.yaw).add(this.pivot);
    this.eye.lookAt(this.pivot);
    this.eye.zoom=v.zoom*this.scale(v.tilt)/this.pixels;
    this.eye.updateProjectionMatrix();
    this.eye.updateMatrixWorld();
  }
}

interface Touch { start:Vector2; at:Vector2; pan:boolean }

/** A tap is eligible for selection until any drag or second pointer, even if
 * the pointer comes back to the start point before release. */
export class Gesture {
  private points = new Map<number,Touch>();
  private dragged = false;
  constructor(private camera:GymCamera) {}

  begin(id:number,p:Vector2,pan:boolean) {
    if(!this.points.size)this.dragged=false;
    if(this.points.size||pan)this.dragged=true;
    this.points.set(id,{start:p,at:p,pan});
  }
  move(id:number,p:Vector2) {
    const pointer=this.points.get(id);
    if(!pointer)return false;
    if(!this.dragged && pointer.start.distanceTo(p)<5)return true;
    this.dragged=true;
    const d=p.clone().sub(pointer.at);
    if(this.points.size===2){
      const second=Array.from(this.points.values()).find(a=>a!==pointer)!.at;
      const centre=p.clone().lerp(second,.5);
      const old=second.distanceTo(pointer.at), next=second.distanceTo(p);
      this.camera.pan(d.x/2,d.y/2);
      if(old>3&&next>3)this.camera.zoom(next/old,centre.x,centre.y);
    }else if(this.points.size===1){
      if(pointer.pan)this.camera.pan(d.x,d.y);
      else this.camera.orbit(d.x,d.y);
    }
    pointer.at=p;
    return true;
  }
  end(id:number,p?:Vector2) {
    const point=this.points.get(id);
    this.points.delete(id);
    return !!(point&&p&&!this.dragged&&point.start.distanceTo(p)<5);
  }
}

export function controls(canvas:HTMLCanvasElement,camera:GymCamera,
  pick:(p:Vector2,click:boolean)=>boolean,leave:()=>void){
  const gesture=new Gesture(camera);
  const position=(e:PointerEvent)=>new Vector2(e.offsetX,e.offsetY);
  canvas.style.touchAction='none';
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.button!==2)return;
    canvas.setPointerCapture(e.pointerId);
    gesture.begin(e.pointerId,position(e),e.button===2);
    canvas.style.cursor='grabbing';
    leave();
  });
  canvas.addEventListener('pointermove',e=>{
    const p=position(e);
    if(!gesture.move(e.pointerId,p))canvas.style.cursor=pick(p,false)?'pointer':'grab';
  });
  canvas.addEventListener('pointerup',e=>{
    const p=position(e);
    if(gesture.end(e.pointerId,p))pick(p,true);
    canvas.style.cursor='grab';
  });
  const cancel=(e:PointerEvent)=>{ gesture.end(e.pointerId);canvas.style.cursor='grab'; };
  canvas.addEventListener('pointercancel',cancel);
  canvas.addEventListener('lostpointercapture',cancel);
  canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
    camera.zoom(Math.exp(-clamp(e.deltaY*unit,-125,125)*(e.ctrlKey?.009:.0021)),e.offsetX,e.offsetY);
    leave();
  },{passive:false});
}
