import type { GameState } from '../../shared/contract';

export const key=(a:number,b:number)=>Math.min(a,b)+'/'+Math.max(a,b);
export const bond=(s:Readonly<GameState>,a:number,b:number)=>s.social?.bonds[key(a,b)];
