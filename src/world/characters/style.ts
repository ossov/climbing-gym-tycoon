import type { Archetype, Profile } from '../../shared/contract';
import { seeded, tint } from '../art';

export type Hair = 'crop' | 'curls' | 'bun' | 'bob' | 'tail' | 'sweep' | 'buzz';
export type Hat = 'cap' | 'beanie' | 'band' | 'none';
export type Top = 'tank' | 'tee' | 'hoodie' | 'jersey';
export type Bottom = 'shorts' | 'cuffed' | 'taper' | 'loose';

interface Wardrobe {
  shirts: string[];
  trousers: string[];
  cuts: Bottom[];
  tops: Top[];
  hair: Hair[];
  hats: Hat[];
  height: number;
  shoulders: number;
  gait: number;
}

// Weights come from repeated choices. A role has a recognizable silhouette
// while still allowing short veterans, tall beginners, different builds, etc.
const wardrobes: Record<Archetype, Wardrobe> = {
  'Gym bro': {
    shirts:['#13675e','#142f45','#a64134','#116463','#273a52','#973548'],
    trousers:['#354051','#27323b','#454052','#363945'],
    cuts:['shorts'], tops:['tank'], hats:['cap','cap','cap','none'],
    hair:['crop','buzz','curls','sweep'], height:1.02, shoulders:1.27, gait:1.04
  },
  'Regular': {
    shirts:['#e96931','#e0562e','#dc7941','#256572','#b64562','#297979','#b35332'],
    trousers:['#576340','#485636','#4b5357','#45505b','#385963'],
    cuts:['loose','cuffed','loose','cuffed','taper'], tops:['tee','tee','tank','tee'],
    hair:['bun','tail','bun','curls','sweep','bob','crop'], hats:['none','none','none','beanie'],
    height:.99, shoulders:.98, gait:1.02
  },
  'Beginner': {
    shirts:['#5779ad','#6e6fa3','#8d5990','#447f9c','#608193','#8875b5'],
    trousers:['#34394e','#32495c','#424457','#293c4c'],
    cuts:['taper','shorts','taper','taper'], tops:['hoodie','tee','hoodie'],
    hair:['bob','tail','sweep','crop','curls','bun'], hats:['none','none','none','none','beanie'],
    height:.975, shoulders:1, gait:.95
  },
  'Comp kid': {
    shirts:['#e43751','#007e8d','#d83366','#156dbe','#e44624'],
    trousers:['#212f49','#253357','#252e3a'],
    cuts:['taper','shorts','taper'], tops:['jersey'], hats:['band'],
    hair:['tail','crop','bun','curls','tail'], height:.8, shoulders:.9, gait:1.18
  },
  'Veteran': {
    shirts:['#687958','#775144','#4c7180','#846545','#56746b','#7e554a'],
    trousers:['#595343','#3c5052','#4b4952','#2c485a'],
    cuts:['cuffed','loose','cuffed','shorts'], tops:['tee','tee','tee','tank'],
    hair:['buzz','bun','sweep','crop','tail','curls'], hats:['none','beanie','none','beanie','none'],
    height:.99, shoulders:1.03, gait:.91
  }
};

const skinTones=['#fad0a1','#d68d60','#b87755','#f2ab7d','#8d533b','#ecc095','#b16b49'];
const hairTones=['#462c24','#382820','#c37c39','#2c2725','#693829','#663b27','#e0b354','#262a2e'];

function palette(colour:string, shade=33) {
  return { base:colour, dark:tint(colour,-shade), light:tint(colour,23) };
}

export function makeLook(kind:Archetype, seed:number) {
  const w=wardrobes[kind];
  const rand=seeded((Math.imul(seed,2654435761)^0x45d9f3b)>>>0);
  const pick=<T>(list:readonly T[])=>list[Math.floor(rand()*list.length)];
  // Preserve complexions from existing saves. Other choices use a cosmetic
  // stream that never advances the business simulation's random state.
  const skin=skinTones[seed%skinTones.length];
  const hair=hairTones[Math.floor(seed/7)%hairTones.length];
  const hat=pick(w.hats);
  const cut=pick(w.cuts);
  const hairStyle=pick(w.hair);
  const top=pick(w.tops);
  const stature=w.height*(.945+rand()*.11);
  const build=w.shoulders*(.91+rand()*.18);
  const waist=(kind==='Gym bro'?1.07:.91)+rand()*.18;
  const shirt=pick(w.shirts), pants=pick(w.trousers);
  const veteran=kind==='Veteran', youth=kind==='Comp kid';
  const rental=kind==='Gym bro'||kind==='Beginner';
  const beard=!youth && !['bun','tail','bob'].includes(hairStyle) &&
    rand()<(veteran?.74:kind==='Gym bro'?.6:.18);
  return {
    kind,seed,hat,cut,hairStyle,top,stature,build,waist,beard,rental,
    skin:palette(skin,32),
    hair:palette(veteran&&rand()<.71?pick(['#a7aaa1','#707779','#b3aa98']):hair,23),
    shirt:palette(shirt), pants:palette(pants,24),
    accent:youth?pick(['#ffdc4f','#7ff2de','#ffe9bb']):pick(['#ffbe42','#ff9c4a','#fce1aa','#81cbbe']),
    hatColour:palette(hat==='beanie'?pick(['#ad4725','#c88726','#315358']):pick(['#184b46','#22384a','#3d5345'])),
    shoe:rental?'#ffbd2f':pick(['#13ac9b','#f47137','#f8cb57','#7fbad0']),
    chalk:palette(pick(['#f9ac26','#d86831','#69c0b5','#e8b765']),42),
    patch:veteran&&cut!=='shorts',
    socks:kind==='Gym bro'||(kind==='Beginner'&&rand()>.67),
    tape:veteran||(!youth&&!rental&&rand()<.35),
    watch:kind==='Regular'&&rand()<.7,
    phase:rand()*Math.PI*2, cadence:w.gait*(.95+rand()*.1),
    brow:.1+rand()*.48, face:.94+rand()*.12, curls:3+Math.floor(rand()*3),
    manner:Math.floor(rand()*3)
  };
}

export type Look = ReturnType<typeof makeLook>;
const looks = new WeakMap<Profile,Look>();

export function appearance(profile:Profile):Look {
  let look=looks.get(profile);
  if (!look || look.kind!==profile.kind || look.seed!==profile.look) {
    look=makeLook(profile.kind,profile.look);
    looks.set(profile,look);
  }
  return look;
}
