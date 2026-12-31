// Simulation ticks are authoritative. Retain the unspent fraction of each
// frame across tick boundaries, including pause/resume and speed changes.
export function motionClock(){
  let time=-1;
  return (tick:number,speed:number,dt:number)=>{
    if(time<0||time>=tick+1||tick-time>2)time=tick;
    else time=Math.max(tick,Math.min(tick+.999999,time+Math.min(.25,dt)*10*speed));
    return time;
  };
}
