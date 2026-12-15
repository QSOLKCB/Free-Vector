// SPDX-License-Identifier: Apache-2.0
// Geometric and control fixtures only. No ownership grant or journal import.
// Run with Bun from the repository root. A failed leg terminates the sweep.
import assert from 'node:assert/strict';
import {newV3} from '../src/career.js';
import {CAPTAIN_HULLS} from '../src/fleet.js';
import {HULLS} from '../src/capital-hulls.js';
import {checkComplement, crossing} from '../src/carrier.js';
import {OPERATIONS} from '../src/sovereign-story.js';
import {createSortie,sortieProof,sortieTick} from '../src/sovereign-flight.js';

const light=Object.keys(CAPTAIN_HULLS);
const heavy=['shrike','resolute','longhaul'];
const stats={flights:0,peaceful:0,withWing:0,deck:0,slip:0,maxTicks:0,
  launches:0,escorts:0,drives:0,recoveries:0,durationTicks:0};
const rows=[];
const hash=new Bun.CryptoHasher('sha256');
for(const hull of [...light,...heavy]){
  const capital=heavy.includes(hull);
  for(const op of OPERATIONS){
    if(capital&&(op.surface||op.system==='veil'))continue;
    const upgraded=capital&&['industry','blockade','convoy','subsystem'].includes(op.kind);
    for(const kit of upgraded?[[],['turret','shield']]:[[]]){
      const pilot=newV3(49619);
      pilot.station=op.surface?'pad':'cinderEast';
      if(op.system!=='reach')pilot.jump={system:op.system};
      if(capital){
        const station=op.system==='reach'?'cinderEast':'lyraSpindle';
        const vessel={station,id:'capital:v1/1',hull,hp:HULLS[hull].hp,upgrades:kit};
        pilot.capital={active:vessel.id,ships:[vessel]};
      }else{
        pilot.hull=hull;
        pilot.hp=CAPTAIN_HULLS[hull].hp;
      }
      const before=JSON.stringify(pilot);
      const times=[];
      for(const peaceful of [false,true])for(const wing of [false,true]){
        const s=createSortie(pilot,op,{peaceful,wing,assist:true}),b=s.battle;
        while(s.status==='flying')sortieTick(s);
        const label=[hull,op.id,kit.join('+'),peaceful,wing,s.tick,s.reason].join(' ');
        assert.equal(s.status,'won',label);
        assert.equal(s.events.length,op.targets.length+1,label);
        const dock=s.events.at(-1);
        assert.equal(dock.kind,'extract',label);
        assert.equal(dock.dock,capital?'slip/'+pilot.capital.ships[0].station:'watch/ark',label);
        // At the Seeker weighbridge return a 0.171 mm gap rounds to
        // zero. Verify the original metric sample before display rounding.
        const sample=b.events.find(e=>e.type==='dock');
        assert(sample.previous[2]<sample.gate[2]&&sample.pos[2]>=sample.gate[2],label);
        assert(crossing(b.home,b.home.bay,sample.previous,sample.pos,sample.craftRadius),label);
        assert(sample.vel[2]>0&&sample.vel[2]<=200&&Math.hypot(...sample.vel.slice(0,2))<sample.vel[2],label);
        const mm=v=>v.map(x=>Math.round(x*1000));
        assert.deepEqual(dock.previous,mm(sample.previous),label);
        assert.deepEqual(dock.pos,mm(sample.pos),label);
        if(peaceful)assert(!b.kills&&!b.contact&&!s.disabled,label);
        if(wing)assert(b.launches>=1,label);
        if(b.convoy)assert(s.escort&&b.convoy.hp>0&&b.convoy.retired,label);
        if(op.kind==='subsystem'&&!peaceful)assert(s.disabled&&s.recovered,label);
        assert(checkComplement(b.carrier.hangar),label);
        assert.equal(JSON.stringify(pilot),before,label);
        assert.equal(sortieProof(s).tape.length,14,label);
        hash.update(JSON.stringify([hull,kit,sortieProof(s),s.events])+'\n');
        times.push(s.tick);
        stats.flights++;
        stats.durationTicks+=s.tick;
        stats.maxTicks=Math.max(stats.maxTicks,s.tick);
        stats[capital?'slip':'deck']++;
        stats.peaceful+=Number(peaceful);
        stats.withWing+=Number(wing);
        stats.launches+=b.launches;
        stats.escorts+=Number(s.escort);
        stats.drives+=Number(s.disabled);
        stats.recoveries+=Number(s.recovered);
      }
      rows.push([hull,op.id,kit.join('+'),...times]);
    }
  }
}
assert.equal(stats.flights,1512);
console.log(JSON.stringify({
  format:'free-vector.sovereign-flight.v1',status:'PASS',
  scope:'Fixed 120 Hz, synthetic local hull configurations, neutral guided inputs. No economy, travel, timing or hardware claim.',
  columns:['hull','operation','heavy kit','cadet solo ticks','cadet wing ticks','peaceful solo ticks','peaceful wing ticks'],
  stats,receiptStreamSha256:hash.digest('hex'),rows
},null,2));
