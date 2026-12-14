// Ten simulation minutes with no writes to live state. Re-launch on loss.
// Hash simulation events and maxima, keeping wall-clock measurements separate.
import { createGame,step,HZ } from '../src/sim.js';

const starts=['rift','iron','ash','glass','verdant'];
const hash=new Bun.CryptoHasher('sha256');
const report={ruleset:3,density:'warzone',ticks:600*HZ,seed:49619,
  starts:0,losses:{},events:{},peak:{},actors:0};
function cap(key,value,limit){
  if(!(value>=0&&value<=limit))throw Error(key+' outside budget '+value);
  report.peak[key]=Math.max(report.peak[key]??0,value);
}
let g;
for(let tick=0;tick<report.ticks;tick++){
  if(!g||g.status!=='flying'){
    const start=starts[report.starts++%starts.length];
    g=createGame(report.seed,'roam',{density:report.density,start});
    if(g.combat.kills||g.combat.queue.length||g.shots.length||g.combat.incoming.length)
      throw Error('Stale sortie');
  }
  const c=g.combat;
  const cmd={fire:true,throttle:g.tick<320?1:0,boost:g.tick%2100>1780,
    yaw:Math.sin(g.tick/450)*.14,roll:g.tick%1600<215?.28:0,level:true};
  if(g.tick%468===0)cmd.select=1+Math.floor(g.tick/468)%7;
  step(g,cmd);
  for(const e of g.events){
    hash.update(JSON.stringify([tick,e]));
    report.events[e.type]=(report.events[e.type]??0)+1;
  }
  if(g.status==='lost')report.losses[g.reason]=(report.losses[g.reason]??0)+1;
  if(c.ammo.some(v=>v<0)||c.hull<0||g.shield<0)throw Error('Resource underflow');
  const air=c.objects.filter(t=>t.air);
  const living=air.filter(t=>t.hp);
  if(new Set(living.map(t=>t.id)).size!==living.length)throw Error('Duplicate flight');
  report.actors+=living.length;
  cap('ships',air.length,12);
  cap('freight',c.freighters.length,6);
  cap('incoming',c.incoming.length,32);
  cap('projectiles',g.shots.length,48);
  cap('salvage',c.pickups.filter(p=>p.salvage).length,16);
  cap('blasts',c.queue.length,c.objects.length);
}
if(!report.events.incoming||!report.events.hit||!report.events.destroy||report.starts<2)
  throw Error('Insufficient contact or restart evidence');
console.log(JSON.stringify({...report,status:'PASS',eventSha256:hash.digest('hex')},null,2));
