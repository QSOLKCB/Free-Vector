// SPDX-License-Identifier: Apache-2.0
// Run the same recorder against the untouched FV-008 tree and candidate.
// No rounded coordinates, tolerance, unordered sets or skipped state fields.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {stateHash} from './spectacle-traces.js';

export async function replay(root='.',count=1000){
  const load=name=>import(pathToFileURL(resolve(root,'src',name)).href);
  const {createShowcase}=await load('showcase.js');
  const {segmentHit}=await load('capital-hulls.js');
  const chains=[],totals={ticks:0,active:0,sweeps:0,hits:0,misses:0};
  const scenes=['combat','destruction','launch','campaign','destruction'];
  for(let i=0;i<count;i++){
    const seed=(Math.imul(i+1,2654435761)+49619)>>>0;
    const id=scenes[i%scenes.length];
    const flight=createShowcase(id,seed);
    const b=flight.state,hash=new Bun.CryptoHasher('sha256');
    const record=()=>hash.update(stateHash(flight.sortie??b));
    record();
    // Exercise moving, stationary, transverse, nearly grazing and remote sweeps
    // independently of whether the scenario has fired at this instant.
    for(const ship of b.ships){
      const a=(seed%6283)/1000;
      const sample={...ship,q:[0,Math.sin(a/2),0,Math.cos(a/2)]};
      for(const p of [0,2,(seed%400)/100]){
        for(const [x,y,z] of [[0,0,0],[1e5,1e5,0],[0,0,2000],[a*8,p,500],[1e-8,-0,5]]){
          const from=[ship.pos[0]+x,ship.pos[1]+y,ship.pos[2]+z];
          const to=[from[0],from[1],ship.pos[2]-z];
          const h=segmentHit(sample,from,to,p,z?ship.pos.map(v=>v+p):ship.pos);
          hash.update(stateHash(h));
          totals.sweeps++;totals[h?'hits':'misses']++;
        }
      }
    }
    const ticks=24+seed%29;
    for(let n=0;n<ticks;n++){
      assert.ok(!flight.done);
      const input=n===0||n%3===0?undefined:{
        yaw:((seed+n)%201-100)/100,pitch:((seed>>>10)%101-50)/100,
        throttle:((seed>>>16)%101)/100,fire:true,secondary:n===2};
      flight.step(input);
      assert.equal(b.tick,n+1);
      record();
      totals.ticks++;
      if(b.shots.length)totals.active++;
    }
    chains.push([seed,id,ticks,hash.digest('hex')]);
  }
  return {schema:'free-vector.observatory.equality.v1',histories:chains.length,totals,
    comparison:'initial + every 120 Hz tick, all own enumerable state, topology, signed zero, exact sweeps',
    digest:stateHash(chains),chains};
}

if(import.meta.main)console.log(JSON.stringify(await replay(process.argv[2]),null,1));
