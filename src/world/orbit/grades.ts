import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments,
  NotEqualStencilFunc, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type OrthographicCamera,
} from 'three';
import { gradeLabel } from '../../shared/palette';
import type { Lane } from './wall';

export interface Badge {id:string; x:number; y:number; w:number; h:number}

// Find the nearest clear row, using only other grades as obstacles.
// Work from target rows, never a neighbour's mid-animation position.
// This keeps a row of close anchors from pushing every tag into a staircase.
export function gradeLayout(){
  const offsets=new Map<string,number>();
  return (anchors:Badge[],dt:number)=>{
    const rows:Badge[]=[];
    const ease=1-Math.exp(-26*Math.max(dt,0));
    return anchors.map(badge=>{
      const near=rows.filter(r=>Math.abs(r.x-badge.x)<(r.w+badge.w)/2+3);
      let above=badge.y,below=badge.y;
      for(const r of near){
        const gap=(r.h+badge.h)/2+3;
        if(Math.abs(r.y-below)<gap)below=r.y+gap;
      }
      for(let i=near.length-1;i>=0;i--){
        const r=near[i],gap=(r.h+badge.h)/2+3;
        if(Math.abs(r.y-above)<gap)above=r.y-gap;
      }
      const prior=offsets.get(badge.id)??0;
      // Break close ties in favour of the existing side during a slow orbit.
      const targetY=below-badge.y<=badge.y-above+Math.sign(prior)*3?below:above;
      rows.push({...badge,y:targetY});
      rows.sort((a,b)=>a.y-b.y);
      const target=targetY-badge.y;
      const previous=offsets.get(badge.id)??target;
      const offset=Math.abs(previous-target)<.025?target:previous+(target-previous)*ease;
      offsets.set(badge.id,offset);
      return {...badge,y:badge.y+offset,offset};
    });
  };
}

// Share the tinted walls' stencil rule. Only the actual silhouette of a
// passing climber covers the sign. Speech and selection stay on the HUD.
const paint={
  transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false,
  stencilWrite:true,stencilWriteMask:0,stencilRef:1,stencilFunc:NotEqualStencilFunc,
};

function plate(){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('2d')!;
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  const sprite=new Sprite(new SpriteMaterial({...paint,map:texture}));
  sprite.renderOrder=1;
  let key='',w=0,h=0;
  function measure(text:string,colour:string,compact:boolean,selected:boolean){
    const next=[text,colour,compact,selected].join('/');
    if(next!==key){
      key=next;
      const font='bold '+(compact?10:11)+'px "Segoe UI",sans-serif';
      context.font=font;
      w=Math.ceil(context.measureText(text).width)+11;
      h=compact?14:16;
      canvas.width=(w+6)*3;canvas.height=(h+6)*3;
      context.setTransform(3,0,0,3,9,9);
      if(selected){
        context.fillStyle='#ffdf85';context.beginPath();
        context.roundRect(-2.5,-2.5,w+5,h+5,5);context.fill();
      }
      context.fillStyle='#203638';
      context.beginPath();context.roundRect(0,0,w,h,2);context.fill();
      context.fillStyle=colour;context.fillRect(0,0,3,h);
      context.font=font;context.textAlign='center';context.textBaseline='middle';
      context.fillStyle='#fffbe8';context.fillText(text,w/2+1.5,h/2+.5);
      texture.needsUpdate=true;
    }
    return {w,h};
  }
  return {sprite,measure};
}

export function gradeSigns(camera:OrthographicCamera,capacity:number){
  const mesh=new Group();
  mesh.renderOrder=5;
  const plates=new Map<string,ReturnType<typeof plate>>();
  const arrange=gradeLayout();
  const ends=new Float32BufferAttribute(new Float32Array(capacity*6),3);
  const geometry=new BufferGeometry().setAttribute('position',ends);
  const lines=new LineSegments(geometry,new LineBasicMaterial({...paint,color:'#173e36',opacity:.72}));
  lines.frustumCulled=false;
  mesh.add(lines);
  const up=new Vector3();
  function update(lanes:Lane[],focus:string|null,width:number,height:number,dt:number){
    const unit=(camera.top-camera.bottom)/(height*camera.zoom);
    up.setFromMatrixColumn(camera.matrixWorld,1);
    for(const {sprite} of plates.values())sprite.visible=false;
    const anchors=lanes.map(({route,label})=>{
      const id=route.id;
      let tag=plates.get(id);
      if(!tag){
        tag=plate();plates.set(id,tag);mesh.add(tag.sprite);
      }
      const text=gradeLabel(route.zoneId,route.grade);
      const size=tag.measure(text,route.colour,width<720,focus===id);
      const p=label.clone().project(camera);
      return {id,...size,x:(1+p.x)*width/2,y:(1-p.y)*height/2};
    });
    const badges=arrange(anchors,dt);
    let count=0;
    for(const {id,offset,w,h} of badges){
      const {label}=lanes.find(l=>l.route.id===id)!;
      const {sprite}=plates.get(id)!;
      sprite.visible=true;
      sprite.position.copy(label).addScaledVector(up,-offset*unit);
      sprite.scale.set((w+6)*unit,(h+6)*unit,1);
      if(Math.abs(offset)>h/2){
        ends.setXYZ(count++,label.x,label.y,label.z);
        const p=sprite.position;
        ends.setXYZ(count++,p.x,p.y,p.z);
      }
    }
    geometry.setDrawRange(0,count);
    if(count)ends.needsUpdate=true;
    return badges;
  }
  return {mesh,update};
}
