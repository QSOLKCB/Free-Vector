// Independent checks against the installed map and live encounter data.
// Run with Bun. Distant encounters need no per-sector craft collections.
import { createGame, step } from '../src/sim.js';
import { DENSITY } from '../src/hostile.js';
import { REGIONS } from '../src/atlas.js';

const check=(ok,why)=>{if(!ok)throw Error(why)};
const regions=Object.keys(REGIONS), presets=['frontier','hostile','warzone'];
const hasher=new Bun.CryptoHasher('sha256');
const air=g=>g.combat.objects.filter(t=>t.air);
const report={format:'free-vector.patrols.v1',seeds:1000,ships:0,seen:{},departures:{},cases:[]};
function sample(g,seed){
  const c=g.combat,ships=air(g);
  check(ships.length>0&&ships.length<=DENSITY[c.density].active,seed+' active budget');
  check(c.freighters.length<=6,seed+' cargo budget');
  const ids=[...c.objects,...c.freighters,...c.pickups].map(t=>t.id);
  check(new Set(ids).size===ids.length,seed+' identity collision');
  report.departures[g.start]=(report.departures[g.start]??0)+1;
  for(const ship of [...ships,...c.freighters]){
    const [x,y,z]=ship.pos,r=ship.radius;
    // Check actual heights over a square grid, independently of AI crest().
    for(let i=-r;i<=r;i+=6)for(let j=-r;j<=r;j+=6)
      check(g.terrain.height(x+i,z+j)<y-r,seed+' ground overlap '+ship.id);
    for(const {min,max} of g.boxes)
      check(ship.pos.some((v,i)=>v+r<min[i]||v-r>max[i]),seed+' solid overlap '+ship.id);
    report.seen[ship.kind]=(report.seen[ship.kind]??0)+1;
    report.ships++;
  }
  hasher.update(JSON.stringify([seed,g.start,c.density,ships,c.freighters]));
}
for(let seed=0;seed<report.seeds;seed++)
  sample(createGame(seed,'free',{start:regions[seed%5],density:presets[seed%3]}),seed);
for(const kind of ['scout','interceptor','heavy','guardian','cargo'])check(report.seen[kind],kind);

for(const start of regions)for(const density of presets){
  const g=createGame(49619,'free',{start,density});
  const launch=JSON.stringify([air(g),g.combat.freighters]);
  const states=new Set(),ids=new Set(),c=g.combat;
  let outgoing=0,incoming=0,impacts=0,peak=0;
  // Flight inputs only. A crash or a lost dogfight is a valid observation.
  while(g.tick<2400&&g.status==='flying'){
    step(g,{fire:g.tick>=135});
    for(const e of g.events){
      if(e.type==='fire')outgoing++;
      if(e.type==='incoming')incoming++;
      if(e.type==='impact'&&e.source)impacts++;
    }
    for(const t of air(g)){states.add(t.state);ids.add(t.id)}
    peak=Math.max(peak,c.incoming.length);
    check(c.incoming.length<=32&&g.shots.length<=48&&air(g).length<=DENSITY[density].active,
      'Invalid traffic bound');
  }
  const fresh=createGame(49619,'free',{start,density});
  check(launch===JSON.stringify([air(fresh),fresh.combat.freighters]),'Restart drift');
  report.cases.push({start,density,ticks:g.tick,status:g.status,reason:g.reason,contacts:ids.size,
    states:[...states].sort(),outgoing,incoming,peak,impacts,airKills:c.airKills,hull:c.hull,shield:g.shield});
}
for(const region of regions)check(report.cases.some(x=>x.start===region&&x.incoming>0),region);
console.log(JSON.stringify({...report,status:'PASS',layoutSha256:hasher.digest('hex')},null,2));
