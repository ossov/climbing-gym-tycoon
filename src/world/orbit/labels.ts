import { Vector2, Vector3, type Camera } from 'three';
import { gradeLabel } from '../../shared/palette';
import type { Customer } from '../../shared/contract';
import type { Bank } from './wall';

interface Rect { x:number; y:number; w:number; h:number; id?:string }
const inside=(r:Rect,p:Vector2)=>Math.abs(r.x-p.x)<r.w/2+3&&Math.abs(r.y-p.y)<r.h/2+3;
const overlaps=(a:Rect,b:Rect)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+3&&Math.abs(a.y-b.y)<(a.h+b.h)/2+2;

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
  let person:Rect|undefined;
  function resize(w:number,h:number,dpr:number){
    width=w; height=h;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    c.textAlign='center';c.textBaseline='middle';
  }
  function begin(){
    c.clearRect(0,0,width,height);
    occupied.length=0;
    person=undefined;
  }
  function pill(r:Rect,colour:string,radius:number) {
    c.fillStyle=colour;
    c.beginPath();c.roundRect(r.x-r.w/2,r.y-r.h/2,r.w,r.h,radius);c.fill();
  }
  function fits(r:Rect){
    return r.x>=r.w/2+2&&r.x<width-r.w/2-2&&r.y>r.h/2&&r.y<height-r.h/2&&!occupied.some(a=>overlaps(a,r));
  }
  function customer(g:Customer,feet:Vector3,head:Vector3,active:boolean,talk:boolean){
    const a=screen(head), b=screen(feet);
    const diameter=screen(feet.clone().add(new Vector3(.78,0,0))).distanceTo(b);
    const radius=Math.max(10,diameter/2);
    person={x:a.x,y:(a.y+b.y)/2,w:2*radius,h:Math.max(22,b.y-a.y+5)};
    occupied.push(person);
    const y=Math.min(a.y-8,person.y-radius-8);
    c.beginPath();c.moveTo(a.x-6,y-5);c.lineTo(a.x+6,y-5);c.lineTo(a.x,y+2);c.closePath();
    c.strokeStyle='#193e39';c.lineWidth=3;c.stroke();
    c.fillStyle=active?'#fff9ca':'#ffc653';c.fill();
    if(talk){
      c.font='bold 13px "Segoe UI",sans-serif';
      const w=c.measureText(g.speech).width+23;
      const r={x:Math.max(w/2+3,Math.min(width-w/2-3,a.x)),y:y-23,w,h:26};
      if(!fits(r)||Math.abs(r.x-a.x)>w/2)return;
      occupied.push(r);
      pill({...r,y:r.y+2},'#24352c55',10);pill(r,'#fff9e9',10);
      c.fillStyle='#173b32';c.fillText(g.speech,r.x,r.y);
    }
  }
  // At room scale a lane may be narrower than its grade. Stagger adjacent
  // badges and use the displayed bounds for input, including on touchscreens.
  function place(r:Rect,offsets:number[]){
    const y=r.y;
    for(const dy of offsets){
      r.y=y+dy;
      if(fits(r)){
        occupied.push(r);
        return true;
      }
    }
    return false;
  }
  function routes(banks:Bank[],focus:string|null){
    const compact=width<720;
    for(const bank of banks){
      if(!bank.mesh.visible)continue;
      for(const {route,label} of bank.lanes.values()){
        const p=screen(label);
        const text=gradeLabel(route.zoneId,route.grade);
        c.font=compact?'bold 10px "Segoe UI",sans-serif':'bold 11px "Segoe UI",sans-serif';
        const r={x:p.x,y:p.y,w:Math.ceil(c.measureText(text).width)+(compact?16:20),h:compact?16:18,id:route.id};
        if(!place(r,[0,10,-10,21,-21,31,-31]))continue;
        if(Math.abs(r.y-p.y)>9){
          c.strokeStyle='#173e36bf';c.lineWidth=1.3;
          c.beginPath();c.moveTo(p.x,p.y);c.lineTo(r.x,r.y);c.stroke();
        }
        const selected=focus===r.id;
        if(selected)pill({...r,w:r.w+5,h:r.h+5},'#ffdf85',8);
        pill(r,'#163b36',6);
        c.fillStyle=route.colour;
        c.beginPath();c.arc(r.x-r.w/2+(compact?5:7),r.y,compact?3:3.8,0,2*Math.PI);c.fill();
        c.fillStyle='#fffbe8';c.fillText(text,r.x+4,r.y+.4);
      }
    }
    for(const bank of banks){
      if(!bank.mesh.visible)continue;
      const p=screen(bank.title);
      const name=bank.zone.name;
      c.font=compact?'bold 10px "Segoe UI",sans-serif':'bold 12px "Segoe UI",sans-serif';
      const r={x:p.x,y:p.y-6,w:c.measureText(name).width+(compact?12:21),h:compact?18:22};
      if(!place(r,[0,-12,-24,-35]))continue;
      pill({...r,y:r.y+2},'#18342d61',6);
      pill(r,'#1d413a',6);
      c.fillStyle='#fff2ce';c.fillText(name,r.x,r.y);
    }
  }
  return {resize,begin,customer,routes,hit,hitsCustomer:(p:Vector2)=>person&&inside(person,p),screen};
}
