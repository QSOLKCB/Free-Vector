// The same Free Flight input pilot and geometric contact tests as FV-004.
// Full per-route observations are available to Bun callers via lanes().
import { createGame, step, HZ } from '../src/sim.js';
import { band, CEILING, MAX_SPEED } from '../src/atmosphere.js';
import { compare, sight } from './living-observatory.js';

const seed=49619, regions=['rift','iron','ash','glass','verdant'];
const baseline='22f44d5f0c05e579b1d35471a111dd627fc08370';
const acceptedDigest='91bd0b63c5976bf41228c509a588d848e6ac9ed8410d2ebd3f9b934c2bcb2984';
const hash=()=>new Bun.CryptoHasher('sha256');
const digest=x=>hash().update(JSON.stringify(x)).digest('hex');
const check=(ok,reason)=>{if(!ok)throw Error(reason);};

export function intervals(routes,key){
  const runs=routes.map(r=>r[key]);
  const gaps=runs.flatMap(r=>r.gaps).sort((a,b)=>a-b);
  const n=gaps.length;
  const first=runs.map(r=>r.first).filter(t=>t!==null);
  return {onsets:first.length,latestFirst:first.length?Math.max(...first):null,
    gaps:n,median:n?(gaps[(n-1)>>1]+gaps[n>>1])/2:null,longest:n?gaps[n-1]:null,
    longestTail:Math.max(...runs.map(r=>r.tail))};
}

export function lanes(handling,departure='surface'){
  let airShots=0,sameBandShots=0,airHits=0,lowest=Infinity,highest=-Infinity;
  const api={
    createGame(seed,mode,options){
      if(handling)options={...options,atmosphere:{handling,departure}};
      const g=createGame(seed,mode,options);
      check(g.ruleset===(handling?5:4)&&band(g.pos[1])===departure,'Unexpected departure');
      return g;
    },
    step(g,cmd){
      // Keep the two elevated cohorts in their respective bands for 45 s.
      step(g,departure==='surface'?cmd:{...cmd,dy:0});
      const y=g.pos[1];
      lowest=Math.min(lowest,y);
      highest=Math.max(highest,y);
      if(departure!=='surface')check(band(y)===departure,'Left level trial band');
      for(const e of g.events){
        if(e.type==='incoming'&&!e.ally&&e.target==='player'&&g.combat.objects.some(t=>t.id===e.source&&t.air)){
          airShots++;
          if(band(y)===band(e.pos[1]))sameBandShots++;
        }
        if(e.type==='hit'&&!e.ally&&g.combat.objects.some(t=>t.air&&t.id===e.id))airHits++;
      }
    }
  };
  const result=compare(api,'living'),{routes,summary}=result;
  const sum=key=>routes.reduce((n,r)=>n+r[key],0);
  return {routes,report:{...summary,handling:handling??'historical',departure,
    minAltitude:Math.floor(lowest),maxAltitude:Math.ceil(highest),forward:intervals(routes,'forward'),
    directed:intervals(routes,'fire'),hostileShots:sum('fires'),airShots,sameBandShots,
    unionShots:sum('allyShots'),crossfire:sum('crossfire'),playerAirHits:airHits,
    routeSha256:digest(result)}};
}

function measure(g,peak){
  const c=g.combat,air=c.objects.filter(t=>t.air),ships=air.concat(c.allies,c.freighters);
  function bound(key,n,max){
    check(n<=max,'Budget exceeded for '+key+' at tick '+g.tick);
    peak[key]=Math.max(peak[key]??0,n);
  }
  check(new Set(ships.map(t=>t.id)).size===ships.length,'Duplicate aircraft');
  bound('hostile',air.filter(t=>t.hp).length,12);
  bound('allied',c.allies.filter(t=>t.hp).length,8);
  bound('scheduled',c.freighters.length,6);
  bound('retainedShips',ships.length,64);
  bound('retiredIds',Object.keys(g.encounters).length,64);
  bound('playerShots',g.shots.length,48);
  bound('npcShots',c.incoming.length,32);
  bound('salvage',c.pickups.filter(p=>p.salvage).length,16);
  bound('pickups',c.pickups.length,512);
  bound('blasts',c.queue.length,c.objects.length);
  bound('terrainBytes',g.terrain.stats().cacheBytes,4*1024*1024);
}

// Turn using per-tick mouse inputs. No position edits or camera shortcuts.
// A counted round trip starts below the deck, reaches the upper atmosphere
// and descends under the deck in a single uninterrupted sortie.
export function traversal(seconds=600){
  const peak={},losses={},bands={},events=hash(),path=hash();
  let g,starts=0,longest=0,highest=0,topSpeed=0,pitch,climbing,reached,roundTrips=0,first=null;
  for(let i=0;i<seconds*HZ;i++){
    if(!g||g.status!=='flying'){
      const start=regions[starts++%regions.length];
      g=createGame(seed,'living',{start,density:'warzone',
        atmosphere:{handling:'classic-v1',departure:'surface'}});
      check(g.ruleset===5&&band(g.pos[1])==='surface','Unexpected flight rules');
      pitch=0;climbing=true;reached=null;
    }
    const t=g.tick,before=g.pos;
    if(before[1]>10000)climbing=false;
    if(before[1]<1950)climbing=true;
    const target=t<2*HZ?0:climbing?1.44:-1.44;
    const dy=Math.max(-.016,Math.min(.016,target-pitch));
    pitch+=dy;
    step(g,{fire:true,throttle:1,boost:t%(20*HZ)>=2*HZ&&t%(20*HZ)<7*HZ,dy});
    measure(g,peak);
    const y=g.pos[1],layer=band(y);
    const distance=Math.hypot(...g.pos.map((v,j)=>v-before[j]));
    check(g.tick===t+1&&y<=CEILING&&g.speed<=MAX_SPEED&&distance<=g.speed/HZ+.051,'Discontinuous flight');
    highest=Math.max(highest,y);
    longest=Math.max(longest,g.tick);
    topSpeed=Math.max(topSpeed,g.speed);
    const record=bands[layer]??={ticks:0,samples:0,forward:0,fireAtPilot:0,unionFire:0,airHits:0};
    record.ticks++;
    if(t%12===0){
      record.samples++;
      if(sight(g,g.combat.objects.filter(a=>a.air&&a.hp)).forward)record.forward++;
      path.update(JSON.stringify([i,g.tick,g.pos,g.q,g.speed,g.shield,g.combat.hull]));
    }
    if(g.events.length)events.update(JSON.stringify([i,g.events]));
    for(const e of g.events){
      if(e.type==='incoming'&&e.ally)record.unionFire++;
      if(e.type==='incoming'&&!e.ally&&e.target==='player')record.fireAtPilot++;
      if(e.type==='hit'&&!e.ally&&g.combat.objects.some(a=>a.air&&a.id===e.id))record.airHits++;
    }
    if(g.status==='lost')losses[g.reason]=(losses[g.reason]??0)+1;
    else if(layer==='upper')reached??=g.tick;
    else if(layer==='surface'&&reached){
      first??={sortie:starts,upperTick:reached,returnTick:g.tick};
      roundTrips++;
      reached=null;
    }
  }
  return {ticks:seconds*HZ,starts,losses,longest,highest:Math.floor(highest),topSpeed:Math.floor(topSpeed),
    roundTrips,first,bands,peak,eventSha256:events.digest('hex'),pathSha256:path.digest('hex')};
}

if(import.meta.main){
  const accepted=lanes().report;
  check(accepted.routeSha256===acceptedDigest,'FV-004 routes changed');
  const reference=lanes('fv004').report;
  const referenceCloud=lanes('fv004','cloud').report;
  const referenceUpper=lanes('fv004','upper').report;
  const surface=lanes('classic-v1').report;
  const cloud=lanes('classic-v1','cloud').report;
  const upper=lanes('classic-v1','upper').report;
  const endurance=traversal();
  for(const r of [reference,referenceCloud,referenceUpper,surface,cloud,upper]){
    check(r.nearByTen===accepted.nearByTen&&r.attacked===r.routes&&r.sameBandShots&&r.playerAirHits,
      'Missing opening contact or combat '+r.handling+' '+r.departure);
  }
  check(endurance.roundTrips&&endurance.bands.upper.fireAtPilot,'No completed crossing or upper attack');
  console.log(JSON.stringify({format:'free-vector.vertical.v1',seed,hz:HZ,baseline,
    accepted,reference,referenceCloud,referenceUpper,surface,cloud,upper,endurance,status:'PASS'},null,2));
}
