// SPDX-License-Identifier: Apache-2.0
// Fly each branch from one archival pilot. A replay consumes only menu commands,
// key changes and flight settings. Saved balances, positions and objective
// events are comparisons, never the inputs to the next leg.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {galacticLog} from '../src/galactic-log.js';
import {createGame,step,HZ} from '../src/sim.js';
import {industryDesk} from '../src/industry.js';
import {netWorth} from '../src/career.js';
import {jumpDesk} from '../src/jump-ledger.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';
import {OPERATIONS} from '../src/sovereign-story.js';
import {campaignStatus} from '../src/sovereignty.js';
import {createSortie,sortieTick,sortieProof} from '../src/sovereign-flight.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const sha=raw=>new Bun.CryptoHasher('sha256').update(raw).digest('hex');
const json=obj=>JSON.stringify(obj)+'\n';
const source='evidence/fv-006d/studies/return/surface.json';
const controls='evidence/fv-006d/voyage/voyage.json';
const read=name=>readFileSync(join(root,name),'utf8');
const start=read(source),drill=read(controls);
assert.equal(sha(start),'8681138bd9553bb45e235982e036680da36b2d0c7c026ccf1fa58f72aa0060a9');
assert.equal(sha(drill),'e915731b0e23d6f91bac284d08848d7ee7b8570b3a086671467a4e563492fd58');
const lessons=JSON.parse(JSON.stringify(JSON.parse(drill).legs));  // journal format erases signed zero
const flightControls=['orbital','surface'].map(k=>({site:lessons[k].siteId,edges:lessons[k].inputs}));
const initial=JSON.parse(start).player;
const branches=['mutual','office','bond'];
const opId=n=>'cs'+String(n).padStart(2,'0');
const keys={KeyW:'throttle',KeyI:'scan',KeyK:'mine',KeyO:'collect',KeyU:'brake',ShiftLeft:'boost'};
const position=g=>({tick:g.tick,domain:g.orbit.domain,pos:g.pos.slice()});

// Fixed local key tapes. Free climbs and returns stay on the launch bearing,
// while both mining legs consume the original browser's exact mouse deltas.
function localFlight(player,{to,edges,site}){
  const g=createGame(player.seed,'career',{player,to,density:'peaceful',ascension:true,deposit:site});
  const held={},events=[position(g)];
  let at=0;
  while(g.status==='flying'){
    assert.ok(g.tick<30000,'surface or orbital leg exceeded its tick budget');
    let dx=0,dy=0;
    while(edges[at]?.[0]===g.tick){
      const [,key,x,y]=edges[at++];
      if(key==='mouse'){
        assert.ok([x,y].every(v=>Number.isInteger(v)&&Math.abs(v)<=160));
        dx+=x;
        dy-=y;
      }else{
        assert.ok(Object.hasOwn(keys,key)&&typeof x==='boolean'&&!!held[keys[key]]!==x);
        held[keys[key]]=x;
      }
    }
    step(g,{...held,throttle:+!!held.throttle,dx:dx*.002,dy:dy*.002});
    if(events.at(-1).domain!==g.orbit.domain||g.status!=='flying')events.push(position(g));
  }
  // The two releases can arrive on the extraction tick, before menus open.
  while(edges[at]?.[0]===g.tick){
    const [,key,down]=edges[at++];
    assert.ok(held[keys[key]]&&down===false);
    held[keys[key]]=false;
  }
  assert.equal(at,edges.length);
  assert.equal(g.status,'won');
  assert.equal(g.career.action.to,to);
  return {action:g.career.action,ticks:g.tick,events};
}

function crossing(player,{to,site}){
  const game=createPassage(player,{to,site,assist:true,difficulty:'peaceful'}),events=[];
  while(game.status==='flying'){
    assert.ok(game.tick<30000,'jump leg exceeded its tick budget');
    passageTick(game,{});
    events.push(...game.events);
  }
  assert.equal(game.status,'won');
  return {action:{type:'jumpFlight',rev:player.rev,receipt:passageReceipt(game)},ticks:game.tick,events};
}

function flyOperation(player,{op,options,held,attempt}){
  const status=campaignStatus(player);
  assert.ok(status.accepted&&!status.block&&status.op.id===op,'not at the dispatch berth for '+op);
  const s=createSortie(player,status.op,options);
  while(s.status==='flying'){
    assert.ok(s.tick<21600,op+' sortie exceeded its tick budget');
    sortieTick(s,held);
  }
  const result={ticks:s.tick,events:s.events};
  if(attempt==='overrun'){
    assert.equal(s.status,'lost',op+' should lose its first attempt');
    return {...result,failure:s.reason};
  }
  assert.equal(s.status,'won',op+' · '+s.reason);
  return {...result,action:{type:'campaignFlight',op,rev:player.rev,proof:sortieProof(s)}};
}

function balance(p){
  const c=p.sovereignty;
  return {revision:p.rev,credits:p.credits,system:p.jump?.system??'reach',
    berth:p.jump?.deployment?.mooring??p.station,vessel:p.capital?.active??p.vessel,
    paid:c?.paid??0,fund:c?.fund??null};
}

// Local settlement uses the same atomic journal as the port. Every successful
// request is retried with its ORIGINAL ticket and must return the same receipt.
async function voyage(branch,tape){
  let log=galacticLog(null,null),completed=null,firstDecision=null,ticks=0;
  await log.restore(start);
  assert.equal(log.raw,start);
  const rows=[],player=()=>log.snapshot.player;
  async function run(request){
    const input=tape?tape[rows.length].input:request;
    assert.deepEqual(input,request,'unexpected input at '+rows.length);
    const ticket=log.ticket,p=player(),before=log.raw;
    const outcome=input.kind==='flight'?localFlight(p,input):
      input.kind==='jump'?crossing(p,input):
      input.kind==='sortie'?flyOperation(p,input):
      input.kind==='order'?{action:input.action}:{};
    let entry=null;
    if(input.kind==='archive'){
      assert.equal(p.sovereignty.ending,branch);
      completed=before;
      // New independent slot, replay through the public importer.
      log=galacticLog(null,null);
      await log.restore(completed);
      assert.equal(log.raw,completed);
    }else if(input.attempt==='overrun'){
      assert.ok(outcome.failure&&!outcome.action);
      assert.equal(JSON.stringify(log.snapshot),before);
      // A closed window must reopen with the job still accepted.
      log=galacticLog(null,null);
      await log.restore(before);
      assert.equal(log.raw,before);
      assert.ok(campaignStatus(player()).accepted);
    }else{
      const action=outcome.action;
      entry=await log.commit(ticket,action);
      const checkpoint=log.raw;
      assert.deepEqual(await log.commit(ticket,action),entry);
      if(action.type==='campaignDecide'){
        const choice=action.op+'-'+(branch==='office'?'bond':'office');
        await assert.rejects(log.commit(ticket,{...action,choice}),/conflict/i);
      }
      assert.equal(log.raw,checkpoint);
      assert.equal(entry.delta,player().credits-p.credits);
      if(action.type.startsWith('campaign')){
        const {sovereignty:old,credits:was,rev:oldRev,...prior}=p;
        const {sovereignty:state,credits:is,rev,...now}=player();
        const expected={...prior,stats:{...p.stats,earned:p.stats.earned+entry.delta},peakWorth:Math.max(p.peakWorth,netWorth(player()))};
        assert.deepEqual(now,expected,'campaign touched sandbox custody at '+rev);
        assert.equal(state.paid+state.fund,12000);
        assert.equal(state.paid-(old?.paid??0),is-was);
      }
    }
    ticks+=outcome.ticks??0;
    const row={input,ticks:outcome.ticks??0,events:outcome.events??[],failure:outcome.failure??null,
      entry,after:balance(player()),sha256:sha(log.raw)};
    // JSON numbers encode -0 as 0, exactly as the portable journal does.
    if(tape)assert.equal(json(row),json(tape[rows.length]),'replay drift at '+rows.length);
    rows.push(row);
  }
  const order=(type,args={})=>run({kind:'order',action:{type,...args}});
  const campaign=(type,args={})=>order(type,{rev:player().rev,...args});
  const cruise=(to)=>run({kind:'flight',to,site:null,edges:[[0,'KeyW',true],[0,'ShiftLeft',true]]});
  const jump=(to,signal)=>run({kind:'jump',to,site:'survey:v1/'+to+'/'+signal});
  const book=(to,kind)=>order('jumpBook',{id:jumpDesk(player(),to).offers.find(o=>o.kind===kind).id});
  const mine=i=>run({kind:'flight',to:i?'pad':'cinderEast',...flightControls[i]});
  async function op(n){
    const op=opId(n);
    assert.equal(OPERATIONS[n-1].id,op);
    await campaign('campaignAccept',{op});
    if(n===1){
      await campaign('campaignDecline',{op});
      await campaign('campaignAccept',{op});
      await run({kind:'sortie',op,attempt:'overrun',options:{peaceful:true,wing:false,assist:false},held:{boost:true}});
    }
    const options={peaceful:branch==='office',wing:branch!=='office',assist:true};
    await run({kind:'sortie',op,attempt:'extract',options,held:{}});
    assert.equal(player().sovereignty.receipts.length,n);
    if(n===3)firstDecision=log.raw;
    if(n%3===0){
      const choice=OPERATIONS[n-1].choices.find(c=>c.faction===branch).id;
      await campaign('campaignDecide',{op,choice});
    }
  }

  await campaign('campaignStart');
  await op(1);
  await cruise('cinderEast');
  await op(2);
  await op(3);
  await cruise('pad');
  await op(4);
  await order('industry');
  for(const id of ['cutter','analyser','collector'])await order('equip',{id});
  await mine(0);
  await op(5);
  const pledge=industryDesk(player()).offers.find(o=>o.good==='steel');
  await order('pledge',{id:pledge.id});
  for(let i=0;i<4;i++)await order('process',{good:'steel'});
  await order('shift');
  for(const {id} of industryDesk(player()).jobs)await order('collect',{id});
  await order('fulfil',{id:pledge.id});
  await order('process',{good:'truss'});
  await order('shift');
  await order('shift');
  await order('collect',{id:industryDesk(player()).jobs[0].id});
  await order('deliver',{good:'truss',qty:1});
  await order('buyShip',{id:'excavator'});
  await order('equip',{id:'analyser'});
  await order('equip',{id:'collector'});
  await mine(1);
  await cruise('cinderEast');
  await op(6);

  await order('buy',{good:'alloys',qty:1});
  await order('jumpCharter');
  await book('lyra','courier');
  await jump('lyra','distress');
  await op(7);
  await order('jumpSell',{good:'alloys',qty:1});
  await order('jumpExport',{good:'steel',qty:1});
  await op(8);
  await book('veil','freight');
  await jump('veil','wreck');
  await op(9);
  await op(10);
  await jump('lyra','waypoint');
  await op(11);
  await jump('reach','beacon');
  await op(12);

  // Only the cooperative route takes the captain's own Shrike out of storage.
  // The other two keep their capital ship moored throughout.
  if(branch==='mutual')await order('capitalBoard',{id:player().capital.ships[0].id});
  for(const n of [13,14,15])await op(n);
  if(branch==='mutual')await order('capitalBoard',{id:player().vessel});
  for(const n of [16,17,18])await op(n);

  await run({kind:'archive'});
  const closed=JSON.stringify(player().sovereignty);
  await cruise('pad');
  await order('buy',{good:'fuel',qty:1});
  assert.equal(JSON.stringify(player().sovereignty),closed,'closed campaign changed after ordinary commerce');
  assert.equal(player().station,'pad');
  assert.equal(player().industry.mined.iron,12);
  assert.equal(player().jump.arrivals,4);
  assert.equal(player().capital.active,null);
  assert.equal(player().capital.ships[0].station,'cinderEast');
  const finished=galacticLog(null,null);
  await finished.restore(log.raw);
  assert.equal(finished.raw,log.raw);
  if(tape)assert.equal(tape.length,rows.length);
  const saved=JSON.parse(completed).player;
  const replay=json({format:'fv-007.route.v1',branch,rows});
  const summary={ending:saved.sovereignty.ending,completedSha256:sha(completed),
    completedRevision:saved.rev,completedCredits:saved.credits,finalSha256:sha(log.raw),
    finalRevision:player().rev,finalCredits:player().credits,simulationTicks:ticks,
    campaignTicks:rows.filter(r=>r.input.kind==='sortie').reduce((n,r)=>n+r.ticks,0),
    controlsSha256:sha(replay),orders:rows.filter(r=>r.entry).length,awards:saved.sovereignty.paid};
  return {replay,completed,summary,firstDecision};
}

const usage='bun scripts/sovereign-voyage.js (--out|--check) DIR';
const [, , mode, folder,...extra]=process.argv;
assert.ok((mode==='--out'||mode==='--check')&&folder&&!extra.length,usage);
const check=mode==='--check';
if(!check)mkdirSync(folder,{recursive:true});
const file=name=>join(folder,name+'.json');
function publish(name,raw){
  if(check)assert.equal(sha(readFileSync(file(name))),sha(raw),'digest mismatch for '+name);
  else writeFileSync(file(name),raw,{flag:'wx'});
}
const index={format:'fv-007.voyage.v1',hz:HZ,
  source:{path:source,sha256:sha(start),revision:initial.rev,credits:initial.credits},
  mining:{path:controls,sha256:sha(drill)},endings:{}};
const measurements={format:'fv-007.automated-timing.v1',bun:Bun.version,
  scope:'Elapsed milliseconds for each automated Bun run including save restoration and duplicate checks. No rendering or human playtime.',ms:{}};
for(const branch of branches){
  const then=performance.now();
  const tape=check?JSON.parse(readFileSync(file(branch),'utf8')).rows:null;
  const {completed,replay,summary,firstDecision}=await voyage(branch,tape);
  if(branch==='mutual'){
    publish('first-decision',firstDecision);
    index.firstDecisionSha256=sha(firstDecision);
  }
  const ms=Math.round(performance.now()-then);
  index.endings[branch]=summary;
  measurements.ms[branch]=ms;
  publish(branch+'-pilot',completed);
  publish(branch,replay);
  console.log('PASS',branch,summary.simulationTicks,'simulation ticks',ms,'elapsed ms',summary.completedSha256);
}
publish('index',JSON.stringify(index,null,2)+'\n');
if(!check)publish('timings',JSON.stringify(measurements,null,2)+'\n');
