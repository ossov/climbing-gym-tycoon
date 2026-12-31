import { add, box, floor, gradient, iso, lerp, line, oval, poly, seeded, sign, summit, type Ctx, type Pt } from './art';
import { paintMats, paintWalls } from './walls';
import { foundation } from './valley';
import type { Route, WallZone } from '../shared/contract';

export function plant(c: Ctx, x: number,z: number, size=1, base=0) {
  const rand=seeded(Math.floor(x*182+z*456));
  c.save();
  c.translate(...iso(x,z,base));
  c.scale(size,size);
  oval(c,'#462f2440',[7,0],23,8);
  poly(c,'#a04b34',[-18,-28],[18,-28],[13,0],[0,5],[-13,0]);
  poly(c,'#d56d43',[-18,-28],[5,-26],[2,5],[-13,0]);
  oval(c,'#ee9261',[0,-28],19,8);
  oval(c,'#583824',[0,-28],16,6);
  for (let i=0;i<11;i++) {
    const a=(i*.52+rand()*.28);
    const dx=Math.cos(a)*(16+rand()*17);
    const dy=Math.sin(a)*14-rand()*24-40;
    const mid:Pt=[dx*.62,dy-14];
    const end:Pt=[dx,dy];
    line(c, '#365e38',1.7,[0,-28],mid);
    const l=add(mid,-9,1),r=add(mid,7,-4);
    const top:Pt=[dx*1.2,dy+5];
    const b:Pt=[dx*.3,-32];
    poly(c,['#397746','#558e49','#356646'][i%3],b,l,mid,top);
    poly(c,['#9fb64e','#78a746','#97bf70'][i%3],b,mid,r,end,top);
  }
  c.restore();
}

function windowBay(c: Ctx, p: Pt, dir:number, width:number, height:number) {
  c.save();
  c.translate(...p);
  c.transform(1,dir*.425,0,1,0,0);
  c.fillStyle='#754f39';
  c.fillRect(-width/2,-height,width,height);
  c.fillStyle=gradient(c,[0,-height],[0,-8],'#9bdbd6','#e4ebd2','#8db6a2');
  c.fillRect(-width/2+5,-height+5,width-10,height-62);
  for(let i=-1;i<=1;i++) {
    const u=i*width*.3;
    poly(c,'#80a8a146',[u-width*.16,-57],[u,-height*.68],[u+width*.16,-57]);
  }
  poly(c,'#fffbea60',[-width/2+6,-height+8],[-5,-height+8],[-width*.38,-height*.42],[-width/2+6,-height*.42]);
  for(let i=0;i<3;i++){
    c.fillStyle='#354e49';
    c.fillRect(-width/2, -height+(height-55)*(i+1)/3,width,5);
  }
  c.fillStyle='#3d544e';
  c.fillRect(-2,-height,5,height-54);
  c.fillStyle='#f0bb72';
  c.fillRect(-width/2,-height-3,width,4);
  for(let i=1;i<7;i++) c.fillRect(i*width/7-width/2,-48,1.8,48);
  c.restore();
}

function floorboards(c: Ctx) {
  const rand=seeded(32);
  box(c,0,0,24,18,.63,'#e1b380',-.65,'#88563c','#a86d46');
  for(let z=0;z<18;z+=.45){
    let x=0;
    while(x<24) {
      const w=Math.min(24-x, (x===0 ? 1 : 2.9) + rand()*3);
      const color=['#e5bb84','#edc38b','#efc995','#eac088','#e8bf83','#f2cd98'][Math.floor(rand()*6)];
      floor(c,color,x,z,w,.451);
      line(c,'#91634350',.95,iso(x,z+.45),iso(x+w,z+.45),iso(x+w,z));
      if(rand()>.46) line(c,'#aa743933',1.3,iso(x+w*.18,z+.25),iso(x+w*.57,z+.25));
      x+=w;
    }
  }
  for(const h of [-.12,-.46,-.65]) {
    line(c,h===-.12?'#ffda95':'#694832',3,iso(0,18,h),iso(24,18,h),iso(24,0,h));
  }
  for (let i=0;i<23;i+=2) {
    line(c,'#693f31',3,iso(i,18,-.14),iso(i,18,-.61));
    if(i<18) line(c,'#633d29',3,iso(24,i,-.14),iso(24,i,-.61));
  }
  paintMats(c);
  // Woven lounge rug.
  floor(c,'#b78758',8.8,11.7,6.9,4.45,.01);
  floor(c,'#b75f3f',8.85,11.65,6.76,4.34,.03);
  floor(c,'#f5cf8a',9.03,11.83,6.4,3.98,.04);
  floor(c,'#c1654c',9.12,11.92,6.22,3.8,.05);
  for(let i=0;i<8;i++){
    const x=9.6+i*.75;
    for (const z of [12.28,15.28]) {
      poly(c,'#f1b968',iso(x-.26,z,.06),iso(x,z-.23,.06),iso(x+.26,z,.06),iso(x,z+.23,.06));
    }
  }
  // Painted floor insignia.
  c.save();
  c.translate(...iso(11.5,8.32));
  c.transform(.96,.408,-.96,.408,0,0);
  c.globalAlpha=.54;
  c.beginPath(); c.arc(0,0,78,0,Math.PI*2); c.strokeStyle='#fff2c6'; c.lineWidth=4; c.stroke();
  c.beginPath(); c.arc(0,0,70,0,Math.PI*2); c.lineWidth=1.4; c.stroke();
  summit(c,0,-3,93,'#fff8d7');
  c.textAlign='center'; c.fillStyle='#fffcdf'; c.font='900 15px Arial';
  c.fillText('HIGHLINE',0,38);
  c.restore();
}

function booth(c: Ctx) {
  floor(c,'#8135262c',17.45,10.42,5.9,2.7);
  box(c,17.55,11.6,5.05,1.05,1.16,'#397e77',.02,'#23494a','#29605e');
  for(let i=0; i<19; i++) {
    const x=17.67+i*.263;
    line(c,'#144947',2.6,iso(x,12.66,.14),iso(x,12.66,1.14));
  }
  box(c,17.42,11.48,5.34,1.27,.16,'#f1c180',1.14,'#b57143','#d09459');
  box(c,17.64,12.64,4.85,.06,.08,'#dcac68',.08);
  box(c,18.38,12.69,3.34,.045,.72,'#346662',.32,'#1c4341','#275350');
  sign(c,iso(20.05,12.76,.67),1,'CHECK  IN',17,'#fff4cd',111);
  box(c,20.55,11.77,.64,.37,.09,'#3a4747',1.31);
  line(c,'#314150',6,iso(20.86,11.96,1.37),iso(20.86,11.96,1.75));
  box(c,20.34,11.88,.98,.11,.68,'#41605d',1.58,'#232e36','#26383c');
  oval(c,'#87ad98',iso(20.83,12,1.9),4,3,.38);
  floor(c,'#fff3da',19.23,11.83,.56,.47,1.31);
  line(c,'#69473b',2,iso(19.28,11.99,1.32),iso(19.70,11.99,1.32));
  plant(c,18,12,.44,1.31);
  // Desk lamp
  line(c,'#4b4b42',4,iso(22.2,12,1.34),iso(22.2,12,2.43),iso(21.91,12,2.54));
  oval(c,'#ffdb76',iso(21.88,12,2.42),11,9);
  oval(c,'#fff6cb',iso(21.88,12,2.32),9,3);
  const mat = iso(20.5,16.65,.06);
  floor(c,'#385659',18.68,15.88,3.64,1.51,.04);
  c.save();
  c.translate(...mat);
  c.transform(1,.425,-1,.425,0,0);
  c.font='900 17px Arial'; c.fillStyle='#f6d78f'; c.textAlign='center';
  c.fillText('WELCOME',0,6);
  c.restore();
}

function bench(c: Ctx,x: number,z: number,length: number, right=false) {
  const slab=(a:number,b:number,w:number,d:number,h:number,col:string,y:number) =>
    right ? box(c,x+b,z+a,d,w,h,col,y) : box(c,x+a,z+b,w,d,h,col,y);
  for(const a of [.2,length-.34]) slab(a,.07,.13,.47,.5,'#36534c',0);
  for(let i=0;i<3;i++) slab(0,i*.22,length,.2,.14,'#edaa61',.48);
}

function lounge(c: Ctx) {
  floor(c,'#61261f47',9.1,13.66,5.4,1.6,.06);
  box(c,9.25,13.92,5,1.14,.48,'#d47633',.07);
  box(c,9.25,14.94,5,.3,.95,'#f29d41',.29,'#9f4b2c','#bd5d32');
  for(let i=0;i<3;i++) {
    const x=9.55+i*1.48;
    box(c,x,13.88,1.46,1,.21,'#ffb644',.52);
    box(c,x,14.63,1.46,.31,.63,'#ffad43',.68);
  }
  for(const x of [9.2,13.98]) box(c,x,13.89,.35,1.35,.64,'#f49733',.35);
  // Low table, coffee and guidebook.
  for (const x of [10.7,12.83]) for (const z of [12.34,13.02]) box(c,x,z,.1,.1,.5,'#6e4430',.05);
  box(c,10.53,12.22,2.58,1.08,.12,'#edb966',.53);
  box(c,11.64,12.45,.83,.58,.07,'#eee2c4',.65);
  floor(c,'#358989',11.65,12.45,.81,.56,.73);
  cup(c,10.96,12.76,.66,'#e7f0df');
  cup(c,12.82,12.64,.66,'#79b6b5');
  plant(c,15.11,14.7,1.12);
}

function cup(c:Ctx,x:number,z:number,h:number,fill:string) {
  const [a,b]=iso(x,z,h);
  line(c,fill,8,[a,b-2],[a,b-10]);
  oval(c,'#f9eed4',[a,b-11],5,2.7);
  oval(c,'#804232',[a,b-11],3.8,1.6);
}

function lockers(c: Ctx) {
  box(c,22.75,6.85,.88,4.5,2.36,'#578681',0,'#47766e','#315449');
  for(let i=0;i<6;i++) {
    const z=6.91+i*.74;
    box(c,23.64,z,.06,.695,2.18,i%2?'#5a8f86':'#659a8e',.09,'#39655f');
    for(let j=0;j<3;j++) line(c,'#244d45',1.8,iso(23.71,z+.16,1.77+j*.1),iso(23.71,z+.5,1.77+j*.1));
    line(c,'#fdd777',3,iso(23.73,z+.12,1.12),iso(23.73,z+.12,.94));
    line(c,'#80b3a7',1.8,iso(23.72,z+.66,.12),iso(23.72,z+.66,2.19));
  }
  box(c,22.66,6.76,1.07,4.68,.14,'#e9ba79',2.37);
  plant(c,23.18,7.24,.66,2.51);
}

function cubbies(c: Ctx) {
  box(c,1.3,16.78,5,.87,1.36,'#996039',0,'#99633c','#513f34');
  for(let i=0;i<7;i++) {
    const x=1.3+i*.71;
    box(c,x,16.86,.06,.87,1.38,'#db9d59');
    for(let j=0;j<2;j++){
      const h=.29+j*.63;
      for(let k=0;k<2;k++){
        const p=iso(x+.23+k*.27,17.66,h);
        line(c,'#252e33',9,p,add(p,-5,3));
        line(c,['#f4ba3e','#e56f34','#8ec2bc'][i%3],5,add(p,1,-3),add(p,-4,0));
      }
    }
  }
  for (const h of [.045,.67,1.36]) box(c,1.21,17.58,5.24,.23,.1,'#e7ad63',h);
  box(c,1.21,16.7,5.24,1.11,.1,'#e7ad63',1.36);
  plant(c,1.64,17.2,.72,1.47);
  box(c,4.85,17,.97,.39,.62,'#ca8d49',1.46,'#b47a33','#275457');
  sign(c,iso(5.32,17.41,1.77),1,'RENTALS',9,'#ffe6b3',36);
}

function bag(c: Ctx,x:number,z:number,col:string) {
  const p=iso(x,z,.08);
  oval(c,'#57433255',p,15,6);
  oval(c,'#263b3b',add(p,0,-6),10,9);
  oval(c,col,add(p,0,-11),10,9);
  oval(c,'#f6ecdb',add(p,0,-16),10,5);
  oval(c,'#453a3a',add(p,0,-16),7,3.8);
  line(c,'#3f4a45',2,add(p,-8,-16),add(p,-12,-20),add(p,-10,-23));
}

function bunting(c:Ctx,a:Pt,b:Pt,n:number) {
  const points: Pt[]=[];
  for(let i=0;i<=n;i++) {
    const k=i/n;
    const p=add(lerp(a,b,k),0,20*Math.sin(Math.PI*k));
    points.push(p);
    if(i>0){
      const f=points[i-1];
      const d=lerp(p,f,.14),e=lerp(p,f,.86);
      poly(c,['#ffda6d','#e36645','#d8eee3','#347e75'][i%4],d,e,add(lerp(p,f,.48),0,20));
    }
  }
  line(c,'#4f4036',2,...points);
}

export function room(c: Ctx, walls: WallZone[], routes: Route[]) {
  foundation(c);
  floorboards(c);
  windowBay(c,iso(1.4,-.16),1,115,257);
  windowBay(c,iso(-.16,1.25),-1,108,318);
  windowBay(c,iso(-.16,17.15),-1,74,284);
  windowBay(c,iso(23,-.12),1,88,247);
  box(c,-.19,-.19,.47,.47,8.25,'#ffc573',0,'#875331','#b9743e');
  paintWalls(c,walls,routes);
  bunting(c,iso(.07,.06,8.24),iso(8.7,.0,6.68),9);
  bunting(c,iso(8.7,.0,6.68),iso(16.4,.0,6.7),8);
  bunting(c,iso(16.4,.0,6.7),iso(24,.0,6.98),8);
  for (const x of [8.7,16.4,24]) line(c,'#745038',4,iso(x,0,5.55),iso(x,0,x===24?6.98:6.72));
  // Sunlight on the floor from the clerestory.
  for (let i=0;i<3;i++) {
    const p = 16+i*1.35;
    poly(c,'#fff2bb39',iso(p,4.9,.23),iso(p+.92,4.9,.23),iso(p-3.2,11.1),iso(p-4.64,11.1));
  }
  plant(c,23.34,1.49,1.12);
  plant(c,23.32,5.75,.88);
  plant(c,5.5,16.54,.84);
  bench(c,5.1,11.43,3.78,true);
  bench(c,15.6,5.27,3.3);
  bag(c,15.2,5.4,'#f18953');
  bag(c,18.36,5.8,'#54b19a');
  bag(c,5.38,10.3,'#ea9d44');
  bag(c,8.48,5.51,'#dc5149');
  plant(c,8.38,12.37,.85);
  lounge(c);
  lockers(c);
  cubbies(c);
  plant(c,23.39,13.36,1.27);
  plant(c,7.17,17.3,1.02);
  for(const [x,z,d] of [[7.8,17.75,9.8],[22.4,17.75,1.57]]) {
    for(let i=0;i<d;i+=.61) box(c,x+i,z,.11,.14,.73,'#cc9559',0);
    box(c,x,z-.04,d,.24,.15,'#efbe76',.71);
  }
  plant(c,17.6,17.55,.9);
  plant(c,23.33,17.43,.97);
}

export function frontDesk(c:Ctx) {
  booth(c);
}
