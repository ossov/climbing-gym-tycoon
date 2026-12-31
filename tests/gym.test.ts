import { describe, expect, it } from 'vitest';
import { createLocalSession } from '../src/net/session';
import { decodeSave, encodeSave } from '../src/net/saves';
import { applyCommand, createGame, openingDay, tick } from '../src/sim/game';
import { BALANCE } from '../src/sim/balance';
import { TICKS_PER_MINUTE } from '../src/sim/clock';
import { GYM_LAYOUT as floor } from '../src/world/layout';
import type { Command, GameState, Route } from '../src/shared/contract';

const reset = (r: Route): Command => ({
  type:'resetRoute', routeId:r.id, version:r.revision, playerId:'p1', grade:5, colour:'#19baa2',
});

describe('Highline', () => {
  it('reserves every lane once and keeps walkers clear of the furniture', () => {
    const s=createGame(73);
    for(let i=0;i<860*TICKS_PER_MINUTE;i++){
      tick(s, floor);
      const reservations=s.customers.flatMap(c=>c.routeId?[c.routeId]:[]);
      if(new Set(reservations).size!==reservations.length) throw Error('duplicate reservation on tick '+s.tick);
      for(const c of s.customers) {
        const {x,z}=c.position;
        const inside=floor.obstacles.find(o=>x>o.left+1e-6&&x<o.right-1e-6&&z>o.back+1e-6&&z<o.front-1e-6);
        if(inside) throw Error('crossed furniture on tick '+s.tick+' '+JSON.stringify(c));
      }
    }
    expect(s.customers).toHaveLength(0);
    expect(s.today.admissions).toBeGreaterThan(40);
    expect(s.today.sends).toBeGreaterThan(0);
    expect(Object.values(s.profiles).some(p=>p.visits>1)).toBe(true);
    // Returning to an unfinished project the same evening uses the all-day pass.
    expect(s.today.income).toBe(Object.keys(s.profiles).length*BALANCE.dayPassPrice);
    expect(s.today.operations).toBe(BALANCE.dailyCost);
    expect(s.cash).toBe(BALANCE.startingCash+s.today.income-BALANCE.dailyCost);
  });
  it('charges once for a busy lane and waits until the visitor is clear', () => {
    const s=openingDay(floor,73);
    const route=s.routes.find(r=>s.customers.some(c=>c.routeId===r.id))!;
    const cmd=reset(route), cash=s.cash;
    expect(applyCommand(s,floor,cmd)).toBeNull();
    expect(route.pending).toBeTruthy();
    expect(applyCommand(s,floor,{...cmd,playerId:'p2'})).toBeTruthy();
    expect(s.cash).toBe(cash-BALANCE.resetCost);
    for(let i=0;i<600 && route.pending;i++)tick(s,floor);
    expect(route.pending).toBeNull();
    expect(route.grade).toBe(5);
    expect(route.attempts).toBe(0);
    expect(s.today.resets).toBe(BALANCE.resetCost);
  });
  it('rejects invalid, stale and unaffordable commands without side effects', () => {
    const s=createGame(7);
    s.cash=0;
    const before=encodeSave(s);
    expect(applyCommand(s,floor,reset(s.routes[0]))).toBeTruthy();
    expect(applyCommand(s,floor,{type:'setDayPassPrice',playerId:'p1',price:30,version:99})).toBeTruthy();
    expect(applyCommand(s,floor,{type:'setSpeed',playerId:'p1',speed:77} as unknown as Command)).toBeTruthy();
    expect(encodeSave(s)).toBe(before);
  });
  it('continues after saving a pending reset, with identical results', () => {
    const s=openingDay(floor,73);
    applyCommand(s,floor,reset(s.routes[0]));
    const restored=decodeSave(encodeSave(s));
    for(const a of [s,restored])for(let i=0;i<960;i++)tick(a,floor);
    expect(restored).toEqual(s);
    expect(()=>decodeSave('{}')).toThrow();
    expect(()=>decodeSave('{"format":2}')).toThrow();
  });
  it('persists management changes even while the clock is paused', async () => {
    let raw='';
    const store=(s:GameState)=>{raw=encodeSave(s);return true;};
    const session=createLocalSession(floor,73,openingDay(floor,73),store);
    await session.send({type:'setSpeed',playerId:'p1',speed:0});
    await session.send({type:'setDayPassPrice',playerId:'p1',price:26});
    expect(decodeSave(raw)).toMatchObject({dayPassPrice:26,speed:0});
    expect(session.saved).toBe(true);
  });
});
