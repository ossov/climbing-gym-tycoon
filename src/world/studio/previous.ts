import { Group } from 'three';
import type {Customer} from '../../shared/contract';
import { makeLook } from '../characters/style';
import { Actors } from '../orbit/actors';
import { poseFor } from '../orbit/pose';
import type { Bank } from '../orbit/wall';
import type { Design } from '../characters/cast';
import { v } from '../characters/form';
import { holds, onWall, type Clip } from '../characters/motion';

// Render the existing gym rig directly, without starting a game or writing a save.
export function previous(d:Design){
  const actor=new Actors(1);
  const look=makeLook(d.role,d.seed);
  const wall=new Group();
  wall.rotation.y=Math.PI;
  const lane={holds:holds.map(p=>p.clone().multiplyScalar(d.height))};
  const bank={mesh:wall,zone:{discipline:'boulder',angle:'vertical'},slope:0,normal:v(0,0,-1),
    lanes:new Map([['study',lane]])} as unknown as Bank;
  const guest:Customer={
    id:2,name:d.name,position:{x:0,z:0},destination:{x:0,z:0},direction:{x:0,z:1},
    zoneId:null,activity:'resting',ticksLeft:0,duration:100,routeId:'study',
    climbsLeft:1,paidPrice:0,completes:true,speech:'',speechUntil:0
  };
  function pose(clip:Clip,u:number){
    guest.completes=clip!=='Fall';
    guest.zoneId=clip==='Rest'?'gallery':clip==='Chalk up'?'chalk':null;
    const rising=clip==='Climb'?.76:clip==='Fall'?.62:0;
    guest.activity=clip==='Walk'?'walking':clip==='Send'?'celebrating':
      !onWall(clip)?'resting':u<rising?'climbing':'landing';
    const progress=rising?(u<rising?u/rising:(u-rising)/(1-rising)):u;
    guest.ticksLeft=(1-progress)*100;
    const t=clip==='Walk'?u*8*Math.PI/(look.cadence*.59):u*60;
    const p=poseFor(guest,look,t,v(0,0,clip==='Rest'?.69:0),onWall(clip)||clip==='Send'?bank:undefined);
    if(clip==='Idle'||clip==='Chalk up')p.yaw-=Math.PI;
    if(clip==='Send'){
      // Preview only the floor reaction, without the preceding descent.
      guest.ticksLeft=(1-(.82+u*.18))*100;
      Object.assign(p,poseFor(guest,look,t,v(),bank));
    }
    actor.begin();actor.draw(look,p,t);actor.finish();
    return p;
  }
  return {root:actor.mesh,pose};
}
