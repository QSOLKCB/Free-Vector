// SPDX-License-Identifier: Apache-2.0
// Start outside the mooring after a synthetic departure. The input to each
// run is a single docking request. The oracle uses consecutive world poses,
// independent of the HUD, route planner, and aperture implementation.
import assert from 'node:assert/strict';
import {createBattle,battleTick,battleOrder} from '../src/capital.js';
import {shipsContact,HULLS} from '../src/capital-hulls.js';
import {WORLDS} from '../src/worlds.js';

const digest=new Bun.CryptoHasher('sha256');
const report={format:'free-vector.slip-sweep.v1',
  scope:'Peaceful simulation at 120 Hz. Synthetic cleared poses 2100 m from the stationary slip, including rear and elevated approaches.',
  runs:0,ticks:0,longest:0,byHull:{},byWorld:{},byPitch:{},bySpeed:{},entries:0,minimumClearanceMM:Infinity};
const rad=a=>a*Math.PI/180;
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=p=>Math.hypot(...p);
function record(group,k){group[k]=(group[k]??0)+1;}

function exercise(world,hull,yaw,pitch,speed){
  const b=createBattle({world,hull,scenario:'recovery',difficulty:'peaceful'});
  const p=b.player, [x,y,z]=b.gate;
  const a=rad(yaw),e=rad(pitch);
  const radial=[Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)];
  // Travel tangentially on entry. Rotate the nose to match that motion.
  p.pos=b.gate.map((v,k)=>v+2100*radial[k]);
  p.previous=p.pos.slice();
  p.vel=[speed*Math.cos(a),0,speed*Math.sin(a)];
  p.q=[0,-Math.sin((a+Math.PI/2)/2),0,Math.cos((a+Math.PI/2)/2)];
  p.speed=speed;
  p.throttle=speed/p.profile.max;
  b.cleared=true;
  b.tick=1000;
  assert(!b.ships.some(s=>s!==p&&shipsContact(s,p,s.pos,p.pos,0)));
  const radius=Math.max(...HULLS[hull].boxes.map(({min,max})=>
    norm(min.map((v,k)=>Math.max(Math.abs(v),Math.abs(max[k]))))));
  while(b.status==='flying'&&b.tick<8000){
    const prior=p.pos,vel=p.vel;
    battleTick(b,b.tick===1000?{fleet:['dock']}:undefined);
    assert.equal(b.assist,'dock');
    const displacement=diff(p.pos,prior);
    assert(norm(diff(displacement.map(v=>v*120),p.vel))<1e-7,'discontinuous travel');
    assert(norm(diff(vel,p.vel))*120<=2*p.profile.braking+1e-7,'drive limit');
    assert.equal(battleOrder(b),null,'Academy must not pay');
    if(b.tick%60===0)digest.update(JSON.stringify([p.pos,p.vel,b.inbound])+'\n');
  }
  assert.equal(b.status,'won',JSON.stringify({world,hull,yaw,pitch,speed,reason:b.reason}));
  const entries=b.log.filter(item=>item.type==='dock');
  assert.equal(entries.length,1);
  const [entry]=entries;
  assert.equal(entry.dock,'slip/'+world+'East');
  assert.deepEqual(entry.pos,p.pos);
  assert.deepEqual(entry.previous,p.previous);
  const [u,v,w]=p.vel;
  assert(p.previous[2]<z&&z<=p.pos[2]&&w>0&&w<=200&&Math.hypot(u,v)<w);
  const t=(z-p.previous[2])/(p.pos[2]-p.previous[2]);
  const at=k=>p.previous[k]+t*(p.pos[k]-p.previous[k]);
  const clearance=275-radius-Math.hypot(at(0)-x,at(1)-y);
  assert(clearance>0);
  digest.update(JSON.stringify([world,hull,yaw,pitch,speed,entry])+'\n');
  report.runs++;
  report.entries+=entries.length;
  report.ticks+=b.tick-1000;
  report.longest=Math.max(report.longest,b.tick-1000);
  report.minimumClearanceMM=Math.min(report.minimumClearanceMM,Math.floor(clearance*1000));
  for(const [group,k] of [[report.byWorld,world],[report.byHull,hull],[report.bySpeed,speed],[report.byPitch,pitch]])record(group,k);
}

for(const [worldIndex,world] of Object.keys(WORLDS).entries()){
  for(const hull of ['shrike','longhaul','resolute']){
    for(const pitch of [0,-20,20]){
      for(let i=0;i<16;i++){
        const yaw=(i+worldIndex/7)*22.5;
        exercise(world,hull,yaw,pitch,[0,100,180][(i+worldIndex+pitch/20+3)%3]);
      }
    }
  }
}
assert.equal(report.runs,1008);
console.log(JSON.stringify({...report,sha256:digest.digest('hex')},null,2));
