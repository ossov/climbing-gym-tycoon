import {
  BoxGeometry, BufferGeometry, Color, Euler, Float32BufferAttribute, Group,
  IcosahedronGeometry, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3,
} from 'three';

export const v = (x=0,y=0,z=0)=>new Vector3(x,y,z);
export const tau = 2 * Math.PI;
const paint = new MeshStandardMaterial({vertexColors:true, flatShading:true, roughness:.89});
const cube = new BoxGeometry().toNonIndexed();
const poly = new IcosahedronGeometry(1, 1);
const pebble = new IcosahedronGeometry(1, 0);
const up=v(0,1);
type Ring = [height:number, rx:number, rz:number, z?:number, x?:number];

// Bake static detail into a single vertex-coloured surface per articulated part.
// +Z faces the viewer. Ring dimensions are radii, in metres, from bottom to top.
export class Form extends Group {
  private points:number[]=[];
  private colors:number[]=[];
  private triangle(c:Color,a:Vector3,b:Vector3,d:Vector3){
    this.points.push(...a.toArray(),...b.toArray(),...d.toArray());
    for(let i=0;i<3;i++)this.colors.push(c.r,c.g,c.b);
  }
  private stamp(col:string, geo:BufferGeometry, at:Vector3, size:Vector3, rotation:Quaternion){
    const c=new Color(col);
    const m=new Matrix4().compose(at,rotation,size);
    const p=geo.getAttribute('position');
    const point=(i:number)=>v().fromBufferAttribute(p,i).applyMatrix4(m);
    for(let i=0;i<p.count;i+=3)this.triangle(c,point(i),point(i+1),point(i+2));
  }
  ball(col:string,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0,low=false){
    this.stamp(col,low?pebble:poly,v(x,y,z),v(w,h,d),new Quaternion().setFromEuler(new Euler(rx,ry,rz)));
  }
  box(col:string,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){
    this.stamp(col,cube,v(x,y,z),v(w,h,d),new Quaternion().setFromEuler(new Euler(rx,ry,rz)));
  }
  bar(col:string,a:Vector3,b:Vector3,width:number,depth=width){
    const q=new Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize());
    this.stamp(col,cube,a.clone().lerp(b,.5),v(width,a.distanceTo(b)+.001,depth),q);
  }
  rings(col:string,profile:Ring[],steps=12){
    const c=new Color(col);
    const rows=profile.map(([y,rx,rz,z=0,x=0])=>Array.from({length:steps},(_,i)=>{
      const a=tau*(i+.5)/steps;
      return v(x+rx*Math.sin(a),y,z+rz*Math.cos(a));
    }));
    for(let j=1;j<rows.length;j++)for(let i=0;i<steps;i++){
      const l=rows[j-1],u=rows[j],k=(i+1)%steps;
      this.triangle(c,l[i],l[k],u[k]);this.triangle(c,u[k],u[i],l[i]);
    }
    const top=rows[rows.length-1],bottom=rows[0];
    for(let i=1;i<steps-1;i++){
      this.triangle(c,bottom[0],bottom[i+1],bottom[i]);
      this.triangle(c,top[0],top[i],top[i+1]);
    }
  }
  bake(){
    if(!this.points.length)return;
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(this.points,3));
    geo.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    geo.computeVertexNormals();
    const part=new Mesh(geo,paint);
    part.castShadow=part.receiveShadow=true;
    this.add(part);
    this.points=[];this.colors=[];
  }
  joint(x=0,y=0,z=0){
    const child=new Form();
    child.position.set(x,y,z);
    this.add(child);
    return child;
  }
}
export function release(model:Group){
  model.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()});
  model.removeFromParent();
}
