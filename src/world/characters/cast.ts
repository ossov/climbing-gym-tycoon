import type { Archetype, Profile } from '../../shared/contract';
import { seeded, tint } from '../art';

export const roles:Archetype[]=['Regular','Beginner','Gym bro','Comp kid','Veteran'];
export const cast=[
  {name:'Maya', backdrop:'#efbf98', kit:['Boxy climbing tee','Lichen cargos','Velcro shoes'],
    note:'Reads the whole sequence from the mat. Still gets stuck on the same move.',seed:42064,
    palette:['#c67c55','#39232a','#d9532c','#485e4d','#1fb9a8','#fce9b7'],height:1,build:.92},
  {name:'Theo', backdrop:'#b3cfd6', kit:['Pullover hoodie','Tapered joggers','Rental shoes'],
    note:'Checks the start tags twice. Gets a little braver with every go.',seed:511,
    palette:['#f0ad80','#8b4729','#4d7db3','#2e3d52','#ffb72e','#ffddae'],height:1.025,build:.96},
  {name:'Andre', backdrop:'#e6b693', kit:['Racerback tank','Training shorts','Rentals & crew socks'],
    note:'Thinks he can skip the middle hold. Honestly, he probably can.',seed:1465,
    palette:['#935233','#281e1c','#1b5454','#323348','#ffb72e','#f76834'],height:1.075,build:1.24},
  {name:'Rin', backdrop:'#b4d7ca', kit:['Team jersey','Training tights','Competition shoes'],
    note:'Has already spotted a different way to do the move you just showed her.',seed:1,
    palette:['#e9a574','#211e32','#057f8e','#2b2c4a','#cced4e','#ffd443'],height:.815,build:.90},
  {name:'Walt', backdrop:'#d4c3a8', kit:['Faded pocket tee','Patched trousers','Resoled lace-ups'],
    note:'Shows up early with a brush and a roll of tape. Never makes a sound with his feet.',seed:68,
    palette:['#d6976e','#b9b2a4','#775165','#b47c45','#e97742','#356c60'],height:1.04,build:1.02},
];
export const lookCount=24;
// Rotate profiles independently of the kit. Keep the five original models
// as the first look in each studio set.
const styles=[
  ['bun','braid','crop','bob','curls','puffs','beanie','swept'],
  ['curls','bob','cap','crop','braid','beanie','swept','puffs'],
  ['cap','crop','curls','swept','bun','cap','beanie','braid'],
  ['braid','puffs','crop','bun','curls','bob','swept','braid'],
  ['beanie','crop','bun','swept','bob','beanie','curls','cap'],
];
const palettes=[
  ['#2e7070','#c78f52','#ffaa48','#ffe6ae'],['#bd4a43','#263652','#f39157','#fce8bc'],
  ['#515086','#355256','#72d4b4','#edb1ce'],['#cc8943','#453946','#ff8151','#8ae6d3'],
  ['#336994','#553f32','#99cb49','#fdb447'],['#477851','#292d3e','#58bdbf','#ffb98c'],
  ['#984960','#493c41','#f8ad5b','#f9d6b4'],['#edb05d','#233b4b','#ed8445','#337579'],
  ['#dfe2cb','#417468','#5768a3','#e58041'],['#86537c','#404562','#ee998a','#ffc67b'],
  ['#324865','#9b6745','#7ec698','#e1cc95'],['#459695','#3e2e3c','#eba441','#fae4ac'],
];
export function design(i:number,variant=0){
  const person=cast[i], seed=person.seed+variant*1471;
  const rand=seeded(Math.imul(seed,2654435761));
  const pick=(arr:string[])=>arr[Math.floor(rand()*arr.length)];
  const [skin,hair,shirt,pants,shoe,accent]=variant?[
    pick(['#b16841','#6c3826','#cc8152','#f7be90','#e49a74','#9e5639']),
    pick(i===4?['#787375','#c6b9a6','#625059']:['#27212a','#613732','#b25832','#c69252','#331e1c']),
    ...palettes[(variant+i-1)%palettes.length],
  ]:person.palette;
  const height=person.height*(variant?.958+rand()*.084:1);
  const build=person.build*(variant?.88+rand()*.24:1);
  const style=styles[i][variant%styles[i].length];
  const glasses=variant?(variant*3+i)%7<2:i===1;
  const beard=variant?(i===4||i===2||i===0)&&variant%5<2&&style!=='bob':i===4||i===2;
  const face=variant?.91+.18*rand():1;
  const tights=['#283450','#264655','#364471','#38334d','#193b3e','#252741'];
  return {...person,skin,hair,shirt,pants:i===3&&variant?tights[variant%tights.length]:pants,shoe:i===1||i===2?'#ffb72e':shoe,
    accent,seed,variant,build,height,index:i,role:roles[i],style,glasses,beard,face,
    kit:variant&&i===0?[person.kit[0],'Cuffed cargos',person.kit[2]]:person.kit};
}
export type Design=ReturnType<typeof design> & { lead?:'orange'|'blue' };

// These two are authored adults. They never enter the random look pool.
export const leadPartners=[
  {lead:'orange',origin:'Canadian',inches:74,age:22,seed:872340,style:'ridge',
    skin:'#ecb389',build:.88,face:.967,accent:'#ff660a',shoe:'#ff7113'},
  {lead:'blue',origin:'Filipina',inches:59,age:26,seed:872341,style:'fringe',
    skin:'#d49269',build:.87,face:.96,accent:'#35d5ef',shoe:'#fff9ee'},
] as const;

export function leadDesign(index:0|1):Design{
  const p=leadPartners[index];
  // Neutral stance sole to crown is 1.83 rig units.
  return {...design(0),...p,name:p.origin,height:p.inches*.0254/1.83,
    shirt:'#191b22',pants:'#252630',hair:index?'#14131c':'#1e1515',beard:false,glasses:false,
    note:'Lead partners',kit:[index?'Black tank':'Black tee','Black pants',index?'Blue GRIGRI':'Orange GRIGRI']};
}

// Keep the saved identity, even when a different set of visitors is in the room.
// The same function supplies the offscreen portrait and the live joint rig.
export function guestDesign(p:Pick<Profile,'kind'|'look'>):Design {
  const random=seeded(Math.imul(p.look,2654435761));
  const variant=Math.floor(random()*lookCount);
  const d=design(roles.indexOf(p.kind),variant);
  const shade=()=>Math.round(random()*20-10);
  return {...d,seed:p.look,shirt:tint(d.shirt,shade()),hair:tint(d.hair,shade()),
    skin:tint(d.skin,shade()),pants:tint(d.pants,shade()),
    height:d.height*(.977+random()*.046),build:d.build*(.95+random()*.1)};
}
