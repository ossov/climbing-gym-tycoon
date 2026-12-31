import { add, line, oval, poly, type Ctx, type Pt } from '../art';
import type { Look } from './style';

export type Expression = 'neutral' | 'focus' | 'happy' | 'effort' | 'chat';

// The head is shared by the isometric figures and the profile portraits.
// Its origin is at the ear. The nose points right in the local coordinate system.
export function drawHead(c:Ctx, at:Pt, look:Look, back:boolean, tilt:number, expression:Expression,
  bounce:number, detail:boolean, blink=false) {
  const {skin:s,hair:h,hatColour:cap,hairStyle:style,hat}=look;
  const band=hat==='band';
  c.save();
  c.translate(...at);
  c.rotate(tilt);
  c.scale(look.face,1);

  if (style==='tail'||style==='bun') {
    const bandY=style==='bun'?-5.7:-3;
    if(style==='bun' && hat!=='beanie'){
      poly(c,h.dark,[-7,-7],[-8.4,-10],[-6.2,-12.1],[-3,-12.4],[-.9,-11.1],[.3,-8.6],[-2.3,-6]);
      poly(c,h.base,[-8.4,-10],[-6,-12.1],[-2.8,-12.4],[-1,-10.2],[-3.7,-8.4],[-7,-8]);
      poly(c,h.light,[-6.4,-11.7],[-2.8,-12.4],[-4.8,-11],[-7.6,-10.7]);
      poly(c,h.base,[-6.18,-8.21],[-2.28,-9.3],[-.82,-5.63],[-5.6,-4]);
      line(c,look.accent,1.85,[-6.4,-7.1],[-2.1,-8.7]);
    } else if(style==='tail') {
      const x=-9-bounce*2.6;
      poly(c,h.dark,[-4.8,-5],[-8.2,-3],[x-1,2.5],[x-1,6.5],[x+1.9,9.3],[x+2.8,2.6],[-5,-1]);
      poly(c,h.base,[-6.5,-3.6],[x-.8,2],[x-.1,5.4],[x+1.5,1.4]);
      line(c,look.accent,1.74,[-7.5,bandY-1],[-5.6,bandY+.8]);
    }
  }
  if(style==='bob') {
    poly(c,h.dark,[-5,-4],[-7.1,-.5],[-7.65,4.84],[-4.8,6.2],[.34,5],[3,2.4],[5,4.3],[5.6,-2]);
  }

  if(!back){
    // Large, clean cheek and jaw planes survive the reduction to game scale.
    poly(c,s.dark,[-5.3,-4],[4.9,-4],[5.5,.35],[5.15,3.1],[3.53,5.76],[.56,6.17],[-3.8,3],[-5.6,.6]);
    poly(c,s.base,[-1.9,-4.6],[4.76,-4.2],[5.46,-.55],[6.29,1.29],[5.18,1.8],[4.75,4.3],[2.77,5.13],[-.24,3.42],[-1.56,.3]);
    poly(c,s.light,[-.8,-3.65],[4.56,-4.1],[5.19,-.89],[2.96,.81],[.31,.57]);
    if(look.beard) {
      poly(c,h.base,[-2.8,-.1],[-1.52,1],[.59,2.67],[2.72,2.11],[4.88,2.2],[5,3.99],[3.71,6.4],[.96,6.69],[-2.59,4.46]);
      poly(c,h.dark,[-2.81,.84],[-1.67,3.33],[1.55,5.74],[3.65,6.32],[.51,6.79],[-2.92,4.15]);
    }
    if(detail) {
      const happy=expression==='happy', effort=expression==='effort', intent=expression==='focus';
      const eyes:Pt=[2.49,-.25];
      const brow=happy?-.55:intent?.42:look.brow;
      line(c,h.dark,.88,[.55,-1.86-brow],[2.41,-2.14],[3.64,-1.81+brow]);
      if(blink||effort)line(c,'#282222',.62,add(eyes,-.7,-.08),add(eyes,.8,.1));
      else {
        oval(c,'#fff1d5',eyes,1.08,.81,-.09);
        oval(c,'#241f1c',add(eyes,.48,-.03),.62,.8);
      }
      poly(c,s.dark,[4,.19],[5.87,1.38],[4.3,1.63]);
      if(happy || expression==='chat'){
        poly(c,'#592e2b',[1.5,2.61],[4.69,2.61],[4.13,3.75],[3.05,3.9]);
        line(c,'#fff9df',.62,[1.77,2.6],[3.14,2.94],[4.57,2.61]);
      }else if(effort){
        oval(c,'#65352a',[3.56,3.11],.78,.64);
      }else{
        line(c,look.beard?'#eeb48b':'#6c392b',.51,[1.97,intent?3.35:2.85],[3.07,3.31],[4.33,3.2]);
      }
    }
  } else {
    poly(c,s.dark,[-5,-3],[5,-3],[5.7,.7],[4.3,3.15],[1,5],[-3.82,3.58]);
  }

  const crop=style==='buzz';
  if(back){
    poly(c,h.dark,[-6.1,-2],[-4.9,-5.1],[.1,-7.6],[5.5,-4],[6.05,.39],[4.41,3.6],[1.12,4.63],[-3.8,3.68],[-6.04,.79]);
    poly(c,h.base,[-5.71,-3.7],[-2.6,-6.26],[2.95,-6.67],[5.46,-4.01],[4.35,-.64],[-.69,1.26],[-5.18,.36]);
    if(style==='bob')poly(c,h.base,[-5.7,-3.2],[5.9,-2],[6.84,4.45],[2.18,5.4],[-3.4,5.57],[-6.16,4.81]);
  } else {
    poly(c,h.dark,[-6,1.84],[-6.61,-3.16],[-4.19,-6.11],[.04,-7.61],[4.97,-5.36],[5.51,-3.3],[2.28,-3.99],[-.39,-3.4],[-.62,1.02],[-2.13,2.41],[-4.59,3.41]);
    poly(c,h.base,[-6.61,-3.16],[-4.19,-6.11],[.04,-7.61],[4.97,-5.36],[2.8,-4.71],[-1.2,-4.42],[-3.96,-1.96]);
    if(!crop&&style!=='bob')poly(c,h.base,[-4.9,-5],[-.54,-8],[5.61,-6.4],[4.88,-4.36],[1.2,-4.81],[-.6,-1.5]);
    if(style==='sweep')poly(c,h.base,[-5,-4.32],[.3,-8.7],[6,-8.5],[4.22,-5.1],[1.69,-4.11],[-2.3,-1.7]);
    if(style==='bob')poly(c,h.base,[-6.8,-1.12],[-4.37,-5.94],[1.1,-7.78],[3.7,-5.7],[-.67,-3.46],[-2.41,3.49],[-6.4,4.5]);
    oval(c,s.base,[-2.18,.68],1.48,1.82,-.24);
    if(detail)oval(c,s.dark,[-2.02,.84],.69,.98);
  }
  if(style==='curls'&&hat!=='cap'&&hat!=='beanie'){
    for(let i=0;i<look.curls;i++){
      const t=i/(look.curls-1),y=-4.89-Math.sin(t*Math.PI)*1.72;
      oval(c,h.base,[-4.65+9*t,y],2.65,2.58);
    }
  }
  if(!crop)poly(c,h.light,[-5.12,-5.62],[-1.31,-7.74],[1.88,-7.31],[-1.11,-6.42],[-3.54,-4.81]);
  if(band)line(c,look.accent,2.09,[-5.79,-2.52],[-1.41,-3.63],[4.91,-3.24]);
  if(hat==='cap'){
    // Backwards peak remains on the nape side in both three-quarter views.
    poly(c,cap.dark,[-6.04,-4],[-11.34,-2.16],[-11.85,-.9],[-5.55,-.91],[.28,-3.3]);
    poly(c,cap.base,[-7,-2.66],[-6.6,-6.31],[-4,-8.35],[.7,-9.08],[4.87,-7.49],[5.95,-3.91],[-.38,-4.45]);
    poly(c,cap.light,[-6.57,-6.31],[-3.73,-8.38],[.69,-9.09],[-1.11,-7.65],[-1.67,-4.06],[-6.96,-2.84]);
    if(!back){
      poly(c,h.dark,[.53,-4.25],[1.48,-6.38],[3.52,-6.47],[4.52,-4.04]);
      line(c,cap.light,1.1,[-.03,-4.18],[5.9,-3.58]);
    }else{
      poly(c,look.accent,[-4.63,-5.32],[-2.44,-7.05],[-.74,-5.77],[-2.69,-4.51]);
    }
  }else if(hat==='beanie'){
    poly(c,cap.base,[-6.6,-2.9],[-6.17,-7.24],[-3.89,-9.93],[1.69,-10.09],[5.12,-7.23],[6.22,-3.44]);
    poly(c,cap.light,[-5.57,-6.38],[-2.94,-9.77],[1.68,-10.01],[-.71,-8.19],[-1.31,-5]);
    line(c,cap.dark,3.27,[-5.86,-3.22],[-1.19,-4.22],[5.45,-3.74]);
    line(c,cap.base,1.67,[-5.86,-3.08],[-1.19,-4.03],[5.45,-3.56]);
    poly(c,'#ffdda3',[-2.56,-4.9],[-.54,-5.24],[-.41,-3.12],[-2.35,-2.94]);
  }
  c.restore();
}
