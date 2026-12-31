import { tint } from '../art';
import { type Design } from './cast';
import { Form, v } from './form';
import { leadBelt } from './leadKit';

const ink='#1b2029', cream='#ffedcf';

function peaks(part:Form,colour:string,scale:number,x:number,y:number,z:number){
  const xy=(a:number,b:number)=>v(x+a*scale,y+b*scale,z);
  for(const s of [-1,1]){
    part.bar(colour,xy(.55*s,.29),xy(.55*s-.65,-.53),scale*.23,.004);
    part.bar(colour,xy(.55*s,.29),xy(.55*s+.65,-.53),scale*.23,.004);
  }
  part.ball('#ffba52',x,y+.56*scale,z,.26*scale,.26*scale,.003);
}
export function dress(d:Design){
  const {shirt,pants,accent,skin,index:i}=d;
  const tank=i===2||d.lead==='blue',hood=i===1,kid=i===3;
  const neck=tint(skin,-16),rib=tint(shirt,-19);
  const trunk=new Form(),belt=new Form();
  trunk.scale.x=d.build;
  trunk.rings(neck,[[.442,.082,.075],[.549,.064,.065],[.64,.065,.063,.013]]);
  const square=d.lead==='blue';
  if(square){
    trunk.rings(skin,[[.331,.176,.118],[.405,.19,.123],[.474,.207,.101,-.012],
      [.498,.178,.09,-.009],[.531,.071,.069]],14);
    trunk.rings(shirt,[[.009,.174,.132],[.088,.173,.128],[.186,.157,.115],[.268,.164,.114],
      [.349,.194,.133],[.405,.201,.133]],14);
    trunk.rings(rib,[[.397,.202,.134],[.407,.202,.134]],14);
    for(const s of [-1,1]){
      trunk.bar(shirt,v(.135*s,.394,.099),v(.135*s,.504,.052),.071,.038);
      trunk.bar(shirt,v(.135*s,.504,.055),v(.135*s,.511,-.055),.071,.031);
      trunk.bar(shirt,v(.135*s,.507,-.057),v(.135*s,.39,-.097),.071,.046);
    }
  }else trunk.rings(shirt,[[.012,.175,.127],[.056,.184,.132,.005],[.121,.165,.113,.003],
    [.223,.157,.102],[.338,.192,.124],[.411,.203,.131],[.486,.217,.102,-.008],
    [.507,.177,.094,-.007],[.526,.069,.068]],14);
  trunk.rings(rib,[[.018,.178,.13],[.048,.185,.134,.005]]);
  if(!square)trunk.rings(tank&&!d.lead?cream:rib,[[.512,.107,.086],[.53,.089,.078],[.539,.078,.074]]);
  if(!tank&&!kid){
    trunk.rings(shirt,[[.028,.176,.13],[.093,.186,.129,-.002],[.143,.171,.122,.004],
      [.185,.18,.117],[.286,.184,.123],[.413,.205,.133]]);
  }
  if(d.lead){
    peaks(trunk,'#9b9fa8',.024,-.084,.367,.123);
    belt.scale.x=.915;
  }else if(hood){
    trunk.ball(rib,0,.462,-.108,.192,.124,.115,.5);
    trunk.ball(shirt,0,.399,-.118,.176,.169,.103,-.19);
    trunk.box(rib,0,.139,.122,.244,.094,.022,-.04);
    for(const s of [-1,1]){
      trunk.bar(cream,v(s*.059,.514,.08),v(s*.069,.437,.139),.009);
      trunk.bar(cream,v(s*.069,.437,.139),v(s*.078,.32+s*.013,.13),.009);
      trunk.bar(shirt,v(s*.087,.189,.138),v(s*.128,.1,.13),.013);
    }
  }else if(i===4){
    trunk.box(rib,.1,.352,.117,.092,.094,.012,.11,.3);
    trunk.box(cream,.14,.377,.116,.021,.016,.005,0,.3);
    trunk.bar('#f6ce84',v(-.081,.504,.078),v(0,.358,.14),.004);
    trunk.bar('#f6ce84',v(.081,.504,.078),v(0,.358,.14),.004);
    trunk.ball('#e8bc65',0,.35,.141,.015,.016,.006);
  }else{
    peaks(trunk,kid?accent:cream,tank?.062:.049,0,.384,.134);
    if(kid){
      for(const s of [-1,1]){
        trunk.bar(cream,v(.136*s,.488,.068),v(.172*s,.41,.081),.027);
        trunk.bar(accent,v(.05*s,.2,.111),v(.153*s,.299,.083),.029);
      }
      trunk.box(cream,0,.353,-.131,.185,.157,.012,-.087);
      trunk.box(ink,.046,.358,-.142,.017,.086,.005,-.087);
      trunk.box(ink,-.016,.395,-.147,.059,.015,.005,-.087);
      trunk.box(ink,-.017,.355,-.142,.016,.094,.006,-.087,0,.39);
    }else{
      peaks(trunk,cream,.084,0,.38,-.141);
      for(let k=0;k<3;k++)trunk.box(k===0?'#ffb547':cream,0,.308-k*.018,-.13+k*.003,.179-k*.022,.008,.006,-.15);
    }
  }
  belt.rings(pants,[[-.133,.131,.082],[-.089,.183,.108],[-.032,.19,.116],[.056,.174,.115]]);
  if(d.lead)leadBelt(belt,d);
  else if(i!==1&&!tank){
    const bag=i===0?d.shoe:i===3?'#ec5267':accent;
    belt.rings(ink,[[.002,.19,.143],[.035,.191,.143]]);
    belt.box('#b0a98a',0,.017,.14,.074,.035,.016);
    belt.rings(bag,[[-.161,.049,.046,-.174],[-.13,.082,.076,-.18],[-.046,.085,.08,-.174],[.011,.082,.076,-.172]]);
    belt.rings(ink,[[-.012,.091,.084,-.172],[.018,.091,.085,-.172]]);
    belt.rings(cream,[[.018,.078,.073,-.172],[.021,.078,.074,-.172]]);
    belt.box(ink,0,-.079,-.258,.072,.041,.008);
    peaks(belt,cream,.016,0,-.077,-.264);
    belt.bar('#d2a071',v(.068,-.13,-.235),v(.091,.087,-.225),.013);
    belt.box(cream,.091,.063,-.225,.027,.072,.023,0,0,-.1);
    belt.box(ink,.078,-.055,-.235,.041,.027,.019);
  }
  trunk.bake();belt.bake();
  return {trunk,belt};
}

function trainer(d:Design,side:number){
  const shoe=new Form(), x=.012*side,colour=d.shoe;
  const toe=d.index===1||d.index===2?.186:.17;
  // The origin is the ankle. Shape the heel, rubber rand, downturned toe and instep.
  shoe.ball(ink,x,-.055,.061,.064,.035,.139,.065);
  shoe.ball(colour,0,-.019,.028,.065,.064,.107,.19);
  shoe.ball(d.lead?ink:colour,x,-.028,.099,.066,.045,.089,.194);
  shoe.ball(ink,0,-.037,-.028,.065,.048,.055);
  shoe.ball(ink,x,-.046,toe-.022,.066,.04,.061,.18);
  shoe.ball(ink,0,-.066,.057,.063,.023,.141,.043);
  shoe.box('#31323a',0,.026,-.065,.026,.057,.013,-.31);
  shoe.box(colour,0,.05,-.075,.029,.015,.016,-.31);
  const style=d.lead?0:d.index===1||d.index===2?1:d.index===4?2:d.seed%4;
  if(style===0){
    shoe.box(colour,x*.5,.03,.065,.126,.02,.037,.38,side*.23);
    shoe.bar(colour,v(side*.062,-.002,-.018),v(side*.068,-.042,.085),.014);
  }else if(style===2){
    for(let j=0;j<4;j++)for(const s of [-1,1]){
      shoe.bar(cream,v(.037*s,.047-.009*j,.026+j*.022),v(-.037*s,.042-.009*j,.046+j*.022),.008);
    }
    shoe.box(d.accent,0,.052,-.068,.047,.024,.015,-.23);
  }else if(style===3){
    shoe.ball(ink,0,.012,.044,.068,.04,.076,.28);
    shoe.box(d.accent,x,.049,.029,.107,.015,.027,.23);
    shoe.bar(d.accent,v(side*.051,-.008,-.057),v(side*.068,-.038,.087),.019);
  }else for(const k of [0,1]){
    shoe.box('#282e39',x*.5,.033-k*.018,.058+k*.042,.12,.015,.032,.36,side*.16);
    shoe.box(cream,x*.5+side*.043,.04-k*.018,.05+k*.042,.021,.008,.027,.36,side*.16);
  }
  shoe.bake();return shoe;
}

export function limbs(d:Design,s:number){
  const {index:i,shirt,pants,skin}=d;
  const tank=i===2, kid=i===3,hood=i===1;
  const upper=new Form(),fore=new Form(),hand=new Form(),thigh=new Form(),calf=new Form();
  const bare=tank||d.lead==='blue';
  const w=d.lead?d.build:tank?1.34:i===0?.89:kid?.94:1;
  upper.scale.set(w,1,w);fore.scale.copy(upper.scale);
  upper.ball(bare?skin:shirt,0,-.029,0,bare?.071:.085,.083,.083);
  upper.rings(hood?shirt:skin,[[-.321,.046,.05],[-.25,.052,.053],[-.161,.064,.069,.007],[-.088,.065,.071],[-.021,.063,.063]]);
  if(!bare){
    const hem=kid?-.145:hood?-.306:-.202;
    upper.rings(shirt,[[hem,.084,.088],[hem+.034,.089,.091],[-.11,.087,.094],[0,.079,.082]]);
    upper.rings(kid?d.accent:tint(shirt,12),[[hem-.007,.088,.093],[hem+.021,.088,.091]]);
  }
  const sleeve=hood?shirt:skin;
  fore.ball(sleeve,0,0,0,hood?.081:.05,hood?.078:.054,hood?.085:.055);
  fore.rings(sleeve,[[-.272,.036,.034],[-.185,.042,.043],[-.083,.055,.055,.006],[-.019,.049,.053],[.009,.047,.047]]);
  if(hood){
    fore.rings(shirt,[[-.238,.056,.065],[-.216,.066,.068],[-.146,.064,.07],[0,.081,.085]]);
    fore.rings(tint(shirt,-16),[[-.27,.048,.047],[-.228,.053,.058]]);
  }
  if(!d.lead&&((i===0&&s===1)||i===4||kid&&s===-1)){
    const band=i===0?ink:i===4?cream:d.accent;
    fore.rings(band,[[-.25,.044,.044],[-.211,.046,.048]]);
    if(!i){
      fore.box(ink,s*.047,-.23,0,.021,.066,.057);
      fore.box('#608b88',s*.059,-.23,0,.005,.047,.04);
    }
  }
  hand.ball(skin,0,-.035,.004,.033,.064,.05);
  hand.ball(skin,0,-.086,.004,.028,.045,.046,-.17,0,-s*.3);
  hand.ball(skin,-s*.008,-.044,.048,.023,.042,.021,-.47);
  if(i===4||i===0&&!d.lead&&s===-1)hand.box(cream,0,-.088,.027,.056,.015,.019);
  const fabric=tank?tint(skin,-4):pants;
  const baggy=(i===0&&!d.lead)||i===4, size=baggy?1.11:kid?.87:d.lead==='orange'?.89:d.lead?.94:1;
  thigh.scale.set(size,1,size);calf.scale.copy(thigh.scale);
  thigh.rings(pants,[[tank?-.296:-.448,.081,.085],[-.226,.094,.105],[-.121,.103,.121],[-.023,.099,.106],[.018,.079,.087]]);
  if(tank){
    thigh.rings(fabric,[[-.457,.069,.066],[-.351,.083,.088],[-.215,.096,.096]]);
    thigh.rings(pants,[[-.306,.107,.107],[-.067,.109,.116]]);
    thigh.rings(d.accent,[[-.302,.108,.108],[-.285,.108,.108]]);
  }
  if(baggy){
    thigh.box(tint(pants,-10),s*.085,-.255,0,.034,.15,.151,.1,0,s*.05);
    thigh.box(tint(pants,13),s*.1,-.202,.003,.024,.042,.154,.1);
    thigh.box('#db9f54',s*.113,-.201,.027,.006,.017,.041,.1);
    if(i===4&&s===1)thigh.box('#6a5748',0,-.386,.079,.111,.112,.017,0,0,-.08);
  }
  if(kid){
    thigh.bar(d.accent,v(s*.095,-.08,0),v(s*.087,-.376,.017),.014);
    if(d.variant)calf.rings(d.accent,[[-.363,.052,.053],[-.337,.053,.055]]);
  }
  calf.ball(fabric,0,0,0,.081,.089,.088);
  calf.rings(fabric,[[-.444,.043,.047],[-.348,.048,.048],[-.18,.068,.071,-.01],[-.104,.074,.078,-.009],[0,.067,.074]]);
  if(!kid&&!tank){
    const fold=tint(pants,21);
    calf.rings(pants,[[-.367,.061,.065],[-.323,.074,.072],[-.288,.066,.069],
      [-.133,.082,.085,-.008],[-.083,.075,.083],[0,.082,.083]]);
    calf.rings(fold,[[-.38,.069,.071],[-.333,.076,.079]]);
    if(baggy)calf.rings(skin,[[-.435,.047,.045],[-.377,.047,.048]]);
  }
  if(tank){
    calf.rings('#fff7de',[[-.439,.056,.051],[-.27,.057,.062],[-.165,.072,.073,-.01]]);
    for(const j of [0,1])calf.rings(j?d.accent:shirt,[[-.199-.021*j,.072,.074,-.009],[-.185-.021*j,.074,.075,-.01]]);
  }
  if(d.lead){
    thigh.rings(ink,[[-.182,.109,.132],[-.108,.113,.134]]);
    thigh.rings(d.accent,[[-.174,.111,.135],[-.119,.115,.137]]);
    thigh.box(ink,s*.078,-.145,.094,.037,.042,.025,0,s*.78);
  }
  for(const part of [upper,fore,hand,thigh,calf])part.bake();
  return {upper,fore,hand,thigh,calf,shoe:trainer(d,s)};
}
