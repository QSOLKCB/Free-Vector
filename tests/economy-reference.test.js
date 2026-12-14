// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {newPlayer,offers,transact} from '../src/career.js';
import {corpus,endowment,verify} from '../scripts/economy-corpus.js';

const flight=(p,to)=>({type:'flight',to,ticks:36000,hp:p.hp,ammo:p.ammo.slice(),
  proof:p.mission?.id??null,lost:false,kills:0});

function admitted(p,cmd,offer){
  const {ok,player}=transact(p,cmd);
  expect(ok).toBe(true);
  verify(p,cmd,player,offer);
  return player;
}

test('INV-012 · 1,000 seeded round trips and a separate 1,000-day ledger',()=>{
  const report=corpus();
  expect(report.failures).toEqual([]);
  expect(report.status).toBe('PASS');
  expect(report.contracts).toBe(1000);
  expect(report.transactions).toBe(9000);
  expect(report.refusals).toBe(7000);
  expect(report.prices).toBe(102900);
  expect(report.dispatches).toBeGreaterThan(report.deliveries);
},20000);

test('Independent transcript repeats across runs',()=>{
  expect(corpus(12,15)).toEqual(corpus(12,15));
});

test('Balanced but wrong quantities and counterparties must fail the endpoint check',()=>{
  const p=newPlayer(41),cmd={type:'buy',good:'machinery',qty:1};
  const q=admitted(p,cmd);
  for(const debit of ['pad','yard']){
    const wrong=structuredClone(q);
    wrong.markets[debit].stock.machinery--;
    wrong.cargo.machinery++;
    expect(endowment(wrong)).toEqual(endowment(p));
    expect(()=>verify(p,cmd,wrong)).toThrow('Endpoint');
  }
  const mispaid=structuredClone(q);
  mispaid.markets.pad.credits--;
  mispaid.markets.yard.credits++;
  expect(endowment(mispaid)).toEqual(endowment(p));
  expect(()=>verify(p,cmd,mispaid)).toThrow('Endpoint');
});

test('Matching totals and destination cannot authenticate a prior contract',()=>{
  const p=newPlayer(77),job=offers(p)[0],q=admitted(p,{type:'accept',id:job.id},job);
  const stale=flight(q,job.to);
  const r=admitted(q,{type:'abandon'});
  const current=offers(r)[0];
  expect(current.to).toBe(job.to);
  expect(current.id).not.toBe(job.id);
  const s=admitted(r,{type:'accept',id:current.id},current);
  const final=admitted(s,flight(s,current.to));
  expect(endowment(final)).toEqual(endowment(s));
  expect(()=>verify(s,stale,final)).toThrow('Incorrect proof');
  expect(transact(s,stale).ok).toBe(false);
});

test('Missing, misdirected and relabelled in-transit units are observable',()=>{
  const p=newPlayer(0xffffffff),cmd=flight(p,'pool'),q=admitted(p,cmd);
  const missing=structuredClone(q);
  missing.transit.pop();
  expect(()=>verify(p,cmd,missing)).toThrow('Nonconservation');
  const wrong=structuredClone(q);
  wrong.transit[0].to=wrong.transit[0].from;
  expect(endowment(wrong)).toEqual(endowment(p));
  expect(()=>verify(p,cmd,wrong)).toThrow('Incorrect freight route');
  const stale=structuredClone(q);
  stale.transit[0].id=q.transit[1].id;
  expect(endowment(stale)).toEqual(endowment(p));
  expect(()=>verify(p,cmd,stale)).toThrow('Incorrect freight identity');
});

test('Explicit sources and sinks remain auditable even when net flow is zero',()=>{
  const p=newPlayer(5),cmd=flight(p,'ruin'),q=admitted(p,cmd);
  q.produced.water++;
  q.consumed.water++;
  expect(endowment(q)).toEqual(endowment(p));
  expect(()=>verify(p,cmd,q)).toThrow('Endpoint');
});

test('Overstock pauses manufacture and a well-stocked buyer pauses dispatch',()=>{
  const p=newPlayer(49619);
  p.markets.pad.stock.machinery=81;
  p.markets.outpost.stock.machinery=22;
  const q=admitted(p,flight(p,'yard'));
  expect(q.produced.machinery).toBe(0);
  expect(q.markets.pad.stock.machinery).toBe(81);
  expect(q.markets.outpost.stock.machinery).toBe(19);
  expect(q.transit.some(t=>t.good==='machinery')).toBe(false);
  const r=admitted(q,flight(q,'outpost'));
  expect(r.transit.find(t=>t.good==='machinery').qty).toBe(2);
  expect(r.produced.machinery).toBe(0);
});

test('No fractional, negative or inexact account is admissible to the oracle',()=>{
  for(const n of [-1,0.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){
    const p=newPlayer(9);
    p.markets.pool.stock.water=n;
    expect(()=>endowment(p)).toThrow('nonnegative exact integer');
  }
});
