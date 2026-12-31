import { Color, DirectionalLight, Fog, HemisphereLight, PointLight, type Scene, type WebGLRenderer } from 'three';
import { clamp, smooth } from './art';

// Tick zero is 08:00. Keep rendering independent of the simulation internals.
export function daylight(tick:number) {
  const hour=(8+tick/600)%24;
  const day=smooth((hour-5.5)/2.7)*(1-smooth((hour-16.25)/3.75));
  const sunset=smooth((hour-15.3)/2.8)*(1-smooth((hour-18.1)/2.1));
  const dawn=smooth((hour-5)/1.8)*(1-smooth((hour-6.8)/3.8));
  const lamps=1-smooth((hour-6)/2.9)+smooth((hour-16.5)/2.6);
  const dusk=smooth((hour-17)/2.25)*(1-smooth((hour-19.25)/2.8));
  const sunX=clamp((hour-6)/13);
  return {hour,day,sunset,dawn,lamps,dusk,sunX};
}

export function illuminate(scene:Scene,renderer:WebGLRenderer){
  const sky=new Color(),fog=new Fog('#d4eced',105,146);
  scene.fog=fog;
  const fill=new HemisphereLight('#fff9ef','#e1d4ce',1.81);
  const sun=new DirectionalLight('#ffe4bd',2.04);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.2,far:75});
  sun.shadow.normalBias=.029;
  sun.shadow.bias=-.00034;
  renderer.shadowMap.enabled=true;
  // The moving figures use contact shadows. Structural shadows only need to
  // change with the sun, wall cutaways or a route reset.
  renderer.shadowMap.autoUpdate=false;
  const bulbs=[[-9,5.7,-4.5],[-9,5.7,4],[0,5.5,-6],[8,5.5,-5],[10,5.5,5],[-1,5.5,5]].map(([x,y,z])=>{
    const light=new PointLight('#ffe6be',0,15,2);
    light.position.set(x,y,z);
    return light;
  });
  scene.add(fill,sun,...bulbs);
  const temp=new Color();
  let minute=-1;
  return (tick:number,changed:boolean)=>{
    const next=Math.floor(tick/10);
    if(changed||Math.floor(minute/10)!==Math.floor(next/10))renderer.shadowMap.needsUpdate=true;
    if(minute===next)return daylight(tick);
    minute=next;
    const {day,sunset,dawn,lamps,sunX}=daylight(tick);
    const gold=Math.max(sunset,dawn);
    sky.set('#1e284c').lerp(temp.set('#bde2ea'),day).lerp(temp.set('#f5a974'),gold*.72);
    fog.color.copy(sky);
    fill.color.set('#8091cd').lerp(temp.set('#fffdf4'),day).lerp(temp.set('#ffc8a5'),gold*.46);
    fill.groundColor.set('#996b78').lerp(temp.set('#d2ccc8'),day);
    fill.intensity=1.365+day*.871;
    sun.position.set(15-21*sunX,21-gold*9,11);
    sun.color.set('#93aafa').lerp(temp.set('#fff0d6'),day).lerp(temp.set('#ffae59'),gold);
    sun.intensity=.41+1.224*day+.49*gold;
    for(const bulb of bulbs)bulb.intensity=1.5+lamps*61;
    return daylight(tick);
  };
}
