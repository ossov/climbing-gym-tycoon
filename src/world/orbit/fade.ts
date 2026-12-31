import { AlwaysStencilFunc, Color, Group, Material, Mesh, NotEqualStencilFunc, Points, Vector3 } from 'three';
import { smooth } from '../art';

export interface WallSection { mesh:Group; normal:Vector3 }
export const glassOpacity=.25;
const fadeSeconds=.25;

// Use horizontal facing even at the steepest tilt. Feather the silhouette
// around edge-on so very small changes of heading never toggle the whole bank.
export function facing(normal:Vector3,eye:Vector3){
  const dot=normal.dot(eye)/Math.max(.0001,Math.hypot(eye.x,eye.z));
  return smooth(dot/.12);
}

export function wallFade(wall:WallSection){
  // A board, a chair and a hold may all use the default Solids paint.
  // Isolate it per wall and reuse the copies when a route is reset.
  const copies=new Map<Material,Material>();
  const prepared=new WeakSet<Mesh|Points>();
  const groups=new Set<Group>();
  function bind(root:Group){
    root.traverse(o=>{
      if(o instanceof Group)groups.add(o);
      if(!(o instanceof Mesh||o instanceof Points)||prepared.has(o))return;
      prepared.add(o);
      const base:Material=o.material;
      let paint=copies.get(base);
      if(!paint){
        paint=base.clone();
        paint.transparent=true;
        // The figures write 1 where their solid pixels passed the depth test.
        // Never tint those pixels while a wall is see-through. See update().
        paint.stencilWrite=true;
        paint.stencilWriteMask=0;
        paint.stencilRef=1;
        paint.stencilFunc=NotEqualStencilFunc;
        copies.set(base,paint);
      }
      o.material=paint;
    });
  }
  bind(wall.mesh);
  let amount:number|undefined,interactive=false;
  return {
    bind,
    get interactive(){return interactive;},
    unbind(root:Group){root.traverse(o=>{if(o instanceof Group)groups.delete(o);});},
    update(eye:Vector3,dt:number){
      const target=facing(wall.normal,eye);
      const step=Math.max(0,dt)/fadeSeconds;
      amount=amount===undefined?target:Math.max(amount-step,Math.min(amount+step,target));
      const t=smooth(amount);
      const opacity=glassOpacity+(1-glassOpacity)*t;
      interactive=target>.5&&opacity>.62;
      for(const [base,paint] of copies){
        // In the gym, use actual depth for the moving webbing and clip.
        // From outside, retain the same silhouette protection as the wall.
        if(base.userData.movingLine)paint.stencilWrite=t<1;
        // The panes already transmit light on the far side. Bring them to
        // the same 25% as their frames, without multiplying the tint twice.
        paint.opacity=base.userData.pane
          ? glassOpacity+(base.opacity-glassOpacity)*t
          : base.opacity*opacity;
        // A solid wall hides whoever is behind it, such as in the next room.
        paint.stencilFunc=t===1&&!base.userData.pane?AlwaysStencilFunc:NotEqualStencilFunc;
        if('color' in paint && paint.color instanceof Color && 'color' in base && base.color instanceof Color)
          paint.color.copy(base.color);
      }
      // Draw the inside before the tinted envelope. Keep depth testing on
      // so successive beams don't build up into an opaque silhouette.
      for(const group of groups)group.renderOrder=2-target;
      return opacity;
    },
  };
}
