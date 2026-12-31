import { tint } from '../art';
import type { Design } from './cast';
import { Form, tau, v } from './form';

export function sculptHead(d:Design){
  const {hair,skin,index:i,variant}=d;
  const head=new Form(),eyes=head.joint(0,.002,0), plume=head.joint(0,.102,-.105);
  const light=tint(hair,15),dark=tint(hair,-18),inner=tint(skin,-22);
  const {style,beard,glasses}=d;
  const tied=style==='bun'||style==='puffs'||style==='braid';
  head.scale.x=d.face;
  const ink='#261b24', brow=i===4?'#685146':tint(hair,-24);
  head.rings(skin,[[-.141,.047,.058,.043],[-.127,.075,.081,.025],[-.093,.098,.101,.01],
    [-.034,.116,.117,.003],[.026,.116,.115],[.092,.109,.104,-.009],[.133,.079,.077,-.015],[.145,.04,.04]],14);
  head.rings(tint(skin,7),[[-.041,.021,.016,.118],[-.031,.019,.021,.122],[.024,.01,.01,.108]],6);
  for(const s of [-1,1]){
    head.ball(skin,.115*s,-.024,-.002,.023,.036,.024,.16,0,s*-.12);
    head.ball(inner,.124*s,-.021,.013,.012,.022,.012);
    if((i===0&&!d.lead)||i===2)head.ball('#ffd580',.122*s,-.054,.016,.009,.01,.008);
    const x=.049*s;
    eyes.ball('#fff3df',x,.001,.1055,.022,.013,.006,0,.4*s,s*.04);
    eyes.ball(ink,x,.001,.11,.0128,.015,.006,0,.4*s);
    eyes.ball('#ffffff',x-.003,.006,.116,.0033,.0034,.0027);
    eyes.bar(ink,v(.029*s,.011,.115),v(.072*s,.012,.095),.0045);
    if(tied)eyes.bar(ink,v(.064*s,.01,.101),v(.075*s,.015,.093),.0045);
    head.bar(brow,v(.024*s,.035,.115),v(.061*s,.042,.104),i===2?.014:.01);
    head.bar(brow,v(.061*s,.042,.104),v(.077*s,.034,.091),.008);
    if((i===0&&!d.lead)||i===1)for(let j=0;j<3;j++)
      head.ball(tint(skin,-37),s*(.058+j*.009),-.025-(j%2)*.006,.105-j*.006,.0026,.0024,.0026);
    if(glasses){
      const r=.035,X=.05*s;
      for(let j=0;j<10;j++){
        const pt=(k:number)=>v(X+r*Math.sin(tau*k/10),.001+.032*Math.cos(tau*k/10),.133-s*.008*Math.sin(tau*k/10));
        head.bar('#312932',pt(j),pt(j+1),.0055);
      }
      head.bar(ink,v(.083*s,.011,.125),v(.124*s,.004,0),.005);
      head.box(ink,0,.006,.14,.036,.005,.005);
    }
    if(beard){
      head.ball(dark,s*.074,-.085,.059,.036,.069,.042,0,s*.12,s*-.45);
      head.ball(hair,s*.046,-.115,.089,.053,.047,.043);
      head.ball(light,s*.029,-.06,.123,.042,.017,.015,0,s*.3,-s*.32);
    }
  }
  if(beard)head.ball(hair,0,-.138,.079,.076,i===4?.057:.035,.06);
  const z=beard?.131:.113;
  const smile=head.joint(0,-.077,z);
  smile.bar('#713532',v(-.03,.005,-.004),v(0),.006);
  smile.bar('#713532',v(0),v(.029,.008,-.004),.006);
  // Strong profiles from all angles, with a separate joint for the soft hair.
  head.ball(dark,0,.03,-.053,.127,.139,.117);
  if(style==='ridge')head.ball(hair,0,.089,-.014,.13,.076,.13);
  else head.ball(hair,0,.102,-.014,style==='fringe'?.128:.138,.082,.137);
  if(style==='fringe'){
    // Fine overlapping bangs and two temple locks, with the length on
    // a separate joint so the ends can follow a head turn.
    for(let j=-4;j<=4;j++){
      const x=j*.024;
      head.ball(j===-3?light:hair,x,.088-.006*Math.abs(j),.109-x*x*4,
        .024,.056+(j%2)*.004,.028,-.33,.05*j,.06*j);
    }
    for(const s of [-1,1]){
      head.ball(hair,s*.111,-.013,.038,.014,.139,.028,-.15,0,-.09*s);
      head.ball(dark,s*.099,-.042,-.059,.026,.155,.064,-.27,0,.073*s);
    }
    for(let j=-3;j<=3;j++){
      const x=j*.029, length=.31-.017*Math.abs(j);
      plume.ball(j%3?hair:dark,x,-.232,-.062,.032,length,.045,.21,0,-.029*j);
      plume.ball(j===2?light:hair,x+.005,-.409,-.097,.02,length*.55,.023,.046,0,-.127);
    }
  }else if(style==='ridge'){
    head.rings(dark,[[.008,.116,.095,-.031],[.077,.126,.123,-.014],[.129,.109,.111,-.015]]);
    for(const s of [-1,1]){
      // Offset the part and sweep the bangs out towards the temples.
      head.ball(hair,.055*s-.012,.116,.037,.084,.066,.105,.23,.22*s,-.27*s);
      head.ball(dark,.109*s,.057,.025,.034,.078,.083,.09,.25*s,-.13*s);
      for(let j=0;j<3;j++){
        head.ball(j===1?light:hair,s*(.051+j*.015)-.01,.104+j*.009,.09-j*.012,
          .028,.072,.035,-.34,s*.18,s*.95);
        head.ball(j===1?light:hair,s*(.067+j*.019)-.01,.061+j*.009,.111-j*.02,
          .014,.041,.014,-.14,.19*s,.67*s);
      }
      head.ball(hair,s*.023-.007,.078,.126,.008,s===1?.054:.044,.012,-.24,0,-.37*s);
      // Low-set prism glasses with open sightlines above the prisms.
      head.bar(ink,v(s*.127,-.003,-.032),v(s*.091,-.019,.132),.004);
      head.box(ink,s*.055,-.026,.141,.07,.029,.025,0,s*.093);
      head.box('#7f9ca7',s*.055,-.026,.155,.065,.024,.009,-.28,s*.093);
      head.box('#c3f7f4',s*.055,-.02,.161,.055,.003,.002,-.28,s*.093);
      head.bar('#ff8739',v(s*.088,-.014,.132),v(s*.09,-.036,.151),.004);
    }
    head.box(ink,0,-.019,.14,.045,.005,.006);
  }else if(style==='swept'){
    for(let j=0;j<5;j++){
      head.ball(j===1?light:hair,j*.043-.088,.129-.012*j,.065,.044,.081,.084,-.6,.1,-.8);
    }
  }else if(style==='crop'){
    head.rings(tint(hair,-12),[[.061,.133,.127,-.012],[.109,.143,.137,-.012],[.148,.116,.113,-.012],[.163,.074,.069]],12);
  }else if(tied){
    for(const s of [-1,1]){
      head.ball(hair,.102*s,.061,.009,.032,.089,.104,-.4,s*.21,s*.25);
      head.ball(light,.061*s,.099,.082,.078,.039,.061,-.27,s*.35,s*-.33);
      head.ball(hair,.105*s,.015,.048,.013,.064,.021,-.46,s*.31,s*.12);
    }
    if(style==='braid'){
      head.rings(d.accent,[[.053,.134,.14,-.006],[.086,.136,.138,-.006]]);
      head.box('#faf2df',0,.07,.133,.028,.018,.005);
      plume.ball(d.accent,0,.027,-.038,.059,.056,.049);
      plume.ball(hair,0,-.032,-.1,.073,.131,.073,.4);
      plume.ball(light,.008,-.168,-.124,.052,.111,.047,-.12,.15,.11);
      plume.ball(dark,.022,-.263,-.087,.033,.063,.03,-.69);
    }else if(style==='puffs'){
      for(const s of [-1,1]){
        plume.ball(d.accent,s*.105,.041,.034,.049,.05,.053);
        plume.ball(hair,s*.137,.077,.032,.075,.078,.079);
        plume.ball(light,s*.141,.1,.054,.055,.051,.058);
      }
    }else{
      plume.ball(d.accent,0,.037,-.018,.084,.052,.075);
      for(let j=0;j<7;j++){
        const a=tau*j/7;
        plume.ball(j%3===0?light:hair,.044*Math.sin(a),.078,.047*Math.cos(a)-.02,.059,.074,.061,0,a,a*.28);
      }
    }
  }
  if(style==='curls'){
    for(let j=0;j<13;j++){
      const a=tau*j/13;
      head.ball(j%3===1?light:hair,.104*Math.sin(a),.101+.017*Math.cos(5*a),.104*Math.cos(a),
        .05,.055+(j%2)*.017,.05,.4,a,a,true);
    }
    head.ball(light,-.049,.161,.029,.094,.044,.096,0,0,.1);
  }
  if(style==='cap'){
    const cap=d.accent;
    head.rings(cap,[[.05,.139,.148,-.01],[.131,.133,.14,-.014],[.18,.077,.08,-.011],[.19,.021,.022]]);
    head.rings(tint(cap,-22),[[.048,.14,.151,-.01],[.073,.141,.151,-.01]]);
    head.ball(cap,0,.195,0,.016,.01,.016);
    head.ball(cap,0,.058,-.173,.138,.014,.119,.07);
    head.box(dark,0,.09,.134,.08,.039,.01);
    head.box(cap,0,.061,.143,.097,.016,.01);
  }
  if(style==='beanie'){
    const wool=variant?d.accent:'#cb5428';
    head.rings(wool,[[.026,.137,.145,-.018],[.14,.143,.157,-.018],[.211,.104,.111,-.042],[.237,.033,.038,-.067]]);
    head.rings(tint(wool,-15),[[.031,.145,.155,-.013],[.103,.153,.158,-.013]]);
    for(let j=0;j<36;j++){
      const a=j*tau/36;
      head.box(tint(wool,-9),.148*Math.sin(a),.067,.152*Math.cos(a)-.013,.007,.068,.006,0,a);
    }
    head.box('#ffdfac',.053,.068,.132,.036,.04,.006,0,.32);
    head.box('#324c44',.053,.068,.137,.023,.009,.006,0,.32);
  }
  for(const form of [head,eyes,plume,smile])form.bake();
  return {head,eyes,plume,smile};
}
