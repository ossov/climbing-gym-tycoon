import { add, gradient, iso, line, oval, poly, seeded, type Ctx, type Pt } from './art';

function pine(c: Ctx, x: number, y: number, h: number, seed: number, far = false) {
  const rand = seeded(seed);
  const t = rand();
  const dark = far ? '#759c8a' : t < 0.33 ? '#225e53' : t < 0.66 ? '#2e6150' : '#366a56';
  const mid = far ? '#8cae95' : t < 0.33 ? '#39826c' : t < 0.66 ? '#56895b' : '#508669';
  const light = far ? '#aac19a' : t < 0.33 ? '#72a574' : t < 0.66 ? '#90b264' : '#7bad78';
  c.save();
  c.translate(x, y);
  c.scale(h/100, h/100);
  if (!far) {
    poly(c, '#2f55402b', [-11,-1], [8,6], [54,-8], [21,-13]);
    poly(c, '#704d38',[-3,0],[-2,-36],[3,-36],[3,0],[0,2]);
    line(c, '#b07643', 2, [-2,-1],[-2,-27]);
  }
  for (let i = 0; i < 5; i++) {
    const y0 = -12 - i * 14, w = 25 - i * 3.6 + rand()*3;
    const top: Pt = [rand()*3 - 1.5, y0 - 39 + i*1.5];
    const l: Pt = [-w,y0-4], r: Pt = [w,y0-6];
    poly(c, dark, l, top, r, [w*.55,y0-5], [w*.69,y0], [6,y0-3], [-2,y0+2]);
    poly(c, mid, l, top, [3, y0 - 8], [-5,y0+1], [-12,y0-2]);
    poly(c, light, l, top, [-w*.4, y0-11], [-w*.37, y0-6], [-w*.67, y0-8]);
    poly(c, '#17373526', [w*.2,y0-11], [w*.57,y0-18], r, [w*.62,y0-8]);
  }
  c.restore();
}

function mountain(c: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  const rand = seeded(seed);
  const pale = ['#93b5b3', '#81a8ad', '#8cb0b6'][seed%3];
  const dark = ['#77a0a3', '#6a929e', '#7699a3'][seed%3];
  const base = y+h;
  const peak: Pt = [x,y];
  const shoulder: Pt = [x-w*.35, y+h*.34];
  poly(c, pale, [x-w,base],shoulder, [x-w*.25,y+h*.28],peak,[x+w,base]);
  poly(c, dark, peak, [x+w*.18,y+h*.19], [x+w*.29,y+h*.21],[x+w,base],[x+w*.36,base]);
  poly(c,'#f5ebcc41',shoulder,peak,[x-w*.11,y+h*.35],[x-w*.7,base]);
  poly(c, '#f3f3dd', [x-w*.32, y+h*.33], [x-w*.25, y+h*.28], peak,
    [x+w*.20,y+h*.21], [x+w*.23,y+h*.29], [x+w*.06,y+h*.17],
    [x+w*.06,y+h*.24],[x-w*.03,y+h*.17],[x-w*.16,y+h*.31],[x-w*.14,y+h*.23]);
  for (let i=0;i<5;i++) {
    const f=rand()*.48;
    poly(c, '#476f8725', [x-w*f, y+h*(f+.25)], [x-w*(f+.2),base],[x-w*(f+.4),base]);
  }
}

export function paintSky(c: Ctx, width: number, height: number) {
  const rand = seeded(126);
  c.fillStyle = gradient(c,[0,0],[0,height*.63],'#9ed3d5','#f9e7bb','#d5cf8d');
  c.fillRect(0,0,width,height);
  const s = Math.max(height/930, width/2000);
  c.save();
  c.scale(s,s);
  const w = width/s, h = height/s;
  const sun: Pt = [w*.78,h*.163];
  for (let i=5;i>=1;i--) oval(c,i===1?'#fff8cb':'#fff2b629',sun,49*i,49*i);
  for (let i=0;i<17;i++) {
    const x = rand()*w,y=(.06+rand()*.2)*h;
    poly(c, '#fff6dd82', [x-130,y],[x-110,y-4],[x-38,y-6],[x-18,y-18],[x+19,y-19],
      [x+36,y-10],[x+59,y-10],[x+64,y-4],[x+94,y],[x+2,y+2]);
  }
  for (let i=-1;i<w/225+1;i++)
    mountain(c, i*225+rand()*75, h*(.105+rand()*.18), 220+rand()*200,h*.54,i+4);
  for(let band=0;band<4;band++) {
    const color=['#87a998','#639787','#4b8275','#427665'][band];
    const ridge: Pt[] = [];
    for(let i=-2;i<w/18+3;i++) {
      const x=i*18;
      const y=h*(.32+band*.075+.044*Math.sin(x*.008+band*4)+.07*Math.sin(x*.0024+band))+rand()*9;
      ridge.push([x,y]);
      const ht=rand()*(18+band*16)+12;
      poly(c,color,[x-14,y+16],[x-3,y-ht],[x+14,y+18]);
    }
    poly(c,color, ...ridge,[w+70,h],[-80,h]);
  }
  c.fillStyle=gradient(c,[0,h*.28],[0,h*.63],'#fcf0cd44','#c4d8a000');
  c.fillRect(0,0,w,h);
  const ground = gradient(c,[0,h*.58],[0,h],'#9fbb79','#ccd08a','#a4bd74');
  poly(c,ground,[-1,h*.53],[w*.2,h*.6],[w*.5,h*.47],[w*.86,h*.57],[w+1,h*.49],[w+1,h],[-1,h]);
  for (let i=0;i<180;i++) {
    const x=rand()*w,y=h*(.6+rand()*.4),b=18+rand()*165;
    poly(c,i%3===0?'#fff59c30':'#426b5022',[x-b,y],[x-b*.35,y-12],[x+b,y-4],[x+b*.45,y+6]);
  }
  for (let side=0;side<2;side++) {
    for (let i=0;i<13;i++) {
      const x=side?w-rand()*w*.29:rand()*w*.29;
      pine(c,x,h*(.55+rand()*.12),110+rand()*190, i+side*831);
    }
    for (let i=0;i<8;i++) {
      const x=side?w-rand()*w*.175:rand()*w*.175;
      pine(c,x,h*(.78+rand()*.34),110+rand()*275,i+489+side*200);
    }
  }
  c.restore();
}

function rock(c: Ctx, x: number, y: number, size: number) {
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  poly(c,'#506a603f',[-29,1],[5,6],[41,-6],[0,-11]);
  poly(c,'#74817a',[-23,0],[-18,-16],[7,-25],[24,-9],[19,1],[2,5]);
  poly(c,'#a7ac92',[-23,0],[-18,-16],[2,-13],[5,-3],[2,5]);
  poly(c,'#d5d2af',[-18,-16],[-6,-25],[7,-25],[14,-19],[2,-13]);
  c.restore();
}

// Granite outcrop, winding trail and grasses under the open cutaway.
export function foundation(c: Ctx) {
  const rand = seeded(981);
  const corners = [iso(-.7,-.7),iso(24.8,-.8),iso(24.8,18.8),iso(-.8,18.8)];
  poly(c,'#26473c40',...corners.map(p => add(p,45,95)));
  const rim: Pt[]=[];
  for (let j=0;j<4;j++) {
    const a = corners[j],b=corners[(j+1)%4];
    for(let i=0;i<13;i++) {
      rim.push([(a[0]*(13-i)+b[0]*i)/13 + rand()*18-9,(a[1]*(13-i)+b[1]*i)/13+rand()*16+21]);
    }
  }
  for(let i=13;i<39;i++) {
    const a=rim[i], b=rim[i+1];
    const h1=40+rand()*25;
    poly(c,i<26?'#616e60':'#868671',a,b,add(b,4,65),add(a,-4,65));
    poly(c,i<26?'#707c68':'#a59c79',a,add(b,-4,8),add(a,9,h1));
    poly(c,'#515b483f',add(a,3,18),add(b,-5,30),add(a,12,57));
    line(c,'#758943',13,a,b);
  }
  poly(c,'#a2b55c',...rim);
  poly(c,'#daca95',iso(18.9,17.9,-.6),iso(21.9,17.9,-.6),iso(22.5,21.6,-1.8),
    iso(19,25,-2.6),iso(25,32,-2.6),iso(22,34,-2.6),iso(15,25,-2.6),iso(19.3,21.6,-1.8));
  for (let side=0;side<2;side++) {
    for(let i=0;i<68;i++) {
      const a=rand()*(side?18:24);
      if(!side && a>18 && a<23) continue;
      const [x,y]=side?iso(24+rand()*.8,a,-.5):iso(a,18+rand(),-.5);
      if(i%7===0) rock(c,x,y,.3+rand()*.9);
      else {
        for (let b=0;b<4;b++) poly(c,['#56874d','#809e43','#e7d95d','#658f44'][b],
          [x-6,y],[x-15+rand()*31,y-6-rand()*17],[x+5,y+1]);
        if (i%3===0) oval(c,'#fff3c1',[x,y-12],3,3);
      }
    }
  }
  pine(c, ...iso(-.2,18.5,-.6),202,38);
  pine(c, ...iso(24.8,.5,-.6),253,53);
  pine(c, ...iso(25,2.7,-.6),145,834);
  for(let i=6;i>=0;i--) {
    const p = iso(20.5,18+i*.37,-i*.21);
    const a=add(p,-58,-24.7), b=add(p,58,24.7);
    poly(c,'#946a43',a,b,add(b,0,13),add(a,0,13));
    poly(c,'#dbb373',a,b,add(b,-15,6.3),add(a,-15,6.3));
    line(c,'#fff1bc',1.6,add(a,-15,6.3),add(b,-15,6.3));
  }
}
