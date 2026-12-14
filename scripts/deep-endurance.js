// Bun only. Use the public flight entry and 120 Hz commands, even at turnarounds.
// Counts track authoritative collections. They do not estimate GPU or heap bytes.
import {createGame,step,HZ} from '../src/sim.js';
const require=(ok,message)=>{if(!ok)throw Error(message);};
const seed=49619, regions=['rift','iron','ash','glass','verdant'];
const digest=value=>new Bun.CryptoHasher('sha256').update(JSON.stringify(value)).digest('hex');

function fresh(start,scenario='free'){
  return createGame(seed,'underworld',{scenario,start,assist:'manual',approach:true,
    atmosphere:{handling:'fv004'},density:scenario==='free'?'peaceful':'frontier'});
}

function counts(g){
  const {under:u,combat:c}=g;
  return {solid:g.boxes.length,mechanisms:u.hazards.length,visited:u.visited.length,
    pickups:c.pickups.length,objects:c.objects.length,allies:c.allies.length,
    events:g.events.length,shots:g.shots.length,volleys:c.incoming.length,
    records:u.log.length,tiles:g.terrain.stats().cacheChunks};
}

export function restarts(cycles=1000){
  const expected=new Map();
  const scenarios=['industry','guardian','run','escape','free'];
  let previous;
  for(let i=0;i<cycles;i++){
    const scenario=scenarios[i%scenarios.length], g=fresh('rift',scenario);
    const state=digest([g.under.log,g.under.hazards,g.under.visited,g.pos,g.q,g.living,g.combat,
      g.shield,g.fuel,g.shots,g.tick,g.status,g.boxes.length]);
    if(!expected.has(scenario))expected.set(scenario,state);
    require(state===expected.get(scenario),'Restart state differs '+i+' '+scenario);
    if(previous){
      require(g.under.hazards!==previous.under.hazards&&g.combat!==previous.combat&&
        g.under.log!==previous.under.log&&g.under.visited!==previous.under.visited,
        'Live state retained across restart '+i);
    }
    for(let j=0;j<6;j++)step(g,{fire:true,select:3,boost:true});
    require(g.tick===6&&g.shots.length&&g.fuel<100,'Inactive restart '+i);
    previous=g;
  }
  return {cycles,initialDigests:Object.fromEntries(expected)};
}

export function shuttle(region,traversals=10){
  const g=fresh(region),u=g.under,f=u.facilities[region],high={},entries=[];
  let direction=-1,insideTicks=0,passes=0,distance=0;
  const deadline=HZ*60*traversals;
  require(!u.inside,'Expected surface launch');
  while(g.status==='flying'&&passes<traversals&&g.tick<deadline){
    const input={throttle:1,fire:true};
    if((g.pos[2]-f.centre[2])*direction>=4450){
      direction*=-1;
      input.dx=Math.PI;
    }
    const before=g.pos;
    step(g,input);
    const metres=Math.hypot(...g.pos.map((x,i)=>x-before[i]));
    require(Math.abs(metres-g.speed/HZ)<1e-7,'Travel contradicted speed at '+region+' '+g.tick);
    distance+=metres;
    if(u.inside)insideTicks++;
    if(u.cross){
      const entering=entries.length%2===0;
      require(u.cross.entering===entering&&u.inside===entering,'Portal order mismatch');
      const fromSouth=passes%2===0;
      require(u.cross.key===(fromSouth===entering?'entry':'exit'),'Unexpected portal');
      if(!entering)passes++;
      entries.push(g.tick);
    }
    for(const [name,value] of Object.entries(counts(g)))high[name]=Math.max(value,high[name]??0);
  }
  require(g.status==='flying'&&passes===traversals,'Incomplete traversals '+region);
  require(high.shots<=48&&high.tiles<=g.terrain.stats().capacity&&high.volleys===0&&
    high.visited<=Object.keys(f.nodes).length&&high.solid===g.boxes.length&&
    high.mechanisms===u.hazards.length,'Resource growth in '+region);
  return {region,ticks:g.tick,entries,passes,insideTicks,metres:Math.round(distance),high};
}

export function loiter(seconds=900){
  const g=fresh('iron'),u=g.under,f=u.facilities.iron;
  while(g.status==='flying'&&g.pos[2]>f.nodes.arena[2]&&g.tick<60*HZ)
    step(g,{throttle:1});
  require(g.status==='flying'&&u.inside&&u.node==='arena','Missed the arena');
  const begin=counts(g),high={};
  const state=new Bun.CryptoHasher('sha256');
  for(let i=0;i<seconds*HZ;i++){
    step(g,{yaw:1,throttle:-1,fire:true});
    require(g.status==='flying'&&u.inside&&u.node==='arena','Interrupted orbit at '+g.tick);
    require(Math.abs(Math.hypot(...g.q)-1)<1e-9,'Orientation drift');
    for(const [name,value] of Object.entries(counts(g)))high[name]=Math.max(value,high[name]??0);
    if(i%HZ===0)state.update(JSON.stringify([g.tick,g.pos,g.q,g.shots,counts(g)]));
  }
  for(const key of ['solid','mechanisms','visited','objects','pickups','records','allies'])
    require(high[key]===begin[key],'Unexpected growth in '+key);
  require(high.shots>0&&high.shots<=48&&high.volleys===0&&high.tiles<=g.terrain.stats().capacity,
    'Collection limit exceeded');
  return {region:u.region,ticks:seconds*HZ,begin,high,end:counts(g),sampleSha256:state.digest('hex')};
}

if(import.meta.main){
  const restart=restarts(),flights=regions.map(id=>shuttle(id)),orbit=loiter();
  console.log(JSON.stringify({format:'free-vector.endurance.v6',seed,hz:HZ,runtime:Bun.version,
    restart,flights,orbit,status:'PASS'},null,2));
}
