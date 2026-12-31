import { CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { Form } from '../characters/form';

// Original linework in the UVs of the actual arm, with the seam on the inside.
// White leaves the underlying vertex colour and the studio lighting intact.
function skin(arm:Form,orientation:number){
  const mesh=arm.children.find(p=>p instanceof Mesh) as Mesh;
  const geo=mesh.geometry,pos=geo.getAttribute('position');
  const uv:number[]=[];
  for(let i=0;i<pos.count;i+=3){
    const angles=[i,i+1,i+2].map(j=>{
      const a=Math.atan2(pos.getZ(j),-pos.getX(j))-orientation;
      return Math.atan2(Math.sin(a),Math.cos(a));
    });
    const seam=Math.max(...angles)-Math.min(...angles)>Math.PI;
    for(let j=0;j<3;j++)uv.push(seam?0:.5+angles[j]/(Math.PI*2),1-(.061-pos.getY(i+j))/.4);
  }
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#fff';c.fillRect(0,0,1024,1024);
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
  const material=(mesh.material as MeshStandardMaterial).clone();
  material.map=texture;mesh.material=material;
  return {c,texture};
}

export function mothInk(arm:Form){
  const {c}=skin(arm,2.49);
  c.translate(512,453);c.scale(1,.82);
  c.lineCap=c.lineJoin='round';c.strokeStyle='#554451';
  const ink=(path:string,width=2.6)=>{
    c.lineWidth=width;c.stroke(new Path2D(path));
  };
  ink('M0 -28Q-11 -18 -5 9L0 41L5 9Q11 -18 0 -28Z',3.5);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    ink('M3 -23Q8 -40 23 -49M6 -13Q49 -64 103 -51Q95 -18 75 -8Q54 2 8 8',3.4);
    ink('M8 8Q62 -5 66 7Q68 28 52 41Q35 56 21 34L5 18',3.2);
    ink('M9 -6Q42 -37 76 -39Q53 -18 25 -8M14 2Q64 -15 80 -33M12 12Q43 8 56 28M18 20Q29 36 42 39',2);
    ink('M46 -22C34 -28 27 -12 41 -13Q47 -14 46 -22M35 21C40 16 46 25 39 28Q33 27 35 21',2.2);
    c.restore();
  }
}

export async function shoulderInk(arm:Form){
  const {c,texture}=skin(arm,.59);
  const dark='#291e2b',grey='#695967',light='#b7a7aa';
  c.save();c.translate(317,96);c.scale(.98,.98);
  c.lineCap=c.lineJoin='round';
  const draw=(path:string,fill='',stroke=dark,w=4)=>{
    const p=new Path2D(path);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p)}
  };
  // A ribbon-like tail above a diving fox, turning through the shoulder.
  draw('M103 170C-28 53 124 5 166 92S293 178 329 91C360 15 232 108 220 36Q211 5 252 22Q223 21 235 41C265 68 361 4 357 91C344 213 187 180 139 99S32 99 103 170Z',grey);
  draw('M76 138C-3 82 124 9 149 77S260 186 311 134S402 64 359 48','',dark,2.7);
  for(let i=0;i<6;i++){
    const x=51+i*15;
    const y=67+Math.pow((i-3)*.95,2)*2;
    draw('M'+x+' '+y+'q18 1 12 18t12 12','',dark,6);
  }
  draw('M100 140Q51 162 91 197C123 225 172 146 245 171Q350 201 308 306Q294 347 230 378L177 417L153 384L201 340Q258 284 234 251Q185 291 148 248Q111 293 86 288L112 270L118 231Q46 204 61 165Z',grey);
  draw('M108 153C60 249 186 120 244 171Q340 205 305 293Q293 213 243 221C186 222 162 272 118 231Q38 206 68 163Z',dark);
  draw('M226 352Q284 327 310 285Q317 341 250 379L206 443L146 497L119 534L129 496L176 434L212 399Z',dark);
  draw('M165 390L80 418Q63 430 53 477L46 490L43 468L58 422Q67 402 163 380Z',dark);
  draw('M155 241L116 266L101 309L120 293L139 282L166 264Z',dark);
  for(let i=0;i<6;i++){
    const x=158+i*12;
    draw('M'+x+' '+(222-i*4)+'q-18 27 17 44','',dark,5);
    draw('M'+(x+30)+' '+(320+i*7)+'q49 8 88 -49','',light,2.6);
  }
  draw('M119 362L107 302L146 330L177 307L172 359L190 378L159 383L142 412L126 384L96 371Z',dark);
  draw('M117 319L137 355L119 345ZM168 321L151 354L166 346Z',grey,'');
  draw('M119 362L135 370L130 373ZM166 362L149 370L155 373Z','#fff','');
  draw('M117 351Q85 333 92 306T69 292Q54 316 73 327C108 363 53 384 28 363M177 346C233 324 177 307 220 273M182 378C255 357 288 459 336 387Q358 362 329 362','',dark,3);
  draw('M71 204C34 167 6 236 41 251S148 214 165 248M198 164C256 112 334 213 364 159','',dark,3);
  for(const [x,y,r] of [[192,186,11],[285,323,14],[45,340,12],[349,262,9],[206,59,8],[114,453,11],[299,421,9]]){
    c.save();c.translate(x,y);c.scale(r,r);
    draw('M0 -1.5Q.12 -.12 1 0Q.12 .12 0 1.5Q-.12 .12 -1 0Q-.12 -.12 0 -1.5Z','#fff',dark,.18);
    c.restore();
  }
  c.restore();
  const font=await new FontFace('Tagalog','url('+new URL('./NotoSansTagalog-Regular.ttf',import.meta.url).href+')').load();
  document.fonts.add(font);
  c.fillStyle=dark;c.font='102px Tagalog';c.textAlign='center';
  for(const [j,char] of Array.from('ᜆᜎᜋᜃ').entries()){
    const m=c.measureText(char);
    c.fillText(char,372+93*j,779+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,82);
  }
  texture.needsUpdate=true;
}
