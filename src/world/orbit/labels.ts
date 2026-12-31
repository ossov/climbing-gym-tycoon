import { Vector2, Vector3, type Camera } from 'three';
import { gradeLabel } from '../../shared/palette';
import type { Customer, Route } from '../../shared/contract';
import type { Badge } from './grades';

interface Rect { x:number; y:number; w:number; h:number; id?:string }
const inside=(r:Rect,p:Vector2)=>Math.abs(r.x-p.x)<r.w/2+3&&Math.abs(r.y-p.y)<r.h/2+3;
const overlaps=(a:Rect,b:Rect)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+3&&Math.abs(a.y-b.y)<(a.h+b.h)/2+2;

// Furniture captions yield to the reserved grade positions.
export function placeLabel(r:Rect,occupied:Rect[],width:number,height:number){
  const {x,y}=r;
  const minY=height<450?48:width<720?107:87;
  const maxY=height-(height<450?50:80);
  for(const dx of [0,-.8,.8,-1.7,1.7]){
    r.x=x+dx*(r.w+5);
    if(r.x-r.w/2<3||r.x+r.w/2>width-3)continue;
    for(const step of [0,1,-1,2,-2,3,-3]){
      r.y=y+step*(r.h+6);
      if(r.y-r.h/2<minY||r.y+r.h/2>maxY||occupied.some(a=>overlaps(a,r)))continue;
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
  function begin(grades:Badge[]){
    c.clearRect(0,0,width,height);
    occupied.length=0;
    occupied.push(...grades);
    people.length=talking=0;
    spoken.clear();
  }
  function pill(r:Rect,colour:string,radius:number) {
    c.fillStyle=colour;
    c.beginPath();c.roundRect(r.x-r.w/2,r.y-r.h/2,r.w,r.h,radius);c.fill();
  }
  // Reserve space for the tooltip without creating a second hit target.
  // Only the actual hold under the pointer can keep this label visible.
  function grade(route:Route,p:Vector2){
    const text=gradeLabel(route.zoneId,route.grade);
    c.font='bold 13px "Segoe UI",sans-serif';
    const w=Math.ceil(c.measureText(text).width)+22;
    const x=Math.max(w/2+4,Math.min(width-w/2-4,p.x));
    const y=p.y<(width<720?141:119)?p.y+30:p.y-26;
    const r={x,y,w,h:24};
    occupied.push(r);
    pill(r,'#193e39',6);
    c.fillStyle=route.colour;c.fillRect(x-w/2+4,y-8,4,16);
    c.fillStyle='#fffbe8';c.fillText(text,x+3,y+.5);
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
  function customer(g:Customer,feet:Vector3,head:Vector3,active:boolean,text:string){
    const a=screen(head), b=screen(feet);
    const across=new Vector3().setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(.385);
    const radius=Math.max(8,screen(feet.clone().add(across)).distanceTo(b));
    const person={x:(a.x+b.x)/2,y:(a.y+b.y)/2,w:2*radius,h:Math.max(18,b.y-a.y+3,radius*2),
      guest:g.id,depth:camera.position.distanceTo(head)};
    people.push(person);
    const y=Math.min(a.y-6,person.y-radius-5);
    if(active){
      occupied.push(person);
      c.beginPath();c.moveTo(a.x-6,y-5);c.lineTo(a.x+6,y-5);c.lineTo(a.x,y+2);c.closePath();
      c.strokeStyle='#193e39';c.lineWidth=3;c.stroke();
      c.fillStyle='#ffc653';c.fill();
      c.beginPath();c.ellipse(b.x,b.y,radius*1.5,radius*.63,0,0,2*Math.PI);
      c.strokeStyle='#ffed90';c.lineWidth=2;c.stroke();
    }
    if(text&&!spoken.has(text)&&talking<(width<720?1:2)&&y>100&&y<height-57){
      c.font='600 13px "Segoe UI",sans-serif';
      const lines=[''];
      const limit=Math.min(197,width-38);
      for(const word of text.split(' ')){
        const last=lines.length-1;
        const next=(lines[last]+' '+word).trim();
        if(c.measureText(next).width>limit)lines.push(word);
        else lines[last]=next;
      }
      const w=Math.max(...lines.map(line=>c.measureText(line).width))+20,h=22+16*(lines.length-1);
      const r={x:Math.max(w/2+3,Math.min(width-w/2-3,a.x)),y:a.y-12-h/2,w,h};
      if(Math.abs(r.x-a.x)>w/2-7)return;
      // A bubble far above a bench can look like it belongs to a climber
      // on the wall behind it. Keep the tail on the actual speaker.
      if(!fits(r)){
        const left=a.x-w/2+12,right=a.x+w/2-12;
        const side=[left,right].find(x=>fits({...r,x}));
        if(side===undefined)return;
        r.x=side;
      }
      occupied.push(r);
      talking++;
      spoken.add(text);
      c.fillStyle='#fff9e9';
      c.beginPath();c.moveTo(a.x-5,a.y-14);c.lineTo(a.x+5,a.y-14);c.lineTo(a.x,a.y-1);c.fill();
      c.fillStyle='#28584a';c.beginPath();c.arc(a.x,a.y-2,3.5,0,Math.PI*2);c.fill();
      c.fillStyle='#ffce68';c.beginPath();c.arc(a.x,a.y-2,2.2,0,Math.PI*2);c.fill();
      pill({...r,y:r.y+2},'#24352c55',10);pill(r,'#fff9e9',10);
      c.fillStyle='#173b32';
      lines.forEach((line,i)=>c.fillText(line,r.x,r.y+(i-(lines.length-1)/2)*16));
    }
  }
  return {resize,begin,grade,fixture,customer,hit,hitsCustomer,screen};
}
