import { Vector2, Vector3, type Camera } from 'three';
import { gradeLabel } from '../../shared/palette';
import type { Customer } from '../../shared/contract';
import type { Bank } from './wall';

interface Rect { x:number; y:number; w:number; h:number; id?:string }
const inside=(r:Rect,p:Vector2)=>Math.abs(r.x-p.x)<r.w/2+3&&Math.abs(r.y-p.y)<r.h/2+3;
const overlaps=(a:Rect,b:Rect)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+3&&Math.abs(a.y-b.y)<(a.h+b.h)/2+2;

// Keep extra room around every badge so the outline and the tap targets
// stay distinct. Try both sides of a congested edge-on lane.
export function placeLabel(r:Rect,occupied:Rect[],width:number,height:number,avoid:Rect[]=[]){
  const {x,y}=r;
  const minY=height<450?48:width<720?107:87;
  const maxY=height-(height<450?50:80);
  for(const dx of [0,-.8,.8,-1.7,1.7]){
    r.x=x+dx*(r.w+5);
    if(r.x-r.w/2<3||r.x+r.w/2>width-3)continue;
    for(const step of [0,1,-1,2,-2,3,-3]){
      r.y=y+step*(r.h+6);
      if(r.y-r.h/2<minY||r.y+r.h/2>maxY||occupied.some(a=>overlaps(a,r))||avoid.some(a=>overlaps(a,r)))continue;
      occupied.push(r);
      return true;
    }
  }
  return false;
}

// Only type and selection marks are drawn here. All geometry, including holds,
// the avatar and the valley, lives in the WebGL scene.
export function labels(container:HTMLElement,camera:Camera) {
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:absolute;inset:0;pointer-events:none';
  canvas.setAttribute('aria-hidden','true');
  container.append(canvas);
  const c=canvas.getContext('2d')!;
  let width=0,height=0;
  const occupied:Rect[]=[];
  const point=new Vector3();
  const screen=(v:Vector3)=>{
    point.copy(v).project(camera);
    return new Vector2((1+point.x)*width/2,(1-point.y)*height/2);
  };
  const hit=(p:Vector2)=>occupied.find(r=>r.id&&inside(r,p))?.id;
  const faces:Rect[]=[];
  const people:(Rect & {guest:number; depth:number})[]=[];
  let talking=0;
  const spoken=new Set<string>();
  function hitsCustomer(p:Vector2){
    let id:number|null=null, best=Infinity;
    for(const r of people){
      if(!inside(r,p))continue;
      const d=Math.hypot((p.x-r.x)/r.w,(p.y-r.y)/r.h)+r.depth*.0003;
      if(d<best){id=r.guest;best=d;}
    }
    return id;
  }
  function resize(w:number,h:number,dpr:number){
    width=w; height=h;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    c.textAlign='center';c.textBaseline='middle';
  }
  function begin(){
    c.clearRect(0,0,width,height);
    occupied.length=0;
    people.length=faces.length=talking=0;
    spoken.clear();
  }
  function pill(r:Rect,colour:string,radius:number) {
    c.fillStyle=colour;
    c.beginPath();c.roundRect(r.x-r.w/2,r.y-r.h/2,r.w,r.h,radius);c.fill();
  }
  function fits(r:Rect){
    return r.x>=r.w/2+2&&r.x<width-r.w/2-2&&r.y>r.h/2&&r.y<height-r.h/2&&!occupied.some(a=>overlaps(a,r));
  }
  function fixture(name:string,point:Vector3){
    const p=screen(point);
    c.font='bold 12px "Segoe UI",sans-serif';
    const w=c.measureText(name).width+24;
    const r={x:p.x,y:p.y-25,w,h:24};
    if(!placeLabel(r,occupied,width,height))return;
    c.strokeStyle='#ffe1a0';c.lineWidth=2;
    c.beginPath();c.moveTo(p.x,p.y);c.lineTo(r.x,r.y);c.stroke();
    c.fillStyle='#ffcf69';c.beginPath();c.arc(p.x,p.y,4,0,2*Math.PI);c.fill();
    pill(r,'#173c35',7);
    c.fillStyle='#ffe9b6';c.fillText(name,r.x,r.y);
  }
  function customer(g:Customer,feet:Vector3,head:Vector3,active:boolean,talk:boolean){
    const a=screen(head), b=screen(feet);
    const across=new Vector3().setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(.385);
    const radius=Math.max(8,screen(feet.clone().add(across)).distanceTo(b));
    const person={x:(a.x+b.x)/2,y:(a.y+b.y)/2,w:2*radius,h:Math.max(18,b.y-a.y+3,radius*2),
      guest:g.id,depth:camera.position.distanceTo(head)};
    people.push(person);
    faces.push({x:a.x,y:a.y+radius*.66,w:radius*1.3,h:radius*1.25});
    const y=Math.min(a.y-6,person.y-radius-5);
    if(active){
      occupied.push(person);
      c.beginPath();c.moveTo(a.x-6,y-5);c.lineTo(a.x+6,y-5);c.lineTo(a.x,y+2);c.closePath();
      c.strokeStyle='#193e39';c.lineWidth=3;c.stroke();
      c.fillStyle='#ffc653';c.fill();
      c.beginPath();c.ellipse(b.x,b.y,radius*1.5,radius*.63,0,0,2*Math.PI);
      c.strokeStyle='#ffed90';c.lineWidth=2;c.stroke();
    }
    if(talk&&g.speech&&!spoken.has(g.speech)&&talking<(width<720?1:2)&&y>131&&y<height-57){
      c.font='bold 11px "Segoe UI",sans-serif';
      const w=c.measureText(g.speech).width+18;
      const r={x:Math.max(w/2+3,Math.min(width-w/2-3,a.x)),y:y-20,w,h:22};
      if(!fits({...r,h:r.h+12})||Math.abs(r.x-a.x)>w/2-7)return;
      occupied.push({...r,h:r.h+12});
      talking++;
      spoken.add(g.speech);
      c.fillStyle='#fff9e9';
      c.beginPath();c.moveTo(a.x-5,r.y+10);c.lineTo(a.x+5,r.y+10);c.lineTo(a.x,r.y+16);c.fill();
      pill({...r,y:r.y+2},'#24352c55',10);pill(r,'#fff9e9',10);
      c.fillStyle='#173b32';c.fillText(g.speech,r.x,r.y);
    }
  }
  function routes(banks:Bank[],focus:string|null,hidden:(p:Vector3)=>boolean){
    const compact=width<720;
    for(const bank of banks){
      for(const {route,label} of bank.lanes.values()){
        if(hidden(label))continue;
        const p=screen(label);
        const text=gradeLabel(route.zoneId,route.grade);
        c.font=compact?'bold 9px "Segoe UI",sans-serif':'bold 10px "Segoe UI",sans-serif';
        const r={x:p.x,y:p.y,w:Math.ceil(c.measureText(text).width)+(compact?8:9),h:compact?12:13,id:route.id};
        if(!placeLabel(r,occupied,width,height,faces)){
          r.x=p.x;r.y=p.y;
          if(!placeLabel(r,occupied,width,height))continue;
        }
        if(Math.abs(r.y-p.y)>9||r.x!==p.x){
          c.save();c.globalCompositeOperation='destination-over';
          c.strokeStyle='#173e36ab';c.lineWidth=1.1;
          c.beginPath();c.moveTo(p.x,p.y);c.lineTo(r.x,r.y);c.stroke();
          c.restore();
        }
        const selected=focus===r.id;
        if(selected)pill({...r,w:r.w+5,h:r.h+5},'#ffdf85',8);
        pill(r,'#23383aeb',2);
        c.fillStyle=route.colour;
        c.fillRect(r.x-r.w/2,r.y-r.h/2,3,r.h);
        c.fillStyle='#fffbe8';c.fillText(text,r.x+1.4,r.y+.4);
      }
    }
  }
  return {resize,begin,fixture,customer,routes,hit,hitsCustomer,screen};
}
