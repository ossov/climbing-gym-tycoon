import {
  BackSide, DoubleSide, BufferGeometry, Color, Float32BufferAttribute, Fog, Group, Mesh, MeshBasicMaterial,
  PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, Vector3, type WebGLRenderer,
} from 'three';
import { seeded } from '../art';
import { daylight } from '../lighting';
import { Solids } from './solids';

// With an orthographic lens a distant peak would be as large as a nearby
// wall. Render the valley with its own perspective lens, following the same
// heading and tilt. The ridgelines, snow caps and trees are solid geometry.
function range(){
  const pos:number[]=[],col:number[]=[];
  const rand=seeded(126);
  const face=(a:Vector3,b:Vector3,c:Vector3,hex:string)=>{
    pos.push(...a.toArray(),...b.toArray(),...c.toArray());
    const rgb=new Color(hex).toArray();
    col.push(...rgb,...rgb,...rgb);
  };
  for(let i=0;i<47;i++){
    const a=i*2.4+.095, r=86+rand()*42;
    const top=new Vector3(Math.sin(a)*r,8.83+rand()*5.03,Math.cos(a)*r);
    const width=14+rand()*18;
    const rim=Array.from({length:9},(_,j)=>{
      const t=j*Math.PI*2/9, size=width*(.72+rand()*.55);
      const base=top.clone().add(new Vector3(Math.sin(t)*size,-40,Math.cos(t)*size));
      const snow=top.clone().lerp(base,.088+rand()*.176);
      return {base,snow};
    });
    for(let j=0;j<9;j++){
      const p=rim[j],q=rim[(j+1)%9];
      const sun=j>2&&j<7;
      const rock=sun?'#9bbbb4':'#6994a0';
      face(top,q.snow,p.snow,sun?'#fff8df':'#e2efec');
      face(p.snow,q.snow,q.base,rock);face(p.snow,q.base,p.base,rock);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new Float32BufferAttribute(col,3));
  return geo;
}

export function alpine(renderer:WebGLRenderer){
  const valley=new Scene(), lens=new PerspectiveCamera(45,1,.1,280);
  const haze=new Fog('#feefc7',4,161);
  valley.fog=haze;
  const sky=new ShaderMaterial({
    side:BackSide,depthWrite:false,
    uniforms:{
      zenith:{value:new Color()}, horizon:{value:new Color()},
      sun:{value:new Vector3()}, moon:{value:new Vector3()}, day:{value:1},
    },
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec3 dir;
      uniform vec3 zenith,horizon,sun,moon;
      uniform float day;
      void main(){
        vec3 d=normalize(dir);
        vec3 c=mix(horizon,zenith,smoothstep(-.08,.27,d.y));
        float s=distance(sun,d),m=distance(moon,d);
        c=mix(c,vec3(1.,.92,.52),day*.9*exp(-90.*s*s));
        c=mix(c,vec3(1.,.985,.77),day*(1.-smoothstep(.031,.033,s)));
        c+=vec3(.24,.3,.41)*(1.-day)*exp(-280.*m*m);
        c=mix(c,vec3(1.,.92,.78),(1.-day)*(1.-smoothstep(.018,.02,m)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome=new Mesh(new SphereGeometry(220,40,22),sky);
  dome.renderOrder=-5;
  const peaks=new MeshBasicMaterial({vertexColors:true,side:DoubleSide});
  const trees=new Solids(),clouds=new Solids(),stars=new Solids(),rand=seeded(683);
  for(let i=0;i<170;i++){
    const a=i*2.4;
    clouds.piece('rock','#fff7df',Math.sin(a)*146,4+rand()*29,Math.cos(a)*146,
      12+rand()*28,.49+rand()*2.5,7,0,a);
  }
  for(let i=0;i<730;i++){
    const a=i*2.4;
    stars.piece('rock','#fff8ed',Math.sin(a)*166,rand()*56,Math.cos(a)*166,.39,.39,.39);
  }
  for(let j=0;j<4;j++){
    const r=79-12*j,colour=['#a1b699','#83a588','#629679','#517e6c'][j];
    for(let i=0;i<472;i++){
      const a=i*Math.PI/236,dist=r+rand()*1.6;
      const x=Math.sin(a)*dist,z=Math.cos(a)*dist;
      const h=1.036-j*2.12+1.872*Math.sin(7*a+j*3)+1.644*Math.sin(3*a+j)+rand()*1.91+.629*Math.sin(a*17+j);
      const size=1.57+rand()*.94;
      trees.piece('pine',colour,x,h-3.14,z,size,5.05+rand()*1.64,size,0,a);
      trees.box(colour,x,h-17.7,z,3.38,27,3.61);
    }
  }
  const pines=new MeshBasicMaterial(),vapour=new MeshBasicMaterial({transparent:true,depthWrite:false,fog:false});
  const glitter=new MeshBasicMaterial({transparent:true,depthWrite:false,fog:false});
  const terrain=new Group();
  terrain.add(new Mesh(range(),peaks),trees.build(pines),clouds.build(vapour),stars.build(glitter));
  valley.add(dome,terrain);
  const light=new Color();
  renderer.autoClear=false;
  return (eye:Vector3,aspect:number,tick:number)=>{
    const {day,sunX,dawn,sunset,dusk}=daylight(tick);
    const warm=Math.max(dawn,sunset,dusk*.74);
    const u=sky.uniforms;
    u.day.value=day;
    u.zenith.value.set('#192949').lerp(light.set('#9acdd0'),day).lerp(light.set('#8480ad'),warm);
    u.horizon.value.set('#6a7897').lerp(light.set('#fff1d0'),day).lerp(light.set('#f4b299'),warm);
    u.sun.value.setFromSphericalCoords(1,Math.PI/2-.206*Math.sin(sunX*Math.PI),Math.PI*1.25-(sunX-.5)*1.26-.088);
    u.moon.value.setFromSphericalCoords(1,Math.PI/2-.144,Math.PI*1.25-.403);
    haze.color.copy(u.horizon.value);
    peaks.color.set('#616891').lerp(light.set('#fff7eb'),day);
    pines.color.set('#334568').lerp(light.set('#e8ecd2'),day);
    vapour.opacity=.065+.205*day;
    glitter.opacity=.76*(1-day)*(1-warm);
    const tilt=Math.asin(eye.y);
    const offset=tilt-Math.asin(.425);
    const angle=.121+offset*(offset<0?.48:.85);
    lens.aspect=aspect;
    lens.updateProjectionMatrix();
    lens.rotation.set(-angle,Math.atan2(eye.x,eye.z),0,'YXZ');
    renderer.clear();
    renderer.render(valley,lens);
    renderer.clearDepth();
  };
}
