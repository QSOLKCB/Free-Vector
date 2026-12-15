// SPDX-License-Identifier: Apache-2.0
// Source-only CPU diagnostics. Never imported by the game or the packaged FPS trial.
import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { cpus, platform, release, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const seed=49619;
const digest=data=>new Bun.CryptoHasher('sha256').update(data).digest('hex');
const flights={sunrise:1680,destruction:1080,campaign:2977,combat:1200,jump:2350};
const cases=[...Object.keys(flights),'terrain','controller','ledger','presentation'];

// Classify the nearest recognised sampled stack frame. Attribute native leaves
// to callers where possible. A sample is never counted in two buckets.
function group(file,name){
  if(/^(segmentHit|firstContact|shipsContact|contactCandidate|separation|boxSweep|sweep)$/.test(name))return 'collision';
  if(/^(advanceBolts|pulses|fire|fixedGuns|traverse|solution|impact)$/.test(name))return 'weapons';
  if(/^(scan|autonomous|enemy|navigate)$/.test(name))return 'behaviour';
  if(file==='terrain.js')return 'terrain';
  if(file==='landscape.js')return 'streaming';
  if(file==='pilot-devices.js')return 'controller';
  if(file.startsWith('sovereign'))return 'campaign';
  if(file==='career.js'||file.includes('ledger'))return 'accounting';
  if(file.startsWith('capital')||file==='carrier.js')return 'fleet';
  if(file.startsWith('jump-')||file==='sim.js')return 'flight';
  if(file.startsWith('spectacle-'))return name==='event'?'event':'presentation';
}

export function summariseProfile({nodes,samples}){
  const byId=new Map(nodes.map(n=>[n.id,n])),parent=new Map();
  for(const n of nodes)for(const id of n.children??[])parent.set(id,n.id);
  const groups={collision:0,weapons:0,behaviour:0,terrain:0,streaming:0,controller:0,
    campaign:0,accounting:0,fleet:0,flight:0,event:0,presentation:0,other:0},leaves=new Map();
  assert.ok(samples?.length,'Empty Bun CPU profile');
  for(const id of samples){
    let bucket,leaf;
    for(let i=id,depth=0;i!=null&&!bucket;i=parent.get(i)){
      assert.ok(byId.has(i)&&++depth<=nodes.length,'Invalid sampled stack');
      const {functionName,url,lineNumber}=byId.get(i).callFrame;
      const file=basename(url);
      leaf??=(file||'native')+':'+(lineNumber+1)+' '+functionName;
      bucket=group(file,functionName);
    }
    bucket??='other';
    groups[bucket]=(groups[bucket]??0)+1;
    leaves.set(leaf,(leaves.get(leaf)??0)+1);
  }
  return {samples:samples.length,groups,top:[...leaves].sort((a,b)=>b[1]-a[1]).slice(0,30)};
}

async function worker(root){
  const load=path=>import(pathToFileURL(join(root,path+'.js')).href);
  const {createShowcase}=await load('src/showcase');
  const {createWorld}=await load('src/terrain');
  const {createLandscape}=await load('src/landscape');
  const {PilotReader}=await load('src/pilot-devices');
  const {newV3,transact}=await load('src/career');
  const {OPERATIONS}=await load('src/sovereign-story');
  const {spectacleLayer}=await load('src/spectacle-layer');
  const T=await load('vendor/three/three.module.min');
  const rows=[];
  function measure(id,run){
    const cpu=process.cpuUsage(),t=performance.now();
    const result=run();
    const wallMs=performance.now()-t,{user,system}=process.cpuUsage(cpu);
    // Endpoint checks and serialization are outside this workload's interval.
    const {receipt,state}=result;
    rows.push({id,wallMs,userMs:user/1000,systemMs:system/1000,receipt,sha256:digest(JSON.stringify(state))});
  }
  for(const [id,ticks] of Object.entries(flights))measure(id,()=>{
    const flight=createShowcase(id,seed),g=flight.state;
    for(let i=0;i<ticks&&!flight.done;i++)flight.step();
    assert.ok(flight.done&&g.tick===ticks,'Short or divergent '+id);
    if(id==='destruction')assert.equal(g.combatStats.fired,608);
    return {receipt:{ticks,status:(flight.sortie??g).status,fired:g.combatStats?.fired},state:flight.sortie??g};
  });
  measure('terrain',()=>{
    const scene=new T.Scene(),camera=new T.PerspectiveCamera();
    scene.fog=new T.FogExp2(0x302040,.0001);
    const land=createLandscape(scene,createWorld(seed));
    for(let n=0;n<240;n++){
      camera.position.set(100+n*28,400,200);
      land.update(camera,'high',n/60,[1680,0,0]);
    }
    const {builds,chunks,disposed,cache}=land.stats();
    land.dispose();
    assert.ok(builds>chunks&&disposed>0);
    return {receipt:{draws:240,builds,chunks,disposed},state:cache};
  });
  measure('controller',()=>{
    const reader=new PilotReader(),pad={id:'synthetic',index:0,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
    let armed=0,edges=0,yaw=0;
    for(let i=0;i<12000;i++){
      pad.axes[0]=i%100<2?0:i%2?.82:-.4;
      pad.buttons[0].pressed=i%100===5;
      const poll=reader.sample(i%100?[pad]:[],'flight',i*1000/120);
      if(poll.armed)armed++;
      if(poll.pressed.has('fire'))edges++;
      yaw+=poll.axes.yaw??0;
    }
    assert.equal(edges,120);
    return {receipt:{samples:12000,armed,edges},state:yaw};
  });
  measure('ledger',()=>{
    let player=newV3(seed);
    function commit(action){
      const result=transact(player,action);
      assert.ok(result.ok,result.text);
      player=result.player;
    }
    commit({type:'campaignStart',rev:0});
    commit({type:'campaignAccept',op:OPERATIONS[0].id,rev:1});
    for(let i=0;i<200;i++){
      commit({type:'buy',good:'water',qty:1});
      commit({type:'sell',good:'water',qty:1});
    }
    assert.equal(player.rev,402);
    assert.equal(player.credits,1900);
    return {receipt:{commands:player.rev,credits:player.credits},state:player};
  });
  // Feed the production observer all events. Compute transforms but submit
  // no GL commands. The same combat flight also runs above without this work.
  measure('presentation',()=>{
    const f=createShowcase('combat',seed),g=f.state,scene=new T.Scene(),glow=new T.Texture();
    const eye=new T.PerspectiveCamera(65,16/9,.1,60000),opts={quality:'high'};
    const renderer={shadowMap:{},info:{render:{calls:0,triangles:0}},render:s=>s.updateMatrixWorld()};
    const deck=spectacleLayer(scene,renderer,glow,f.kind,new T.DirectionalLight(),new T.HemisphereLight());
    let events=0,draws=0;
    for(let i=0;i<flights.combat&&!f.done;i++){
      f.step();
      for(const e of g.events){deck.event(e,g.tick,g,opts);events++;}
      if(g.tick%2)continue;
      eye.quaternion.fromArray(g.player.q);
      eye.position.fromArray(g.player.pos);
      eye.updateMatrixWorld();
      deck.draw(g,eye,opts,g.tick/120);
      draws++;
    }
    deck.dispose();
    glow.dispose();
    assert.ok(f.done&&events===155&&draws===600);
    return {receipt:{events,draws},state:g};
  });
  assert.equal(rows.at(-1).sha256,rows.find(r=>r.id==='combat').sha256,'Observer drift');
  return rows;
}

function identity(root){
  const git=(...args)=>{
    const r=Bun.spawnSync(['git','-C',root,...args]);
    assert.equal(r.exitCode,0,r.stderr.toString());
    return r.stdout.toString().trim();
  };
  assert.equal(git('status','--porcelain','--','src','vendor'),'','Commit source and vendor changes first');
  return {commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}')};
}

export function order(repeats,both){
  assert.ok(Number.isInteger(repeats)&&repeats>0&&repeats<=10,'Choose 1 to 10 repeats');
  const trial=[];
  for(let i=0;i<repeats;i++)for(const sampled of [false,true]){
    const names=both?['reference','candidate']:['candidate'];
    if((i+Number(sampled))%2)names.reverse();
    for(const arm of names)trial.push({round:i+1,arm,sampled});
  }
  return trial;
}

export function workRecord(rows){
  assert.deepEqual(rows.map(r=>r.id),cases,'Missing, reordered or duplicate work');
  return rows.map(({id,receipt,sha256})=>({id,receipt,sha256}));
}

function median(values){
  const sorted=values.slice().sort((a,b)=>a-b),n=sorted.length;
  return (sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2;
}
function compare(roots,trials){
  return Object.fromEntries(Object.keys(roots).map(arm=>{
    const rows=trials.filter(t=>t.arm===arm);
    const mode=sampled=>rows.filter(t=>t.sampled===sampled);
    const total=sampled=>median(mode(sampled).map(t=>t.rows.reduce((n,r)=>n+r.wallMs,0)));
    const byCase=Object.fromEntries(cases.map((id,i)=>[id,median(mode(false).map(t=>t.rows[i].wallMs))]));
    return [arm,{medianWallMs:byCase,medianTotalMs:total(false),medianProfiledTotalMs:total(true),
      sampledRatio:total(true)/total(false)}];
  }));
}

function main(args){
  const roots={candidate:resolve(import.meta.dir,'..')};
  let repeats=3;
  while(args.length){
    const key=args.shift();
    if(key==='--reference')roots.reference=resolve(args.shift());
    else if(key==='--repeats')repeats=Number(args.shift());
    else throw Error('Usage: bun scripts/observatory-cpu.js [--reference ../nine-baseline] [--repeats 3]');
  }
  const plan=order(repeats,!!roots.reference);
  const sources=()=>Object.fromEntries(Object.entries(roots).map(([arm,path])=>[arm,identity(path)]));
  const report={schema:'FV-009-cpu-1',status:'INCOMPLETE',seed,
    runnerSHA256:digest(readFileSync(import.meta.path)),bun:Bun.version,os:[platform(),release()],
    cpu:cpus()[0]?.model??'UNAVAILABLE',arch:process.arch,quality:'high',profileIntervalUs:1000,
    cadence:'120 Hz fixed steps, unpaced. No GPU or audio backend.',plan,trials:[]};
  const dir=mkdtempSync(join(tmpdir(),'fv-cpu-'));
  let expected;
  try{
    report.source=sources();
    for(const task of plan){
      const row={...task,status:'INCOMPLETE'};
      report.trials.push(row);
      const name=task.arm+task.round+'.cpuprofile';
      const flags=task.sampled?['--cpu-prof','--cpu-prof-interval=1000','--cpu-prof-dir='+dir,'--cpu-prof-name='+name]:[];
      const r=Bun.spawnSync([process.execPath,...flags,import.meta.path,'--worker',roots[task.arm]]);
      row.exit=r.exitCode;
      assert.equal(r.exitCode,0,r.stderr.toString());
      row.rows=JSON.parse(r.stdout.toString());
      if(task.sampled)row.profile=summariseProfile(JSON.parse(readFileSync(join(dir,name),'utf8')));
      const observed=workRecord(row.rows);
      expected??=observed;
      assert.deepEqual(observed,expected,'Different workload outcome');
      row.status='PASS';
    }
    assert.deepEqual(sources(),report.source,'Source changed during comparison');
    report.summary=compare(roots,report.trials);
    report.status='PASS';
  }catch(e){
    report.status='FAIL';
    report.error=e.message;
    process.exitCode=1;
  }finally{
    rmSync(dir,{recursive:true,force:true});
    console.log(JSON.stringify(report,null,2));
  }
}

if(import.meta.main){
  if(process.argv[2]==='--worker')console.log(JSON.stringify(await worker(process.argv[3])));
  else main(process.argv.slice(2));
}
