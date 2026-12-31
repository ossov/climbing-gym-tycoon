import { seeded, tint } from '../art';
import type { Design } from './cast';
import { Form, tau, v } from './form';

const graphite='#22232b', steel='#b5bec1',lime='#baf04a';

function chalkBag(b:Form,monster:boolean){
  const shell=monster?'#ff1199':'#161720', lip=monster?lime:'#454856';
  b.rings(shell,[[-.18,.065,.063,-.223],[-.158,.103,.085,-.223],[-.054,.096,.084,-.216],
    [.017,.089,.072,-.209]],18);
  b.rings(lip,[[.008,.094,.083,-.209],[.026,.098,.083,-.209],[.035,.089,.077,-.209]],18);
  b.rings(monster?'#b92e66':graphite,[[.035,.079,.064,-.209],[.036,.08,.064,-.209]]);
  for(const s of [-1,1]){
    b.bar(lip,v(s*.052,.048,-.142),v(s*.06,.019,-.215),.018);
  }
  if(!monster){
    b.box('#30313b',0,-.085,-.307,.09,.063,.009);
    for(const s of [-1,1])b.bar('#a6b6c2',v(s*.024,-.095,-.313),v(0,-.071,-.313),.006);
    return;
  }
  const random=seeded(470);
  for(let i=0;i<220;i++){
    const a=i*2.39996,t=random(),r=.091+t*.012;
    b.ball(['#ff1295','#ff0092','#fc1183','#ff03a1','#ff42af'][Math.floor(random()*5)],Math.sin(a)*r,-.025-.142*t,-.218+Math.cos(a)*r*.83,
      .016,.031+random()*.017,.011,-.24,a,-.11+random()*.26,true);
  }
  for(const s of [-1,1]){
    b.ball(lime,s*.113,-.089,-.227,.019,.069,.023,-.14,0,s*.44);
    b.ball(lime,s*.14,-.145,-.237,.019,.024,.021);
  }
  b.ball('#fff1ee',-.031,-.047,-.311,.026,.026,.01);
  for(const s of [-1,1])b.bar(graphite,v(-.031+s*.007,-.056,-.322),v(-.031-s*.007,-.04,-.322),.004);
  b.ball('#281527',0,-.123,-.317,.034,.045,.009);
  b.ball('#ef354f',0,-.139,-.324,.022,.015,.006);
  for(const s of [-1,1])b.ball('#fffdf5',s*.013,-.097,-.323,.003,.012,.004);
  b.box('#1a1722',.045,-.004,-.301,.039,.022,.006,0,-.23,.05);
}

export function leadBelt(b:Form,d:Design){
  const c=d.accent;
  b.rings(graphite,[[.018,.201,.149],[.073,.199,.146]],20);
  b.rings(c,[[.023,.205,.152],[.068,.204,.15]],20);
  b.rings(tint(c,-40),[[.04,.206,.153],[.051,.206,.151]],20);
  b.box(steel,-.078,.047,.15,.062,.043,.015,0,-.34);
  b.box(graphite,-.078,.047,.16,.042,.019,.013,0,-.34);
  for(const s of [-1,1]){
    b.bar(c,v(.01*s,.015,.151),v(.135*s,-.132,.103),.039,.021);
    b.bar(graphite,v(.167*s,.049,.093),v(.217*s,-.027,0),.012);
    b.bar(steel,v(.217*s,-.027,0),v(.189*s,.038,-.08),.013);
  }
  b.box(graphite,0,-.011,.163,.039,.116,.022);
  b.box(tint(c,37),0,-.012,.176,.024,.079,.012);
  // Stowed device and locking carabiner. This is a wardrobe prop.
  const x=.172,z=.145;
  for(let k=0;k<16;k++){
    const q=(t:number)=>v(x+Math.sin(t*tau/16)*.028,-.007+Math.cos(t*tau/16)*.051,z);
    b.bar(k===5?'#efb34e':steel,q(k),q(k+1),k===5?.014:.007);
  }
  b.ball(graphite,x,-.107,z,.051,.075,.022,0,0,.26);
  const device=d.lead==='blue'?'#248fff':c;
  b.ball(device,x,-.096,z+.018,.047,.066,.014,0,0,.26);
  b.ball(tint(device,-44),x+.007,-.116,z+.027,.033,.035,.009);
  b.bar(graphite,v(x+.032,-.128,z+.027),v(x+.052,-.068,z+.027),.018);
  b.ball(steel,x+.006,-.12,z+.036,.012,.012,.005);
  b.ball(graphite,x-.011,-.06,z+.033,.012,.01,.004);
  chalkBag(b,d.lead==='orange');
}

export function ropeCoil(){
  const rope=new Form();
  const strand=(j:number,k:number)=>{
    const a=k*tau/60;
    return v(.161*Math.sin(a)+.014*Math.sin(j*1.7),.012+j*.012+.003*Math.cos(a*3+j),
      .209*Math.cos(a)+.012*Math.sin(j));
  };
  for(let j=0;j<13;j++)for(let k=0;k<60;k++){
    rope.bar(k%9===j%9?'#ffac86':'#ff7166',strand(j,k),strand(j,k+1),.014);
  }
  for(const s of [-1,1]){
    for(let k=0;k<20;k++){
      const pt=(i:number)=>v(s*.162+.049*Math.cos(i*tau/20),.085+.084*Math.sin(i*tau/20),.01);
      rope.bar('#fd6255',pt(k),pt(k+1),.026);
    }
  }
  rope.bake();
  return rope;
}
