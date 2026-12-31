import { seeded } from '../art';

const icons:Record<string,string>={
  Single:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a7 5 0 0 1 7-5h2a7 5 0 0 1 7 5v2Z',
  Lineup:'M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 20v-2a6 4 0 0 1 12 0v2ZM5 5q-5 3 0 6m14-6q5 3 0 6M2 19v-2q0-2 2-3m18 5v-2q0-2-2-3',
  Compare:'M12 2v20M8 5H3v14h5m8-14h5v14h-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3l-1 1v1m0 3v.1',
  left:'M14.5 6 8.5 12l6 6',right:'M9.5 6l6 6-6 6',shuffle:'M3 6h2C11 6 12 18 18 18h3m-3-3 3 3-3 3M3 18h2q2 0 4-3m6-7q1-2 4-2h2l-3-3m3 3-3 3',
  spin:'M14 7c5 .5 8 2 8 5s-4 5-10 5S2 15 2 12s3-4 7-5L6 4m3 3-3 3m6 4v-4',
  reset:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  drag:'M12 3v18m-9-9h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'m6 6 12 12m-12 0L18 6',
  Pause:'M7 5h3v14H7Zm7 0h3v14h-3Z',Play:'M7 4v16l12-8Z',
  Idle:'M14 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM7 14l2-5h6l2 5m-5-5v6m-3 6 3-6 3 6',
  Walk:'M16 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM5 12l3-3 5-1-2 6-4 7m6-13 3 4h3m-8 2 5 3v4',
  'Chalk up':'M4 21v-7l3-4 2 2-2 3 4 3m9 3v-7l-3-4-2 2 2 3-4 3M12 3v3M5 5l2 2m12-2-2 2',
  Climb:'M12 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM4 8l1 4 6-2 5-3 1-5m-6 8 2 5-5 2-2 5m7-7 4-3 3 3',
  Fall:'M8 11a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM8 5l3 8 4 2 6-4M5 16l6-3m4 2 2 6m-3-18v3m4-2v3',
  Rest:'M11 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM9 9l-1 6h7l2 6m-8-12 4 3h4M4 10v8h7m-5 0v3',
  Send:'M14 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM3 3l4 7h10l4-7m-9 7v5l-4 6m4-6 4 6'
};
export function icon(name:string,size=19){
  const solid=name==='Pause'||name==='Play';
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
}

// A quiet alpine backdrop keeps the small silhouettes legible without
// making the studio dependent on the gym scenery or an external asset.
export function alpine(svg:Element){
  const rand=seeded(801);
  let out='<circle cx="1040" cy="209" r="138" fill="#fff2ce" opacity=".4"/><circle cx="1040" cy="209" r="103" fill="#fff6d9" opacity=".8"/>';
  const shape=(path:string,color:string)=>out+='<path d="'+path+'" fill="'+color+'"/>';
  for(let n=0;n<21;n++){
    const x=rand()*1600,y=40+rand()*290,w=rand()*177+40;
    shape('M'+x+' '+y+'l'+w*.3+' -6 32 2 37 -11 45 11 27 4z','#fff8e64d');
  }
  for(let j=0;j<2;j++){
    for(let x=-180;x<1790;x+=171+rand()*153){
      const y=124+j*112+rand()*143+Math.max(0,265-Math.abs(x-800)*.54);
      const start='M'+x+' '+y;
      shape(start+'l-368 410h748z',j?'#9eb4aa66':'#b9c9bf85');
      shape(start+'l380 410h-336l54-99-83-134 24-3z',j?'#7193894d':'#91aba544');
      if(!j)shape(start+'l-104 116 74-43 13 24 20-41 43 49-3-34 46 24z','#faf1dc93');
    }
  }
  for(let j=0;j<3;j++){
    const ground=601+43*j;
    const color=['#91a89e','#79978d','#688576'][j];
    out+='<g opacity="'+(.36-j*.04)+'">';
    for(let x=-31;x<1660;x+=8+4*j+rand()*9){
      const y=ground-151*Math.pow(Math.abs(x-780)/805,1.54)+23*Math.sin(x*.011+j)-rand()*20;
      const h=35+j*9+rand()*(65+j*18);
      shape('M'+x+' '+(y-h)+'l'+(-h*.26)+' '+(h*1.3)+'h'+(h*.52)+'z',color);
      shape('M'+(x-38)+' '+(y-3)+'h74V800h-74z',color);
    }
    out+='</g>';
  }
  out+='<defs><linearGradient id="mist" x2="0" y2="1"><stop offset="0" stop-color="#fff4df" stop-opacity="0"/><stop offset=".78" stop-color="#f6edd8" stop-opacity=".82"/><stop offset="1" stop-color="#dfd5bb"/></linearGradient></defs><path d="M0 278h1600v525H0Z" fill="url(#mist)"/>';
  svg.innerHTML=out;
}
