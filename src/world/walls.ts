import type { Route, WallZone } from '../shared/contract';
import { gradeLabel } from '../shared/palette';
import { add, box, floor, iso, lerp, line, oval, poly, seeded, sign, tint, type Ctx, type Pt } from './art';

const palette: Record<string, [string,string,string]> = {
  slab: ['#efcf9e','#a9cabc','#68a8a0'],
  vert: ['#648a95','#80a9ad','#406270'],
  cave: ['#ed9468','#f5bc72','#da6246'],
  lead: ['#e0ac73','#f7d783','#cb8052'],
  rope: ['#e9d3a7','#f9e8c0','#d6b48c'],
  auto: ['#78aaa7','#a3cac2','#47878a'],
};

export function wallWidth(w: WallZone) {
  return w.facing === '+z' ? w.width : w.depth;
}

export function panel(w: WallZone, u: number, h: number, offset = 0): Pt {
  const t = h / w.height;
  const out = 0.1 + (w.angle === 'overhang' ? Math.max(0, (t - 0.22) * 1.62)
    : w.angle === 'slab' ? 0.8 * (1 - t) : 0.18) + offset;
  return w.facing === '+z' ? iso(w.x + 12 - w.width/2 + u, out, h) : iso(out, w.z + 9 - w.depth/2 + u, h);
}

export function routePoint(w: WallZone, r: Route, h: number, out = 0) {
  const sway = Math.sin(h * 1.28 + r.revision * 1.7 + w.x * 0.72 + r.lane * 2) * 0.36;
  return panel(w, (r.lane + .5) * wallWidth(w)/2 + sway, h, out);
}

function volume(c: Ctx, a: Pt, b: Pt, d: Pt, colour: string, amount: number) {
  const center = add(lerp(lerp(a,b,.48),d,.34),amount,10);
  poly(c,'#38291a45',add(a,1,7),add(b,1,7),add(d,1,7));
  poly(c,colour,a,b,d);
  poly(c,tint(colour,28),a,b,center);
  poly(c,tint(colour,-34),b,d,center);
  poly(c,tint(colour,-6),a,d,center);
  for (const corner of [a,b,d]) oval(c,'#2c25206e',lerp(corner,center,.25),1.15,1.15);
}

function grip(c: Ctx, p: Pt, size: number, col: string, turn: number, kind: number) {
  c.save();
  c.translate(...p);
  c.rotate(turn);
  c.scale(size,size);
  oval(c,'#251e2457',[.18,.45],1.02,.64);
  const edge=tint(col,-55);
  if(kind<.65) {
    poly(c,edge,[-1,.12],[-.7,-.42],[.13,-.65],[.95,-.18],[.6,.55],[-.21,.79],[-.9,.5]);
    poly(c,col,[-1,.12],[-.71,-.49],[.13,-.74],[.96,-.24],[.63,.25],[-.43,.44]);
    poly(c,tint(col,42),[-1,.12],[-.71,-.49],[.13,-.74],[.48,-.5],[-.42,-.2]);
    if(kind<.25) line(c,edge,.22,[-.36,.08],[.13,-.12],[.42,-.05]);
  } else {
    oval(c,edge,[0,.12],.98,.8);
    oval(c,col,[-.06,-.14],.95,.69);
    oval(c,tint(col,44),[-.25,-.43],.54,.25,-.23);
  }
  if(size>4) oval(c,'#44363aab',[.12,.11],.106,.106);
  c.restore();
}

export function paintMats(c: Ctx) {
  box(c,.1,.1,4.75,16.8,.19,'#75939a',0,'#3c5460');
  box(c,4.85,.1,18.15,4.9,.19,'#92afaf',0,'#466470');
  for (let i=0; i<10; i++) {
    const z=.12+i*1.67, x=4.86+i*1.8;
    floor(c, i%2 ? '#809da5' : '#7a979f', .16,z,4.65,1.64,.2);
    floor(c, i%2 ? '#9cb6b4' : '#94b2b2', x,.16,1.77,4.8,.2);
    line(c,'#c1d1ca',1.4,iso(.12,z,.204),iso(4.79,z,.204));
    line(c,'#cad8cb',1.4,iso(x,.16,.204),iso(x,4.94,.204));
  }
  line(c,'#405d6e',4,iso(.18,16.81,.21),iso(4.77,16.81,.21),iso(4.77,4.91,.21),iso(22.9,4.91,.21),iso(22.9,.12,.21));
  c.setLineDash([12,10]);
  line(c,'#fff0bf',2.6,iso(4.5,16.55,.21),iso(4.5,4.64,.21),iso(22.67,4.64,.21));
  c.setLineDash([]);
  poly(c,'#14293a28',iso(.2,.2,.22),iso(22.7,.2,.22),iso(22.7,1.4,.22),iso(3.45,2.6,.22),iso(1.55,16.8,.22),iso(.2,16.8,.22));
}

function surface(c: Ctx, wall: WallZone) {
  const [a,b,d] = palette[wall.id];
  const width = wallWidth(wall), h = wall.height, dir = wall.facing === '+z' ? 1 : -1;
  const p = (u: number, height: number, depth = 0) => panel(wall,u,height,depth);
  const pt = (u: number, height: number) => p(u*width,height*h);
  const r = seeded(Math.round(419*width+102*wall.x));
  const bottom = .19;
  const rear = (u: number, ht: number) => dir===1 ? iso(wall.x+12-width/2+u,-.28,ht) : iso(-.28,wall.z+9-width/2+u,ht);
  poly(c,'#553f35',rear(width,bottom),rear(width,h),p(width,h),p(width,h*.22),p(width,bottom));
  poly(c,a,p(0,bottom),p(width,bottom),p(width,h*.22),p(width,h),p(0,h),p(0,h*.22));
  if (wall.id==='vert' || wall.id==='auto') {
    poly(c,d,pt(0,1),pt(1,.53),pt(1,1));
    poly(c,b,pt(0,.04),pt(.7,.04),pt(.35,.49),pt(0,.72));
    poly(c,'#ffefcd',pt(.24,.57),pt(.6,.04),pt(.68,.04));
  } else if(wall.angle==='overhang') {
    poly(c,b,pt(0,1),pt(.56,1),pt(.32,.46),pt(0,.3));
    poly(c,d,pt(1,1),pt(.95,1),pt(.42,.34),pt(1,.22));
    poly(c,'#4f272034',pt(0,.22),pt(1,.22),pt(1,.04),pt(0,.04));
    line(c,'#583f3847',2,pt(0,.22),pt(1,.22));
  } else {
    poly(c,b,pt(.1,1),pt(.68,1),pt(.46,.58),pt(.27,.41));
    poly(c,d,pt(.52,.04),pt(1,.04),pt(1,.73),pt(.85,.52));
    poly(c,'#fff3cc66',pt(0,.78),pt(.24,.51),pt(0,.15));
  }
  for(let i=0;i<=4;i++) {
    const u=i*.25*width;
    line(c, '#36282047',i%4===0?2.8:1.1,p(u,bottom),p(u,.22*h),p(u,h));
    line(c, '#ffffff38',1,p(u+.025,bottom),p(u+.025,.22*h),p(u+.025,h));
  }
  for(let j=1;j<h/1.7;j++) line(c,'#33281f38',1,p(0,1.7*j),p(width,1.7*j));
  for(let i=.18;i<width;i+=.39) for(let j=.41;j<h;j+=.38) {
    oval(c,'#30252652',p(i,j),1.18,1);
    if(r()<.15) oval(c,'#fff4cc79',p(i+.08,j+.03),.8,1.1);
  }
  // Scuffs, chalk, and two small triangular volumes.
  for (let i=0;i<18;i++) {
    const u=r()*width, v=.5+r()*(h-1);
    line(c,'#f5edda42',1,p(u,v),p(u+.08,v+.11));
  }
  volume(c,pt(.32,.6),pt(.61,.67),pt(.52,.43),wall.id==='vert'?'#efb778':'#42616c',-dir*5);
  volume(c,pt(.66,.33),pt(.9,.39),pt(.78,.2),wall.id==='auto'?'#ffd08e':'#f1e7c8',-dir*4);
  for(let i=0;i<20;i++) {
    const u=(.03+r()*.94)*width, v=(.08+r()*.82)*h;
    grip(c,p(u,v),2+r()*3.7,i%2?'#f0e5c9':'#2e5057',r()*2-1,r());
  }
  poly(c,'#80573b',rear(0,h),rear(width,h),p(width,h),p(0,h));
  line(c,'#524434',10,p(0,h),p(width,h));
  line(c,'#e9b26e',6,p(0,h+.09),p(width,h+.09));
  line(c,'#ffda92',2.3,p(0,h+.16),p(width,h+.16));
  line(c,'#573e30',6,p(0,bottom),p(width,bottom));
  // Timber area signs are mounted on the top rails.
  const m = add(p(width/2,h),0,-13);
  const sw = Math.min(73, wall.name.length*5.6+14);
  const rail = (u:number,v:number): Pt => add(m,u,v+dir*u*17/40);
  poly(c,'#203d3d',rail(-sw,-11),rail(sw,-11),rail(sw,12),rail(-sw,12));
  line(c,'#e7bd77',2.6,rail(-sw,-11),rail(sw,-11));
  sign(c,m,dir,wall.name.toUpperCase(),13,'#fff5d6',sw*2-12);
}

export function holdsFor(w: WallZone, r: Route) {
  const rand=seeded(w.id.charCodeAt(0)*957+r.lane*67+r.revision*128);
  const count=Math.round((w.height-.64)/.4);
  return Array.from({ length:count }, (_,i) => {
    const h=.45+i*(w.height-.9)/(count-1);
    const dx=(i%2===0?-1:1)*(9+rand()*6);
    return { p:add(routePoint(w,r,h),dx,dx*(w.facing==='+z'?.22:-.22)), size:5+rand()*4.8-r.grade*.26,
      kind:rand(), turn:(rand()-.5)*1.8 };
  });
}

function drawRoute(c: Ctx, w: WallZone, r: Route) {
  const holds=holdsFor(w,r);
  const rope=w.discipline!=='boulder';
  if(rope) {
    const top=panel(w, (r.lane+.5)*wallWidth(w)*.5,w.height-.18,.1);
    const bottom=panel(w,(r.lane+.5)*wallWidth(w)*.5,.26,.43);
    const end=add(bottom, w.discipline==='autobelay'?0:17,0);
    line(c,'#27363fb0',3.7,add(top,3,2),add(end,3,2));
    line(c,w.discipline==='lead'?'#ffdf98':'#fdf6df',2.1,top,end);
    if(w.discipline==='topRope') line(c,'#e37847',2,top,add(bottom,-5,0));
    oval(c,'#31464c',top,8,10);
    oval(c,'#ced9c9',top,4.6,5.2);
    oval(c,'#464443',top,2,3);
    if(w.discipline==='lead') for(let i=1;i<=5;i++){
      const p=lerp(top,end,i/6);
      line(c,'#34434a',3,add(p,-5,-5),p,add(p,0,6));
      oval(c,'#eeb442',add(p,0,6),2.5,3.6);
    }
  }
  holds.forEach(({ p, size, turn, kind },i) => {
    if (i%3===0) oval(c,'#ffffff28',p,size*1.7,size*.94,turn);
    grip(c,p,size*(i===holds.length-1?1.45:1),r.colour,turn,kind);
  });
  const foot = routePoint(w,r,.84);
  const dir = w.facing==='+z'?1:-1;
  const at = add(foot, -23*dir,-2);
  c.save();
  c.translate(...at);
  c.transform(1,dir*.425,0,1,0,0);
  c.fillStyle='#213839';
  c.fillRect(-15,-10,30,19);
  c.fillStyle=r.colour;
  c.fillRect(-15,-10,30,3);
  c.restore();
  sign(c,add(at,0,1),dir,r.pending?'SET':gradeLabel(w.id,r.grade),11,'#fff7dc',27);
}

export function paintWalls(c: Ctx, walls: WallZone[], routes: Route[]) {
  for(const w of walls) {
    surface(c,w);
    for(const r of routes.filter(r=>r.zoneId===w.id)) drawRoute(c,w,r);
  }
}
