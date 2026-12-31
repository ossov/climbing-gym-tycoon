import { Group, Vector3 } from 'three';
import type { FloorZone } from '../../shared/contract';
import { Solids } from './solids';

// Training equipment, built around the spot where each visitor stands.
// Heights here must match the hands in pose.ts.
export const BAR_HEIGHT=2.42;
export const BOARD_HEIGHT=2.3;

const steel='#36444c',chrome='#c9d1d2',timber='#c98a52',rubber='#27323a';
const plates=['#e4573d','#3f78b8','#f0b840'];

/** A loaded barbell lying across x, centred on the origin. */
function barbell(){
  const b=new Solids();
  b.rod(chrome,new Vector3(-1,0,0),new Vector3(1,0,0),.05);
  for(const s of [-1,1])for(let i=0;i<2;i++){
    const x=s*(.74+i*.1);
    b.rod(i?plates[1]:plates[0],new Vector3(x-.04,0,0),new Vector3(x+.04,0,0),i?.36:.46);
  }
  return b.build();
}

export interface Load { x:number; z:number; mesh:Group }

/** Adds one station's equipment. Returns barbells to hide while someone is lifting them. */
export function equip(b:Solids,zone:FloorZone):Load[]{
  const turn=zone.turn??0,loads:Load[]=[];
  b.name=zone.name;
  zone.spots.forEach((spot,n)=>{
    // Across is to the side of the person, ahead is in front of them.
    const at=(across:number,y:number,ahead:number)=>new Vector3(
      spot.x+across*Math.cos(turn)+ahead*Math.sin(turn),y,spot.z-across*Math.sin(turn)+ahead*Math.cos(turn));
    const box=(colour:string,across:number,y:number,ahead:number,w:number,h:number,d:number,tilt=0)=>{
      const p=at(across,y,ahead);
      b.piece('box',colour,p.x,p.y,p.z,w,h,d,tilt,turn);
    };
    const rod=(colour:string,a:[number,number,number],c:[number,number,number],width:number)=>b.rod(colour,at(...a),at(...c),width);
    switch(zone.equipment){
      case 'pullUpBar':
        for(const s of [-.7,.7]){
          rod(steel,[s,0,.02],[s,BAR_HEIGHT+.12,.02],.11);
          box(steel,s,.04,0,.12,.08,.9);
        }
        rod(chrome,[-.72,BAR_HEIGHT,.02],[.72,BAR_HEIGHT,.02],.055);
        for(const s of [-.27,.27])rod(rubber,[s-.1,BAR_HEIGHT,.02],[s+.1,BAR_HEIGHT,.02],.07);
        box(rubber,0,.015,0,1.3,.03,1.2);
        break;
      case 'hangboard':
        for(const s of [-.75,.75])rod('#80503c',[s,0,.36],[s,2.75,.36],.13);
        box('#80503c',0,2.72,.36,1.62,.15,.16);
        box('#a5673f',0,BOARD_HEIGHT+.04,.33,1.5,.62,.07);
        // The board: a sloper on top, then jugs outside and edges inside.
        box('#ecc489',0,BOARD_HEIGHT+.02,.25,.86,.3,.1);
        box('#f7dcae',0,BOARD_HEIGHT+.17,.23,.86,.07,.14,.3);
        for(const s of [-1,1]){
          box('#5e3b28',s*.27,BOARD_HEIGHT-.01,.195,.2,.07,.02);
          box('#5e3b28',s*.09,BOARD_HEIGHT-.01,.195,.1,.05,.02);
          box('#5e3b28',s*.2,BOARD_HEIGHT-.1,.195,.24,.035,.02);
        }
        box(rubber,0,.015,0,1.3,.03,1.1);
        break;
      case 'squatRack': {
        for(const s of [-.6,.6]){
          rod(steel,[s,0,.5],[s,2.15,.5],.1);
          box(steel,s,.05,.25,.11,.1,1.15);
          box('#e4573d',s,1.36,.42,.09,.08,.18);
        }
        rod(steel,[-.6,2.12,.5],[.6,2.12,.5],.09);
        box(timber,0,.02,-.1,1.7,.04,1.3);
        const mesh=barbell(),p=at(0,1.44,.38);
        mesh.position.copy(p);
        mesh.rotation.y=turn;
        loads.push({x:spot.x,z:spot.z,mesh});
        break;
      }
      case 'dumbbells':
        for(let shelf=0;shelf<2;shelf++){
          const y=.42+shelf*.42,ahead=1.02+shelf*.14;
          box(steel,0,y,ahead,1.5,.06,.34);
          for(let i=0;i<4;i++){
            const across=-.54+i*.36,size=.15+((i+n*2)%4)*.02;
            rod(chrome,[across,y+.13,ahead-.12],[across,y+.13,ahead+.12],.045);
            for(const s of [-1,1])rod(plates[(shelf+n)%3],[across,y+.13,ahead+s*.09],[across,y+.13,ahead+s*.17],size);
          }
        }
        for(const s of [-.72,.72])box(steel,s,.45,1.12,.07,.9,.4);
        box(rubber,0,.015,0,1.4,.03,1.2);
        break;
      case 'bench':
        box('#d2543c',0,.46,-.78,.44,.12,.95);
        box('#d2543c',0,.88,-1.24,.44,.8,.11,-.16);
        for(const ahead of [-.42,-1.16])box(steel,0,.2,ahead,.4,.4,.08);
        box(steel,0,.05,-.8,.12,.08,.95);
        break;
    }
  });
  b.name='';
  return loads;
}
