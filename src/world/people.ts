import type { Customer, Profile, Route, WallZone } from '../shared/contract';
import { add, clamp, iso, lerp, line, mix, oval, poly, smooth, tint, type Ctx, type Pt } from './art';
import { holdsFor, routePoint } from './walls';

const skins = ['#fad0a1','#d68d60','#b87755','#f2ab7d','#8d533b','#ecc095','#b16b49'];
const hair = ['#462c24','#382820','#c37c39','#2c2725','#693829','#663b27','#e0b354','#262a2e'];
const shirts = ['#d74a3d','#1a837c','#e7ac29','#4778ab','#ef782c','#f2e3b8','#583c75','#429553','#c2586f','#226383'];
const trousers = ['#263f4c','#454a42','#835142','#3b5065','#325357','#333334'];
export function appearance(p:Profile) {
  const n=p.look;
  return {
    skin: skins[n % skins.length], hair: p.kind==='Veteran' && n%3===0?'#aaaca0':hair[Math.floor(n/7)%hair.length],
    shirt:shirts[Math.floor(n/53)%shirts.length], pants:trousers[Math.floor(n/27)%trousers.length],
    build:p.kind==='Gym bro'?1.23:p.kind==='Comp kid'?.87:p.kind==='Veteran'?1.02:.97,
    style:Math.floor(n/9)%6, scale:p.kind==='Comp kid'?.78:.94+n%10*.012,
  };
}

interface Pose {
  base: Pt;
  size: number;
  facing: number;
  back: boolean;
  sway: number;
  stride: number;
  crouch: number;
  reach: number;
  climbing: boolean;
  rope: boolean;
  wave: boolean;
  resting: boolean;
  contacts?: Pt[];
}

// The joint is the intersection of two bone-length circles. Near full
// extension clamp the reach, so a held pose cannot invert a knee or elbow.
function joint(a:Pt,b:Pt,upper:number,lower:number,side:number):Pt {
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const d=Math.max(.01,Math.hypot(dx,dy));
  const f=clamp((d*d+upper*upper-lower*lower)/(2*d),0,upper);
  const bend=Math.sqrt(Math.max(0,upper*upper-f*f))*side;
  return [a[0]+(dx*f-dy*bend)/d,a[1]+(dy*f+dx*bend)/d];
}

function limb(c:Ctx, a:Pt,b:Pt,width:number,colour:string,shadow:number) {
  line(c,tint(colour,shadow-27),width+.8,add(a,.45,.5),add(b,.45,.5));
  line(c,tint(colour,shadow),width,a,b);
  line(c,tint(colour,shadow+18),width*.37,add(a,-width*.22,-.31),add(b,-width*.22,-.31));
}

function head(c:Ctx,at:Pt,p:Profile,back:boolean,tilt:number) {
  const {hair:h,skin:s,style,shirt}=appearance(p);
  c.save();
  c.translate(...at);
  c.rotate(tilt);
  const tan=tint(s,-28), hairLight=tint(h,21);
  const cap=p.kind==='Gym bro'||style===5;
  if(style===2 || style===4) {
    oval(c,h,[-5,-3],4.1,4.3);
    if(style===2) {
      line(c,h,4,[-6,-3],[-8,1],[-7,6]);
      line(c,hairLight,1.25,[-7,-3],[-8.6,1],[-8,4]);
      oval(c,shirt,[-6,-2],1.6,1.7);
    }
  }
  oval(c,tan,[0,.4],5.25,6.15);
  poly(c,s,[-4,-4],[4,-3],[5.3,-.2],[6,1.5],[5,2],[4,4.5],[2,5.4],[-2,4],[-4,0]);
  oval(c,tint(s,14),[2,-1],2.9,2.8);
  if (!back) {
    oval(c,'#352c2a',[3.85,.1],.73,.9);
    oval(c,tan,[2.15,1.96],1.14,.55);
    if(p.kind==='Veteran'||style===3) {
      poly(c,tint(h,10),[-2,1],[1,3.2],[4.6,2.7],[4.2,5.4],[1,6.55],[-2.1,4.25]);
    }
    line(c,tint(s,-57),.61,[2.9,3.36],[4.2,3.12]);
  }
  if(back) oval(c,h,[0,-.45],5.95,5.7);
  else poly(c,h,[-5.2,2.35],[-6,-3],[-3.7,-6.2],[2.1,-6.65],[5.3,-4.6],[4.4,-1.7],[1,-3],[-.64,-1.7],[-1.7,2.6]);
  oval(c,h,[0,-4.3],5.55,3.04);
  oval(c,hairLight,[-1.7,-5.68],3.44,1.45,-.13);
  if(!back) oval(c,s,[-1.7,1],1.46,1.62);
  if(cap) {
    oval(c,'#304952',[0,-4.58],6,3.67);
    line(c,'#273941',2,[-5.1,-3.1],[8.5,-2.7]);
    oval(c,'#d48147',[1.65,-5.22],1.28,1.45);
  } else if(style===1) {
    oval(c,'#df6335',[0,-4.72],6.2,4.74);
    line(c,'#f68442',2.6,[-5,-3.72],[5,-3.65]);
    line(c,'#f79b61',1.2,[-4,-6],[-2,-8]);
  } else if(style===0) {
    for(let i=0;i<5;i++) oval(c,i===2?hairLight:h,[-5+i*2.42,-5+Math.abs(i-2)*.55],2.3,2.78);
  }
  c.restore();
}

function body(c:Ctx,p:Profile,pose:Pose) {
  const { skin,shirt,pants,build }=appearance(p);
  const {back,crouch,climbing,reach,resting,stride,sway,wave}=pose;
  const shorts = p.kind==='Gym bro' || p.look%3===0;
  c.save();
  c.translate(...pose.base);
  c.scale(pose.facing*pose.size,pose.size);
  const hip:Pt=[climbing?sway*2.4:0,-34+crouch*10+Math.abs(stride)*1.45];
  const shoulder:Pt=add(hip,(climbing?reach*2.25:1.35)+crouch*4,-20+crouch*4);
  const arms=pose.contacts;
  const nearSign=pose.facing;
  function leg(i:number) {
    const s=i===0?-1:1;
    const pelvis=add(hip,s*3.2,-.4);
    const jog=s*stride;
    const ankle:Pt = arms ? arms[2+i] : climbing ? [s*(9+sway*4),-4-(s*sway+1)*4]
      : [s*3+jog*11, -2-Math.max(0, -s*sway)*Math.abs(stride)*6+s*1.45];
    const knee=joint(pelvis,ankle,16.5,16.6,climbing ? -s : -1);
    const shadow=i===0?-24:0;
    limb(c,pelvis,knee,7.7,pants,shadow);
    limb(c,knee,ankle,shorts?4.9:5.85,shorts?skin:pants,shadow);
    if(shorts) {
      limb(c,pelvis,lerp(pelvis,knee,.84),8.7,pants,shadow);
      if(p.kind==='Gym bro') {
        line(c,'#fcf4d9',5.35,lerp(knee,ankle,.54),ankle);
        line(c,'#558f98',1,add(lerp(knee,ankle,.64),-2.2,0),add(lerp(knee,ankle,.64),2.2,0));
      }
    } else line(c,tint(pants,25),4.55,add(ankle,-1.77,-3),add(ankle,1.3,-2.7));
    const toe=add(ankle,climbing?-s*3.78:4.8,.91);
    line(c,'#202f35',4.97,ankle,toe);
    line(c,p.kind==='Gym bro'?'#f6ac38':'#de7734',2.4,add(ankle,1,-1.2),add(toe,-.8,-1.12));
  }
  function arm(i:number) {
    const s=i===0?-1:1;
    const a=add(shoulder,s*(back?5.48:4.74)*build,-.22);
    let b:Pt;
    if(arms) b=arms[i];
    else if(climbing) b=add(a,s*5.3+reach*2,-12+s*reach*8);
    else if(wave) b=add(a,s*8,-17+s*2);
    else if(resting) b=add(a,-s*3+4,14-Math.max(0,reach)*9);
    else b=add(a,1.5-s*stride*9,20-Math.abs(stride)*3);
    const mid=joint(a,b,11.35,11.75,climbing||wave?s:1);
    const dark=i===0?-24:0;
    limb(c,a,mid,5.14*build,skin,dark);
    limb(c,mid,b,4.07*build,skin,dark);
    if(p.kind!=='Gym bro') limb(c,a,lerp(a,mid,.48),6.78*build,shirt,dark);
    oval(c,tint(skin,dark+5),b,2.36,2.48);
    if(i===1&&p.kind==='Regular') line(c,'#22444b',1.9,add(lerp(mid,b,.71),-1.93,0),add(lerp(mid,b,.71),1.93,0));
  }
  arm(0); leg(0); leg(1);
  oval(c,pants,hip,7.85*build,5.69);
  line(c,tint(skin,-19),6,shoulder,add(shoulder,1,-6.7));
  const half=7.76*build;
  poly(c,tint(shirt,-22),add(hip,-6.85,1),add(shoulder,-half,-.2),add(shoulder,-2,-2.5),
    add(shoulder,3,-2.6),add(shoulder,half,-.2),add(hip,6.85,2.1));
  poly(c,shirt,add(hip,-6.78,-1),add(shoulder,-half,-.4),add(shoulder,-2,-2.9),
    add(shoulder,3,-2.6),add(shoulder,half,.1),add(hip,5,-2.6));
  poly(c,tint(shirt,25),add(shoulder,-half,-.5),add(shoulder,-2,-2.65),add(hip,-2,-4.5),add(hip,-5,-6));
  if (back) {
    const logo=add(shoulder,-.2,-.1);
    line(c,'#fff5ddcb',1.2,add(logo,-3,8),add(logo,-.4,4.5),add(logo,2.7,8));
  }
  if(climbing||p.kind!=='Beginner') {
    line(c,'#334344',1.85,add(hip,-7,-.5),add(hip,7,0));
    const chalk=add(hip,back?1:-6,2);
    oval(c,'#714f36',chalk,3.3,4.18);
    line(c,'#f2cc83',3.6,add(chalk,0,-.9),add(chalk,.45,2.45));
    line(c,'#f3eec4',1.5,add(chalk,-2.4,-2.81),add(chalk,2.45,-2.81));
    if(pose.rope) {
      for(const s of [-1,1]) line(c,'#e58b33',1.67,hip,add(hip,s*6,6));
    }
  }
  arm(1);
  head(c,add(shoulder,1.1,-8.28),p,back,(climbing?-.22:.04)+sway*.064*nearSign);
  c.restore();
}

export function portrait(c:Ctx,p:Profile) {
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  body(c,p,{base:[c.canvas.width*.46,c.canvas.height*2.71],size:c.canvas.height/27.5,
    facing:1,back:false,sway:0,stride:0,crouch:0,reach:0,climbing:false,rope:false,wave:false,resting:false});
}

export function receptionist(c:Ctx,time:number) {
  const p:Profile={id:0,name:'June',kind:'Regular',look:4392,skill:5,sends:0,visits:0,satisfaction:90,project:null,lastVisit:0};
  oval(c,'#56372c33',iso(19.7,11.05),21,8);
  body(c,p,{base:iso(19.7,11.05),size:1.07,facing:1,back:false,sway:Math.sin(time*.03),stride:0,crouch:0,
    reach:Math.sin(time*.09),climbing:false,rope:false,wave:false,resting:true});
}

export function drawPerson(c:Ctx, person:Customer, profile:Profile, wall:WallZone|undefined, route:Route|undefined,
  rendered:Pt, time:number, selected:boolean):Pt {
  const {scale}=appearance(profile);
  const size=scale*1.105;
  const walking=person.activity==='walking';
  const step=time*.606+person.id;
  const idle=time*.17+person.id;
  const walkingX=person.direction.x-person.direction.z;
  const facing=walkingX<0?-1:1;
  const onWall=!!wall && route && ['climbing','celebrating','landing'].includes(person.activity);
  const foot=onWall?routePoint(wall,route,.29,.35):rendered;
  const pose:Pose={base:add(foot,0,walking?-Math.abs(Math.cos(step))*2:Math.sin(idle)*.55),size,facing,
    back:person.direction.x+person.direction.z<0, stride:walking?Math.sin(step):0, sway:walking?Math.cos(step):Math.sin(idle)*.26,
    crouch:0,reach:Math.sin(idle),climbing:false,rope:false,wave:false,resting:person.activity==='resting'};
  if(onWall && route) {
    const t=clamp(1-(person.ticksLeft-(time%1))/person.duration);
    const rope=wall.discipline!=='boulder';
    const maxHeight=wall.height-(size*1.88+.12);
    const finish=person.completes?1:.48+(person.id%5)*.087;
    const land=person.activity==='landing';
    const progress=person.activity==='climbing'?t : 1;
    const descent=land?(rope?smooth(t):clamp(t/.76)**2):person.activity==='celebrating'?smooth((t-.36)/.64):0;
    const rise=maxHeight*finish*(1-descent);
    const steps=rise/.35;
    const k=progress*steps;
    const phase=Math.floor(k)+smooth((k%1-.15)/.76);
    const climbH=.3+(steps>0?phase/steps:0)*rise;
    pose.base=routePoint(wall,route,climbH,.23+descent*.72);
    pose.sway=Math.sin(phase*Math.PI*.85);
    pose.reach=Math.cos(phase*Math.PI*.8);
    pose.back=true;
    pose.facing=wall.facing==='+z'?1:-1;
    pose.climbing=descent<.94;
    pose.rope=rope;
    pose.wave=person.activity==='celebrating'&&descent<.08;
    if(pose.climbing && !land && !pose.wave) {
      const anchors=holdsFor(wall,route);
      const pos=pose.base;
      pose.contacts=[0,1,2,3].map(i=>{
        const arm=i<2;
        const side=i%2===0?-1:1;
        const x=side*(arm?13:9);
        const y=arm?-64+side*pose.reach*9:-6-side*pose.sway*6;
        let closest:Pt=[x,y],dist=19;
        for(const a of anchors) {
          const sx=(a.p[0]-pos[0])/size*pose.facing, sy=(a.p[1]-pos[1])/size;
          const delta=Math.hypot(sx-x,sy-y);
          if(delta<dist) {closest=[sx,sy];dist=delta;}
        }
        const blend=smooth(1-dist/20);
        return [mix(x,closest[0],blend),mix(y,closest[1],blend)];
      });
    }
    if(rope) {
      const anchor=routePoint(wall,route,wall.height-.25,.1);
      line(c,'#2f423bad',2.9,anchor,add(pose.base,0,-size*33));
      line(c,'#f8be54',1.58,anchor,add(pose.base,0,-size*33));
    }
    if(land) {
      pose.crouch=clamp(1-Math.abs(t-.84)*6.3);
      if(t>.7 && !rope) for(let j=0;j<8;j++) {
        oval(c,'#fcf5d996',add(pose.base,(j-4)*17*(t-.6),-(j%3+1)*15*(t-.67)),1.8,1.3);
      }
    }
  }
  oval(c,'#3a39322d',add(foot,3,1),21,7.1);
  oval(c,'#3a38312c',add(foot,1,0),12,4.6);
  if(selected) {
    c.strokeStyle='#fff7cf';c.lineWidth=4;
    c.beginPath();c.ellipse(...pose.base,22,9,0,0,Math.PI*2);c.stroke();
    const mark=add(pose.base,0,-size*71-8+Math.sin(idle)*3);
    poly(c,'#203f37',mark,add(mark,-9,-12),add(mark,9,-12));
    poly(c,'#fdc44e',add(mark,0,-2),add(mark,-7,-11),add(mark,7,-11));
  }
  body(c,profile,pose);
  return add(pose.base,0,-size*36);
}
