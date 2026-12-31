import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { Profile } from '../shared/contract';
import type { Ctx } from './art';
import { guestDesign } from './characters/cast';
import { release } from './characters/form';
import { figure } from './characters/model';

// The roster uses ordinary 2D canvases. Render a visitor once, from the
// same meshes and colours seen in the room, then reuse the small bitmap.
function cameraBooth(){
  const renderer=new WebGLRenderer({antialias:true,alpha:true});
  renderer.setSize(144,144,false);
  const camera=new OrthographicCamera(-.336,.336,.341,-.331,.01,20);
  camera.position.set(0,1.78,4);camera.lookAt(0,1.61,0);
  const scene=new Scene();
  const key=new DirectionalLight(0xffedd5,2.58);
  key.position.set(-2,4,4);
  const rim=new DirectionalLight(0xffedcb,2.33);
  rim.position.set(1.2,3,-3);
  scene.add(key,rim,new HemisphereLight(0xfff6ed,0xffddca,1.98));
  return (profile:Profile)=>{
    const rig=figure(guestDesign(profile),true);
    rig.root.scale.setScalar(1);
    rig.root.rotation.y=.34;
    rig.pose('Idle',.016);
    scene.add(rig.root);renderer.render(scene,camera);
    const image=document.createElement('canvas');
    image.width=image.height=144;
    image.getContext('2d')!.drawImage(renderer.domElement,0,0);
    release(rig.root);
    return image;
  };
}
let capture:ReturnType<typeof cameraBooth>|undefined;
const portraits=new Map<string,HTMLCanvasElement>();
export function portrait(c:Ctx,p:Profile){
  const key=p.kind+'-'+p.look;
  let image=portraits.get(key);
  if(!image){
    capture??=cameraBooth();
    image=capture(p);
    if(portraits.size>=64)portraits.delete(portraits.keys().next().value!);
    portraits.set(key,image);
  }
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.drawImage(image,0,0,c.canvas.width,c.canvas.height);
}
