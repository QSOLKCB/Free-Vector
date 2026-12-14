import {expect,test} from 'bun:test';
import {play,record} from '../scripts/deep-replay.js';
import {restarts,shuttle,loiter} from '../scripts/deep-endurance.js';

test('A held trigger opens Helix, crosses both mouths and settles only after real damage',()=>{
  const flight=record('industry');
  const {trace,result:r}=flight;
  expect(trace.runs).toEqual([[r.ticks,{throttle:1,fire:true}]]);
  expect(r.portals.map(([,key,inward])=>[key,inward])).toEqual([['entry',true],['exit',false]]);
  expect(r.destructions.map(([,id])=>id)).toEqual([
    'shutter:iron','depth:v1/49619/industry/industry/0','depth:v1/49619/industry/industry/1'
  ]);
  expect(r.interiorDestructions).toBeGreaterThanOrEqual(2);
  expect(r.destructions.at(-1)[0]).toBeLessThan(r.portals[1][0]);
  expect(r.portals[1][0]).toBe(r.ticks);
  for(const fps of [24,165])expect(play(JSON.parse(JSON.stringify(flight)),fps).status).toBe('won');
},15000);

test('Input edits and substituted event identities invalidate a replay even with identical totals',()=>{
  const flight=record('dogfight'),edited=structuredClone(flight);
  edited.trace.runs[0][1].fire=false;
  expect(()=>play(edited)).toThrow('Invalid Underworld replay');
  const alias=structuredClone(flight);
  const log=alias.result.ledger;
  const claims=log.filter(id=>id.includes('/down/'));
  expect(claims.length).toBe(2);
  log[log.indexOf(claims[1])]=claims[0];
  expect(()=>play(alias)).toThrow('Divergent Underworld replay');
},15000);

test('Both guardians dispatch reinforcements, only Inferno requires a timed physical exit',()=>{
  for(const scenario of ['guardian','escape']){
    const flight=record(scenario),r=flight.result;
    expect(r.phases.map(([,phase])=>phase)).toEqual(['shielded','exposed','critical','dead']);
    expect(r.interiorDestructions).toBe(5);
    const g=play(flight,59),b=g.under.boss;
    expect(r.destructions.map(([,id])=>id).sort()).toEqual([...b.nodes,...b.guards,b.id].sort());
    if(scenario==='escape'){
      const death=r.phases.at(-1)[0];
      expect(r.alarms).toEqual([death,r.ticks]);
      expect(r.portals).toEqual([[r.ticks,'exit',false]]);
      expect(r.ticks).toBeGreaterThan(death);
    }else expect(g.under.inside).toBe(true);
  }
},15000);

test('A repeated out-and-back pass, sustained vault orbit and fresh launches use ordinary controls',()=>{
  expect(shuttle('rift',2).entries).toHaveLength(4);
  expect(loiter(2).end.volleys).toBe(0);
  expect(Object.keys(restarts(10).initialDigests)).toHaveLength(5);
},15000);
