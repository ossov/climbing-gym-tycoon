import { CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, type Raycaster, SRGBColorSpace, Vector3 } from 'three';
import { centreX, centreZ, spectatorBench } from '../layout';
import { Solids } from './solids';

// Paint only the ink on timber, fabric and signs. Each decal is mounted on
// a real surface in world space, independent of camera direction.
export function imprint(group:Group,word:string,x:number,y:number,z:number,width:number,ink:string,floor=false){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=word?128:512;
  const c=canvas.getContext('2d')!;
  c.fillStyle=c.strokeStyle=ink;
  c.lineJoin='round';c.lineCap='round';
  if(word){
    c.font='900 75px "Segoe UI", sans-serif';
    c.textAlign='center';
    c.fillText(word,256,89,480);
  }else{
    c.lineWidth=9;
    c.beginPath();c.arc(256,256,227,0,2*Math.PI);c.stroke();
    c.beginPath();c.arc(321,158,33,0,2*Math.PI);c.fill();
    c.lineWidth=32;
    c.beginPath();c.moveTo(97,325);c.lineTo(198,166);c.lineTo(300,325);c.stroke();
    c.beginPath();c.moveTo(237,228);c.lineTo(310,228);c.lineTo(394,325);c.stroke();
    c.lineWidth=8;
    c.beginPath();c.moveTo(154,373);c.lineTo(357,373);c.stroke();
  }
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  const m=new Mesh(new PlaneGeometry(width,word?width/4:width),new MeshLambertMaterial({
    map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
  }));
  m.position.set(x,y,z);
  if(floor)m.rotation.x=-Math.PI/2;
  group.add(m);
}

const cedar='#a65d37', honey='#e29f5e', edge='#623928', green='#255650', steel='#324347';
const ivory='#fff1d5', terra='#bc5134', dark='#203b39';
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);

function plant(b:Solids,x:number,z:number,h=1,y=0){
  const previous=b.name;
  b.name='Planter';
  b.piece('bowl',terra,x,y+.23*h,z,.56*h,.46*h,.56*h);
  b.piece('post','#f49b5e',x,y+.45*h,z,.58*h,.084*h,.58*h);
  b.piece('post','#563626',x,y+.493*h,z,.5*h,.023*h,.5*h);
  for(let i=0;i<9;i++){
    const a=i*2.4,r=(i%3===0?.12:.23)*h;
    b.piece('rock',['#42855b','#82ac52','#275649'][i%3],
      x+Math.cos(a)*r,y+(.796+i*.018)*h,z+Math.sin(a)*r,.246*h,(i%2?.95:.76)*h,.21*h,
      .45+i%3*.197,Math.PI/2-a,0);
  }
  b.name=previous;
}

function bottle(b:Solids,x:number,y:number,z:number,colour:string){
  b.piece('post',colour,x,y+.158,z,.164,.316,.164);
  b.piece('post',dark,x,y+.34,z,.119,.059,.119);
  b.piece('post',ivory,x,y+.175,z,.169,.076,.169);
}
function bag(b:Solids,x:number,y:number,z:number,colour:string){
  b.piece('globe',colour,x,y+.29,z,.659,.631,.54);
  b.box(edge,x,y+.389,z-.123,.36,.46,.21);
  b.box(colour,x,y+.255,z+.185,.399,.291,.184);
  b.box(steel,x,y+.33,z+.29,.36,.047,.034);
  b.rod(steel,v(x-.14,y+.56,z),v(x+.14,y+.56,z),.061);
}

function reception(b:Solids,signs:Group){
  b.name='Check-in desk';
  // Teal counter with vertical slats, brass trim and a staff aisle behind it.
  b.box(dark,24.34,.521,14.439,6.22,1.042,1.052);
  b.box(cedar,21.54,.567,13.91,.742,1.134,2.03);
  for(let i=0;i<29;i++)b.box(i%2?green:'#28655d',21.43+i*.212,.593,14.973,.195,.944,.06);
  b.box(honey,24.34,.125,14.998,6.27,.109,.082);
  b.box('#f1b576',24.34,1.112,14.411,6.43,.158,1.313);
  b.box('#eab071',21.54,1.112,13.314,.826,.158,.889);
  b.box(green,24.34,.65,15.033,3.472,.71,.086);
  imprint(signs,'CHECK IN',24.62,.654,15.096,2.55,ivory);
  imprint(signs,'',23.064,.65,15.082,.539,'#ffce64');
  b.box(steel,23.64,1.25,14.232,.54,.099,.327);
  b.box(steel,23.64,1.51,14.232,.11,.481,.13);
  b.box('#213338',23.64,1.693,14.236,1.008,.632,.122);
  b.box('#5cb1ad',23.64,1.702,14.166,.926,.539,.021);
  b.box(ivory,23.64,1.687,14.303,.135,.087,.016);
  for(const x of [22.59,24.23,25.92]){
    b.box('#253539',x,1.223,14.956,.252,.064,.199);
    b.piece('box','#80c3b1',x,1.261,14.956,.197,.017,.152,.12);
    b.box(ivory,x,1.276,14.947,.061,.009,.04);
  }
  b.box(ivory,26.239,1.21,14.393,.554,.048,.638);
  b.box(terra,26.239,1.249,14.393,.572,.034,.66);
  b.piece('post',green,22.197,1.24,14.537,.397,.097,.397);
  b.rod(steel,v(22.197,1.24,14.537),v(22.197,1.979,14.537),.058);
  b.rod(steel,v(22.197,1.979,14.537),v(22.512,1.938,14.537),.058);
  b.piece('bowl','#f3ad44',22.517,1.853,14.537,.438,.27,.438,Math.PI);
  b.piece('globe','#ffe9a0',22.517,1.714,14.537,.254,.188,.254);
  plant(b,27.026,14.433,.536,1.19);
  plant(b,27.414,15.637,1.3);
  b.name='Lockers';
  b.box(green,27.15,1.17,10.717,1.263,2.34,4.17);
  b.box('#e7ac65',27.15,2.389,10.717,1.36,.113,4.318);
  for(let i=0;i<6;i++)for(let j=0;j<2;j++){
    const z=9.017+i*.679,y=.621+1.116*j;
    b.box(i%2?'#326861':'#37736a',27.81,y,z,.088,1.069,.638);
    b.box('#e8bc76',27.877,y+.03,z+.19,.053,.139,.064);
    b.box(i%2?'#366964':'#487d74',26.489,y,z,.13,1.079,.647);
    b.box('#f2c49b',26.413,y+.071,z+.2,.043,.152,.067);
    for(let k=0;k<2;k++)b.box(dark,26.416,y+.321+k*.073,z,.023,.026,.31);
  }
}
function sofa(b:Solids,x:number,z:number,n:number,side:boolean){
  b.name='Lounge sofa';
  const length=n*1.32+.389;
  const box=(colour:string,u:number,y:number,a:number,w:number,h:number,d:number)=>{
    if(side)b.box(colour,x+a,y,z+u,d,h,w);
    else b.box(colour,x+u,y,z-a,w,h,d);
  };
  box(edge,0,.203,0,length-.15,.312,1.265);
  box('#d87837',0,.532,0,length,.473,1.41);
  box('#c46231',0,.856,-.633,length,1.033,.32);
  for(const dir of [-1,1])box(terra,dir*(length/2-.129),.695,0,.282,.713,1.528);
  for(let i=0;i<n;i++){
    const u=(i-(n-1)/2)*1.317;
    box('#eb8944',u,.68,.195,1.294,.273,1.034);
    box('#f19954',u,1.026,-.39,1.298,.644,.277);
  }
  box(side?'#efbf65':'#406e61',-length*.32,1.063,-.145,.646,.58,.284);
}
function lounge(b:Solids){
  b.name='Lounge rug';
  b.box('#96442c',12.28,.02,15.046,8.47,.034,5.234);
  b.box('#ebaf62',12.28,.04,15.046,8.24,.012,4.951);
  b.box('#b95b3c',12.28,.05,15.046,8.03,.014,4.762);
  for(let i=0;i<15;i++){
    for(const z of [12.902,17.143])b.piece('box','#f3c476',8.755+i*.497,.064,z,.205,.012,.205,0,Math.PI/4);
    b.box('#edd1a6',8.72+i*.501,.021,17.723,.065,.018,.213);
  }
  sofa(b,13.018,16.524,4,false);
  sofa(b,8.935,14.975,2,true);
  b.name='Coffee table';
  for(const x of [11.799,14.3])for(const z of [14.225,15.235])b.box(edge,x,.31,z,.135,.521,.135);
  b.box(cedar,13.05,.581,14.74,3.134,.155,1.493);
  b.box('#f5c28a',13.05,.674,14.74,3.173,.079,1.516);
  b.box(ivory,13.522,.777,14.665,.671,.123,.79);
  b.box('#2c6361',13.522,.847,14.665,.678,.039,.799);
  b.box(ivory,13.522,.876,14.555,.482,.025,.057);
  for(const x of [12.18,13.03]){
    b.piece('bowl',ivory,x,.818,14.67,.226,.214,.226);
    b.piece('post','#663821',x,.926,14.67,.193,.014,.193);
  }
  plant(b,15.909,14.085,1.13);
  plant(b,8.125,17.28,1.26);
}
function bench(b:Solids,x:number,z:number,side=false){
  b.name='Bench';
  const board=(colour:string,u:number,h:number,k:number,w:number,d:number,depth:number)=>{
    if(side)b.box(colour,x+k,h,z+u,depth,d,w);
    else b.box(colour,x+u,h,z+k,w,d,depth);
  };
  for(const s of [-1,1]){
    board(steel,s*1.38,.25,0,.16,.489,.616);
    board(honey,0,.524,s*.176,3.742,.116,.333);
  }
  board(cedar,0,.269,0,3.42,.108,.168);
}

function rental(b:Solids,x:number,z:number){
  b.name='Shoe rentals';
  const length=5.472,n=8;
  const unit=length/n;
  b.box(edge,x,.657,z,length,1.27,.054);
  for(let i=0;i<=n;i++)b.box(cedar,x-length/2+i*unit,.676,z,.061,1.296,.787);
  for(let i=0;i<=3;i++)b.box(honey,x,.088+i*.391,z,length+.106,.079,.831);
  for(let i=0;i<n;i++){
    const u=x-length*.5+unit*(i+.5);
    for(let j=0;j<3;j++){
      if((i+j*3)%5===0)continue;
      for(const side of [-1,1]){
        b.piece('globe',steel,u+side*.136,.195+j*.391,z,.216,.194,.781);
        for(const dir of [-1,1])b.box('#ffc246',u+side*.136,.258+j*.391,z+.258*dir,.133,.043,.169);
      }
    }
  }
}
function training(b:Solids,signs:Group){
  b.name='Warm-up bay';
  // Hangboard, resistance bands and a rubber warm-up strip.
  for(let j=0;j<3;j++){
    const x=23.802+j*1.267;
    b.box(['#448987','#43777a','#579a85'][j],x,.03,2.94,.95,.058,2.579);
    for(const z of [1.852,4.043])b.box('#aacaba',x,.067,z,.829,.014,.034);
    b.piece('post',j%2?'#a05234':'#3d7672',x,.192,1.713,.278,1.02,.278,0,0,Math.PI/2);
  }
  for(const x of [26.611,27.665]){
    b.box(steel,x,1.39,.54,.151,2.781,.165);
    b.box(steel,x,.066,.54,.28,.133,.831);
  }
  b.box(honey,27.133,2.479,.519,1.529,.48,.334);
  for(let i=0;i<4;i++)for(const y of [2.36,2.562])b.box(edge,26.625+i*.345,y,.697,.176,.067,.042);
  b.rod(steel,v(26.56,1.876,.54),v(27.7,1.876,.54),.06);
  for(const [i,col] of ['#f3bc42','#e95d39','#19aa94'].entries()){
    const x=26.819+i*.298;
    b.rod(col,v(x,1.877,.54),v(x-.083,.689,.54),.04);
    b.rod(col,v(x,1.877,.54),v(x+.083,.689,.54),.04);
    b.rod(col,v(x-.083,.689,.54),v(x+.083,.689,.54),.04);
  }
  b.box(green,24.383,3.1,.091,3.442,.642,.12);
  imprint(signs,'WARM UP',24.383,3.1,.16,2.64,ivory);
}

export function decor(){
  const group=new Group(),b=new Solids();
  reception(b,group);lounge(b);training(b,group);
  const railX=centreX+spectatorBench.railX,slabZ=centreZ+spectatorBench.galleryZ;
  bench(b,railX,13.348,true);
  bench(b,17.236,5.537);
  bench(b,8.886,slabZ);
  bag(b,railX+.07,.587,14.99,'#da8641');
  bag(b,11.193,0,5.555,'#c4523b');
  bag(b,15.256,0,5.604,'#eb9038');
  bottle(b,7.294,.585,slabZ+.16,'#db613a');
  bottle(b,18.7,.585,5.38,'#6098a1');
  b.name='Chalk station';
  for(const x of [16.158,17.75]){
    b.piece('bowl','#28474b',x,.764,5.544,.544,.36,.544);
    b.piece('post',ivory,x,.955,5.544,.538,.039,.538);
  }
  rental(b,19.848,19.276);
  bench(b,4.225,18.936);
  bench(b,25.39,5.551);
  bag(b,3.105,.585,18.977,steel);
  bag(b,24.286,.585,5.546,'#6a976c');
  bottle(b,26.677,.585,5.556,terra);
  b.name='Shoe rentals';
  b.box(green,21.363,1.645,19.354,1.718,.614,.088);
  imprint(group,'RENTALS',21.363,1.636,19.405,1.498,ivory);
  b.box(cedar,21.363,1.416,19.354,.091,.324,.083);
  const news=new Group(),board=new Solids();
  news.name='events-board';
  board.name='Local events';
  board.box(edge,0,1.589,0,2.782,1.99,.143);
  board.box(cedar,0,1.59,.084,2.562,1.741,.037);
  board.box(dark,0,2.263,.119,2.482,.375,.037);
  imprint(news,'LOCAL EVENTS',0,2.26,.16,2.223,ivory);
  for(let i=0;i<3;i++){
    board.box([ivory,terra,green][i],(i-1)*.796,1.412,.137,.657,1.06,.051);
    imprint(news,'',(i-1)*.796,1.458,.173,.512,i?ivory:green);
  }
  news.add(board.build());news.rotation.y=Math.PI/2;news.position.set(.13,0,18.01);group.add(news);
  plant(b,1.176,17.94,1.102);
  plant(b,6.99,19.21,1.32);plant(b,16.41,19.186,1.116);
  plant(b,5.36,16.009,1.09);plant(b,27.144,19.181,1.321);
  b.name='Entrance';
  b.box(green,24.551,.016,19.041,3.489,.027,1.779);
  imprint(group,'WELCOME',24.551,.042,19.041,2.568,ivory,true);
  imprint(group,'',14.502,.016,9.469,4.534,'#ffdaa1',true);
  group.add(b.build());
  group.position.set(-centreX,0,-centreZ);
  return group;
}

export function pickFurniture(room:Group,ray:Raycaster){
  for(const hit of ray.intersectObject(room)){
    if(hit.instanceId===undefined)continue;
    const name:string|undefined=hit.object.userData.names?.[hit.instanceId];
    if(name)return {name,point:hit.point};
  }
  return null;
}
