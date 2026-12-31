import {
  BoxGeometry, BufferGeometry, type Material, Color, ConeGeometry, CylinderGeometry, Group,
  IcosahedronGeometry, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, TorusGeometry, Vector3,
} from 'three';

// Batch the static pieces by shape. Furniture keeps its pick name per instance.
const shapes = {
  box:new BoxGeometry(),
  wedge:new ConeGeometry(.5,1,3),
  globe:new IcosahedronGeometry(.5,1),
  bowl:new CylinderGeometry(.5,.35,1,9),
  pine:new ConeGeometry(.5,1,5),
  post:new CylinderGeometry(.5,.5,1,8),
  rock:new IcosahedronGeometry(.5,0),
  dome:new IcosahedronGeometry(.5,2),
  ring:new TorusGeometry(.34,.16,7,14),
};
const paint = new MeshLambertMaterial({flatShading:true});
const up = new Vector3(0,1,0);

export class Solids {
  name='';
  private pieces = new Map<BufferGeometry,{matrix:Matrix4; colour:Color; name:string}[]>();
  private temp = new Object3D();

  private add(shape:BufferGeometry,colour:string){
    this.temp.updateMatrix();
    const items=this.pieces.get(shape)??[];
    items.push({matrix:this.temp.matrix.clone(),colour:new Color(colour),name:this.name});
    this.pieces.set(shape,items);
  }

  piece(kind:keyof typeof shapes,colour:string,x:number,y:number,z:number,
    w:number,h:number,d:number,rx=0,ry=0,rz=0) {
    this.temp.position.set(x,y,z);
    this.temp.scale.set(w,h,d);
    this.temp.rotation.set(rx,ry,rz,'YXZ');
    this.add(shapes[kind],colour);
  }
  box(colour:string,x:number,y:number,z:number,w:number,h:number,d:number) {
    this.piece('box',colour,x,y,z,w,h,d);
  }
  rod(colour:string,from:Vector3,to:Vector3,diameter:number) {
    this.temp.position.lerpVectors(from,to,.5);
    this.temp.scale.set(diameter,from.distanceTo(to),diameter);
    this.temp.quaternion.setFromUnitVectors(up,to.clone().sub(from).normalize());
    this.add(shapes.post,colour);
  }
  build(material:Material=paint){
    const group=new Group();
    for(const [geometry,pieces] of this.pieces) {
      const mesh=new InstancedMesh(geometry,material,pieces.length);
      pieces.forEach(({matrix,colour},i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,colour);
      });
      if(pieces.some(p=>p.name))mesh.userData.names=pieces.map(p=>p.name);
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
    return group;
  }
}

export function releaseBatches(group:Group){
  group.traverse(obj=>{ if(obj instanceof InstancedMesh)obj.dispose(); });
  group.removeFromParent();
}
