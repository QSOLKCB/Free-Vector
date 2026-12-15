// SPDX-License-Identifier: Apache-2.0
// Run with Bun 1.4.5. Give --baseline <clean PR #16 merge checkout>
// to reproduce the failures from the same experiment on unmodified code.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';

const before=process.argv[2]==='--baseline';
assert.equal(process.argv.length,before?4:2);
const root=before?resolve(process.argv[3]):resolve(import.meta.dir,'..');
const baseline='403e64b6d8738dcd6ff2009e9713b66efc614868';
if(before){
  const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
  assert.equal(git('rev-parse','HEAD'),baseline);
  assert.equal(git('status','--porcelain'),'');
}
const {createBattle,battleTick,battleOrder,dockingInfo}=await import(root+'/src/capital.js');
const {HULLS,shipsContact}=await import(root+'/src/capital-hulls.js');
const {SLOT,galacticLog}=await import(root+'/src/galactic-log.js');
const funded=await Bun.file(root+'/evidence/fv-006d/voyages/funded.json').text();
const hash=raw=>new Bun.CryptoHasher('sha256').update(raw).digest('hex');
const sourceSha256=hash(funded);
assert.equal(sourceSha256,'b64feb77012b50e7b6c74e05cb8042dc838fc383cd2a948cad512d2e53f00c49');

const bay='slip/cinderEast',hz=120;
const designs={shrike:48,longhaul:168,resolute:94};
const report={
  format:'free-vector.helmsman-courses.v1',baseline,build:before?'PR16':'HF1',sourceSha256,hz,
  scope:'Simulation. Manual keys and orders at the tick boundary. Angles and admission probes use labelled synthetic starts. No hardware or browser claim.',
  launches:[],syntheticApproaches:[],probes:[],precision:[],settlements:[],
};
const runHash=new Bun.CryptoHasher('sha256');
const scalar=n=>Math.round(n*1000)/1000;
const norm=p=>Math.hypot(...p);
const delta=(a,b)=>a.map((v,i)=>v-b[i]);
const radians=a=>a*Math.PI/180;
const inbound=[0,1,0,0],out=[0,0,0,1];
const radius=hull=>Math.max(...HULLS[hull].boxes.map(({min,max})=>
  norm(min.map((v,k)=>Math.max(Math.abs(v),Math.abs(max[k]))))));

// Recompute the crossing from adjacent poses in the stationary slip frame.
// No navigation, radius, localVelocity or admission helper supplies the result.
function crossing(b,previous,cleared){
  const p=b.player,[vx,vy,closing]=p.vel;
  const [a,c,z]=delta(previous,b.gate),[x,y,end]=delta(p.pos,b.gate);
  const drift=Math.hypot(vx,vy);
  if(!cleared||b.tick<120||!(z<0&&end>=0&&closing>0&&closing<=200&&drift<closing))return null;
  const t=-z/(end-z);
  const clearance=275-radius(p.hull)-Math.hypot(a+t*(x-a),c+t*(y-c));
  if(clearance<=0)return null;
  return {closing:scalar(closing),drift:scalar(drift),angleDeg:scalar(Math.atan2(vx,closing)*180/Math.PI),
    lipMM:Math.floor(clearance*1000)};
}

// Hold throttle down until stationary, slew with the keyboard, coast through
// the final few degrees, then make short corrections. No dock order is sent.
function manual(side,mode='normal'){
  let stage='depart';
  return b=>{
    const p=b.player;
    const thrust=()=>p.throttle*p.profile.max<99?1:0;
    const [x,,z]=delta(p.pos,b.gate);
    const angle=Math.atan2(-2*p.q[1]*p.q[3],1-2*p.q[1]**2);
    function turn(target,next){
      const diff=target-angle,gap=Math.atan2(Math.sin(diff),Math.cos(diff));
      if(Math.abs(gap)<.018&&Math.abs(p.axes[1])<1e-8){
        stage=next;
        return {};
      }
      return {yaw:Math.sign(gap)*Number(Math.abs(gap)>.15||b.tick%36<10)};
    }
    if(stage==='depart'){
      if(b.tick<720)return {};
      if(p.speed>0)return {throttle:-1};
      stage=side?'turn-away':'turn-home';
    }
    if(stage==='turn-away')return turn(side*radians(75),'offset');
    if(stage==='offset'){
      if(Math.abs(x)<400)return {throttle:thrust()};
      if(p.speed>0)return {throttle:-1};
      stage='turn-home';
    }
    if(stage==='turn-home')return turn(Math.atan2(-x,z),'return');
    if(mode==='precision')return {brake:true,boost:true,throttle:1};
    if(mode==='overspeed'){
      if(stage==='retry')return {};
      if(z<0)return {boost:true,throttle:1};
      stage='retry';
      return request();
    }
    return {throttle:thrust()};
  };
}
const orders=new Map([[1,['wing','assistFleet']],[219,['subsystem']],[740,['salvage']],[3580,['dock']]]);
const escort=b=>({fleet:orders.get(b.tick),fire:b.tick<740});
const request=()=>({fleet:['dock']});
const guidance=noise=>b=>b.tick===0?request():b.tick===240?noise:{};
const idle=()=>({});

// Each marked synthetic case starts with a single specified pose. From
// that point all motion, rejection, collision and recovery are simulation.
function start(career,{paid,fixture}){
  const b=createBattle({career,scenario:paid?'escort':'recovery',difficulty:paid?'cadet':'peaceful'});
  const p=b.player;
  assert.equal(b.home.id,bay);
  assert.deepEqual(b.gate,[26840,23500,-54200]);
  assert.deepEqual(delta(p.pos,b.gate),[0,0,72]);
  assert.deepEqual(p.vel,[0,0,-100]);
  if(fixture){
    const {offset,attitude=inbound,velocity=[0,0,0],tick=360,cleared=true}=fixture;
    b.tick=tick;
    b.cleared=cleared;
    p.pos=b.gate.map((v,k)=>v+offset[k]);
    p.previous=p.pos.slice();
    p.q=attitude.slice();
    p.vel=velocity.slice();
    p.speed=norm(p.vel);
    p.throttle=Math.min(1,p.speed/p.profile.max);
    for(const ship of b.ships)if(ship!==p)
      assert(!shipsContact(ship,p,ship.pos,p.pos,0),'Synthetic start intersects '+ship.id);
  }
  return b;
}
function fly(career,course,commands,replay){
  const b=start(career,course),p=b.player;
  const trace=new Bun.CryptoHasher('sha256');
  const firstTick=b.tick;
  let cleared=b.cleared?firstTick:null,admission=null,dropTick=null,refused;
  while(b.status==='flying'&&b.tick-firstTick<(course.limit??10000)){
    assert.equal(battleOrder(b),null);
    const i=b.tick-firstTick;
    if(!replay)commands.push(course.input(b));
    assert(commands[i]);
    const prior=p.pos.slice(),assist=b.assist;
    battleTick(b,commands[i]);
    if(assist==='dock'&&b.assist!=='dock'&&dropTick===null)dropTick=b.tick;
    if(course.manual)assert.equal(b.assist,null);
    if(commands[i].brake){
      assert(!p.boosting&&p.speed<=100+1e-8);
      assert(p.precision);
    }
    if(cleared===null&&norm(delta(p.pos,b.launchGate))>=400)cleared=b.tick;
    assert.equal(b.cleared,cleared!==null);
    if(b.status!=='lost'){
      assert(norm(delta(p.pos,prior))<=p.profile.boost/hz+1e-7,'Excess displacement');
      for(let k=0;k<3;k++)assert(Math.abs((p.pos[k]-prior[k])*hz-p.vel[k])<1e-7);
      admission=crossing(b,prior,cleared!==null);
      assert.equal(b.status==='won',!!admission);
      if(course.retry&&prior[2]<b.gate[2]&&p.pos[2]>=b.gate[2]&&!admission){
        assert(!refused&&p.vel[2]>200&&b.cleared&&b.assist===null);
        refused={tick:b.tick,closing:scalar(p.vel[2])};
        if(!before){
          const info=dockingInfo(b);
          assert.equal(info.reason,'speed');
          assert(info.recent&&info.message.includes('200'));
          refused.reason=info.reason;
        }
      }
    }
    trace.update(JSON.stringify([b.tick,commands[i],p.pos,p.q,p.vel,p.hp,b.assist,b.inbound,b.status])+'\n');
  }
  assert.equal(b.tick-firstTick,commands.length);
  const action=battleOrder(b),won=b.status==='won';
  const arrivals=b.log.filter(e=>e.type==='dock');
  assert.equal(arrivals.length,Number(won));
  assert.equal(!!action,won);
  if(won){
    assert.equal(arrivals[0].tick,b.tick);
    assert.equal(action.dock,bay);
    assert.equal(action.ticks,b.tick);
    assert.equal(action.vessel,career.capital.active);
    assert.deepEqual(arrivals[0].pos,p.pos);
  }
  const summary={hull:p.hull,test:course.name,outcome:b.status,ticks:commands.length};
  if(!course.fixture)summary.clearTick=cleared;
  if(course.retry){
    assert(refused&&commands[refused.tick].fleet[0]==='dock');
    assert.equal(b.assist,'dock');
    summary.refused=refused;
  }
  if(course.feedback&&!before){
    const info=dockingInfo(b);
    assert.equal(info.reason,course.feedback);
    assert(info.recent&&info.message.length>0);
    summary.feedback=info.reason;
  }
  if(admission)summary.entry=admission;
  if(dropTick!==null)summary.dropTick=dropTick;
  if(b.status==='lost')summary.reason=b.reason;
  if(b.status!=='flying'){
    const frozen=JSON.stringify([b.tick,b.log,p.pos,action]);
    battleTick(b,request());
    assert.equal(JSON.stringify([b.tick,b.log,p.pos,battleOrder(b)]),frozen);
  }
  return {summary,action,digest:trace.digest('hex')};
}
function experiment(career,course,collection){
  const commands=[];
  const r=fly(career,course,commands,false);
  assert.deepEqual(fly(career,course,commands,true),r);
  runHash.update(JSON.stringify(r)+'\n');
  collection.push(r.summary);
  return r;
}

// Exercise the real escrow-free return from the pilot's paid escort.
// Every replay uses the departure ticket even after closing and reopening.
async function settle(disk,log,hull,a){
  assert(a.escort);
  assert.deepEqual(a.salvage,[0,1].map(n=>'wreck/'+a.rev+'/raider'+n));
  const expected=5000+30*designs[hull]+2*2400;
  const before=log.snapshot.player,ticket=log.ticket,original=log.raw;
  const station=before.station;
  const writes=disk.writes;
  disk.blocked=true;
  await assert.rejects(log.commit(ticket,a),/Could not save/);
  assert.equal(disk.raw,original);
  assert.equal(log.raw,original);
  disk.blocked=false;
  const [receipt,retry]=await Promise.all([log.commit(ticket,a),log.commit(ticket,structuredClone(a))]);
  assert.deepEqual(receipt,retry);
  assert.equal(receipt.delta,expected);
  const after=log.snapshot.player;
  assert.equal(after.rev,before.rev+1);
  assert.equal(after.credits-before.credits,expected);
  assert.equal(before.markets[station].credits-after.markets[station].credits,expected);
  assert.equal(after.stats.flights,before.stats.flights+1);
  assert.equal(after.stats.salvage,before.stats.salvage+2);
  assert.equal(after.stats.missions,before.stats.missions+1);
  for(const k of ['vessel','capital','cargo','equipment','hangar','berth','station'])
    assert.deepEqual(before[k],after[k]);
  const saved=log.raw;
  const fresh=galacticLog(disk,null);
  await fresh.open(0);
  assert.equal(fresh.raw,saved);
  assert.deepEqual(await fresh.commit(ticket,a),receipt);
  await assert.rejects(fresh.commit(ticket,{...a,ticks:a.ticks+1}),/conflict/);
  await assert.rejects(fresh.commit(fresh.ticket,a),/launch/);
  assert.equal(disk.raw,saved);
  assert.equal(fresh.raw,saved);
  assert.equal(disk.writes-writes,1);
  report.settlements.push({hull,rev:after.rev,salvage:2,escort:true,delta:expected,
    interrupted:1,concurrentRetry:1,reopenedRetry:1,conflicts:2,writes:1,journalSha256:hash(saved)});
}

for(const hull of Object.keys(designs)){
  const disk={raw:funded,writes:0,
    getItem(key){assert.equal(key,SLOT);return this.raw;},
    setItem(key,value){
      assert.equal(key,SLOT);
      if(this.blocked)throw Error('Interrupted');
      this.raw=value;
      this.writes++;
    }};
  const log=galacticLog(disk,null);
  await log.open(0);
  await log.commit(log.ticket,{type:'capitalBuy',id:hull});
  await log.commit(log.ticket,{type:'capitalFit',id:'turret'});
  const career=log.snapshot.player,prior=log.raw;
  for(const side of [-1,0,1]){
    const name=side<0?'manual-left':side>0?'manual-right':'manual-centre';
    const {summary}=experiment(career,{name,input:manual(side),manual:true},report.launches);
    assert.equal(summary.outcome,'won',name+' '+hull);
    assert(side?Math.sign(summary.entry.angleDeg)===-side&&Math.abs(summary.entry.angleDeg)>20:
      Math.abs(summary.entry.angleDeg)<3);
  }
  for(const [name,packet] of [['clean',{}],['mouse12px',{dx:.024}],['axis4pct',{yaw:.04}]]){
    const {summary}=experiment(career,{name,input:guidance(packet)},report.launches);
    if(before&&name!=='clean'){
      assert.equal(summary.dropTick,241);
      assert.equal(summary.outcome,'lost');
    }else{
      assert.equal(summary.outcome,'won',name+' '+hull);
      assert.equal(summary.dropTick,undefined);
    }
  }

  // A fast traversal is rejected, then an L request after the miss must
  // bring the pilot around and cross a second time in the admitted direction.
  const hot={name:'overspeed-retry',input:manual(0,'overspeed'),retry:true};
  assert.equal(experiment(career,hot,report.launches).summary.outcome,'won');
  // The old program did not have a precision throttle. Replay the boosted
  // approach with the new limiter selected from rest after the same turn.
  if(!before){
    const slow={name:'limited',input:manual(0,'precision'),manual:true};
    const {summary}=experiment(career,slow,report.precision);
    assert.equal(summary.outcome,'won');
    assert(summary.entry.closing<=100&&summary.entry.closing>99);
  }

  // Start at rest every time. Angles measured from the outward normal
  // towards positive X place negative approaches on Dawn Ark's side.
  for(const deg of [-155,-120,-100,-90,-70,-25,0,25,70,90,100,120,155,180]){
    const a=radians(deg),offset=[1800*Math.sin(a),0,-1800*Math.cos(a)];
    const name='bearing '+deg;
    const {summary}=experiment(career,{name,fixture:{offset},input:b=>b.tick===360?request():{}},
      report.syntheticApproaches);
    if(!before)assert.equal(summary.outcome,'won',hull+' '+name+' '+summary.reason);
  }

  // Attack one admission rule per one-step case. The lip tests straddle
  // the swept hull envelope by 2 cm. The final case runs into a solid pier.
  const lip=275-radius(hull);
  const shallow=radians(60);
  const normal={offset:[0,0,-.2],velocity:[0,0,100]};
  const probes=[
    ['unarmed',{cleared:false}],
    ['early',{tick:118}],
    ['no-crossing',{offset:[0,0,-.1],velocity:[0,0,0]}],
    ['outbound',{offset:[0,0,.2],velocity:[0,0,-100],attitude:out}],
    ['too-fast',{velocity:[0,0,220]}],
    ['lateral',{attitude:[0,Math.cos(shallow/2),0,Math.sin(shallow/2)],
      velocity:[-100*Math.sin(shallow),0,100*Math.cos(shallow)]}],
    ['outside-lip',{offset:[lip+.02,0,-.2]}],
    ['inside-lip',{offset:[lip-.02,0,-.2]},'won'],
    ['aligned',{tick:119},'won'],
    ['solid-pier',{offset:[325,0,-300]},'lost',480],
  ];
  for(const [name,caseData,outcome='flying',limit=1] of probes){
    const feedback={unarmed:'clearance',early:'clearance',outbound:'direction',
      'too-fast':'speed',lateral:'angle','outside-lip':'alignment'}[name];
    const probe={name,limit,fixture:{...normal,...caseData},input:idle,feedback};
    const {summary}=experiment(career,probe,report.probes);
    assert.equal(summary.outcome,outcome,hull+' '+name);
    if(outcome==='lost')assert.match(summary.reason,/Hull collision/);
  }
  const {action}=experiment(career,{name:'paid-escort',paid:true,input:escort},report.launches);
  assert.equal(log.raw,prior);
  assert.equal(disk.raw,prior);
  assert.equal(JSON.stringify(log.snapshot),prior);
  await settle(disk,log,hull,action);
}
const routes=[...report.launches,...report.syntheticApproaches];
report.totals={
  launches:report.launches.length,manual:report.launches.filter(c=>c.test.startsWith('manual-')).length,
  syntheticApproaches:report.syntheticApproaches.length,won:routes.filter(c=>c.outcome==='won').length,
  failed:routes.filter(c=>c.outcome!=='won').length,probes:report.probes.length,
  precision:report.precision.length,replays:routes.length+report.probes.length+report.precision.length,
  ticks:[...routes,...report.probes,...report.precision].reduce((n,c)=>n+c.ticks,0),
  paid:report.settlements.reduce((n,c)=>n+c.delta,0),
};
assert.equal(report.totals.failed,before?15:0);
assert.equal(report.totals.paid,38700);
report.traceSha256=runHash.digest('hex');
console.log(JSON.stringify(report,null,2));
