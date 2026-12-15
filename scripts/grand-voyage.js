// SPDX-License-Identifier: Apache-2.0
// Two independent continuations of the same public, fully replayed pilot.
// Control changes are indexed by the number of ticks already completed.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {galacticLog} from '../src/galactic-log.js';
import {offers} from '../src/career.js';
import {industryDesk} from '../src/industry.js';
import {jumpDesk} from '../src/jump-ledger.js';
import {createGame,step,HZ} from '../src/sim.js';
import {createBattle,battleTick,battleOrder} from '../src/capital.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';

const json=value=>JSON.stringify(value)+'\n';
const hasher=()=>new Bun.CryptoHasher('sha256');
const sha=raw=>hasher().update(raw).digest('hex');
const pilot='evidence/fv-006d/studies/return/surface.json';
const mining='evidence/fv-006d/voyage/voyage.json';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const start=read(pilot),drill=read(mining);
assert.equal(sha(start),'8681138bd9553bb45e235982e036680da36b2d0c7c026ccf1fa58f72aa0060a9');
assert.equal(sha(drill),'e915731b0e23d6f91bac284d08848d7ee7b8570b3a086671467a4e563492fd58');
const sources={[pilot]:sha(start),[mining]:sha(drill)};
// JSON journals encode signed zero as zero. Reuse only the pin and inputs.
const tapes=JSON.parse(json(JSON.parse(drill).legs));
const keys={KeyW:'throttle',ShiftLeft:'boost',KeyI:'scan',KeyK:'mine',KeyO:'collect',KeyU:'brake'};

function localControls(edges){
  let next=0;
  const held={};
  return {
    tick(t){
      let dx=0,dy=0;
      while(edges[next]?.[0]===t){
        const [,key,x,y]=edges[next++];
        if(key==='mouse'){
          assert([x,y].every(v=>Number.isInteger(v)&&Math.abs(v)<=160));
          dx+=x;
          dy-=y;
        }else{
          assert(Object.hasOwn(keys,key)&&typeof x==='boolean'&&!!held[keys[key]]!==x);
          held[keys[key]]=x;
        }
      }
      return {...held,throttle:Number(!!held.throttle),dx:dx*.002,dy:dy*.002};
    },
    finish(t){
      // The browser released held controls on the extraction tick.
      for(const [tick,key,down] of edges.slice(next)){
        assert(tick===t&&held[keys[key]]&&down===false);
        held[keys[key]]=false;
      }
    }
  };
}

// Digest each actual tick input and a projection of flight state. Settlement
// evidence is separate and includes the hash of the entire portable journal.
function fly(game,controls,advance,observe){
  const trace=hasher();
  while(game.status==='flying'){
    assert(game.tick<30000,'Flight did not complete within its tick budget');
    const input=controls(game.tick),ship=game.player??game;
    const previous=ship.pos;
    advance(game,input);
    trace.update(json([game.tick,input,ship.pos,ship.q,ship.speed,ship.vel,ship.hp??game.combat.hull,
      game.orbit?.domain??game.phase??game.assist,game.status]));
    observe(previous);
  }
  assert.equal(game.status,'won',game.reason);
  return {ticks:game.tick,traceSha256:trace.digest('hex')};
}

function local(player,{options,edges}){
  const game=createGame(player.seed,'career',{...options,player});
  const controls=localControls(edges),events=[];
  const position=()=>({tick:game.tick,domain:game.orbit.domain,pos:game.pos.slice()});
  const launch=position();
  let domain=launch.domain,dock;
  const flight=fly(game,controls.tick,step,previous=>{
    if(domain!==game.orbit.domain){
      domain=game.orbit.domain;
      events.push({type:'domain',...position()});
    }
    for(const e of game.events)if(['discover','laneEnter','laneExit','assay','oreCut','oreCollect'].includes(e.type)){
      events.push({type:e.type,id:e.id,...position()});
    }
    if(game.status==='won'){
      const {id,pos,normal,radius}=game.career.dock;
      dock={...position(),previous,aperture:{id,pos,normal,radius}};
    }
  });
  controls.finish(game.tick);
  const action=game.career.action;
  assert.equal(action.to,options.to);
  if(options.deposit)assert.equal(action.mining.lots[0].id,options.deposit);
  return {action,flight:{...flight,launch,events,dock}};
}

function fleet(player,{options,orders,fireUntil}){
  const game=createBattle({...options,career:player}),commands=new Map(orders);
  let cleared=null;
  const flight=fly(game,t=>({fleet:commands.get(t),fire:t<fireUntil}),battleTick,()=>{
    if(game.cleared)cleared??=game.tick;
  });
  const action=battleOrder(game);
  assert(cleared&&cleared<game.tick);
  assert.equal(action.vessel,player.capital.active);
  assert.equal(action.dock,'slip/cinderEast');
  assert.equal(action.escort,options.scenario==='escort');
  assert.equal(game.log.filter(e=>e.type==='dock').length,1);
  return {action,flight:{...flight,cleared,events:game.log}};
}

function passage(player,{options,held}){
  const game=createPassage(player,options),events=[];
  const flight=fly(game,()=>held,passageTick,()=>events.push(...game.events));
  const receipt=passageReceipt(game);
  assert.deepEqual(events.filter(e=>['jump','arrive','dock'].includes(e.type)).map(e=>e.type),
    ['jump','arrive','dock']);
  assert.deepEqual(receipt.discoveries,options.site?[options.site]:[]);
  return {action:{type:'jumpFlight',rev:player.rev,receipt},flight:{...flight,events}};
}

function balance(p){
  return {rev:p.rev,day:p.day,credits:p.credits,system:p.jump?.system??'reach',
    world:p.jump?.deployment?null:p.world,station:p.jump?.deployment?.mooring??p.station,
    vessel:p.capital.active??p.vessel,cargo:p.cargo,hold:p.industry?.hold??{},fees:p.jump?.fees??0};
}
function ownership(p){
  const {vessel,hull,hp,equipment,ammo,cargo,hangar,locker,capital}=p;
  return {vessel,hull,hp,equipment,ammo,cargo,hangar,locker,capital,deployment:p.jump?.deployment??null};
}

async function replay(route,tape){
  let log=galacticLog(null,null);
  await log.restore(start);
  assert.equal(log.raw,start);
  const player=()=>log.snapshot.player;
  const opening=balance(player()),rows=[];
  let ticks=0;

  async function run(request){
    const ref=tape?.rows[rows.length];
    if(tape)assert.deepEqual(ref?.input,request,'Unexpected controls at '+rows.length);
    const input=ref?.input??request;
    const p=player(),ticket=log.ticket,before=log.raw;
    let flight=null,entry=null;
    if(input.kind==='restore'){
      log=galacticLog(null,null);
      await log.restore(before);
      assert.equal(log.raw,before);
    }else{
      const execution=input.kind==='order'?{action:input.action}:
        {local,fleet,passage}[input.kind](p,input);
      flight=execution.flight??null;
      if(flight)ticks+=flight.ticks;
      assert.equal(JSON.stringify(log.snapshot),before,'Flight mutated the docked captain');
      entry=await log.commit(ticket,execution.action);
      const saved=log.raw;
      assert.deepEqual(await log.commit(ticket,execution.action),entry);
      assert.equal(log.raw,saved,'Repeat settlement modified the checkpoint');
      assert.equal(entry.delta,player().credits-p.credits);
      assert.equal(player().rev,p.rev+1);
    }
    assert(!player().sovereignty,'Unrequested campaign activation');
    const row={input,flight,entry,after:balance(player()),sha256:sha(log.raw)};
    if(tape)assert(json(row)===json(ref),'Replay drift at '+rows.length);
    rows.push(row);
    return row;
  }

  const order=(type,args={})=>run({kind:'order',action:{type,...args}});
  const cruise=(to,t)=>run({kind:'local',options:{to,density:'peaceful',ascension:true,deposit:t?.siteId??null},
    edges:t?.inputs??[[0,'KeyW',true],[0,'ShiftLeft',true]]});
  const jump=(to,signal)=>run({kind:'passage',options:{
    to,site:signal?'survey:v1/'+to+'/'+signal:null,assist:true,difficulty:'peaceful'
  },held:{}});
  const board=id=>order('capitalBoard',{id});
  const heavy=player().capital.ships[0].id;
  const restore=()=>run({kind:'restore'});

  if(route==='voyage'){
    // Reach Observatory is a surface port on Cinder. The named stellar
    // system is selected only by the separate jump command.
    await cruise('reach');
    assert(player().discoveries.includes('western-shelf'));
    await cruise('pad');
    const job=offers(player()).find(o=>o.kind==='courier');
    await order('accept',{id:job.id});
    const arrival=await cruise(job.to);
    assert.equal(arrival.entry.action.proof,job.id);
    assert.equal(arrival.entry.delta,job.reward);
    await cruise('pad');

    await order('industry');
    for(const id of ['cutter','analyser','collector'])await order('equip',{id});
    await cruise('cinderEast',tapes.orbital);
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
    await cruise('pad',tapes.surface);
    assert.equal(player().industry.mined.iron,12);
    await cruise('cinderEast');
    for(const to of ['cinderWest','cinderEast']){
      const {flight}=await cruise(to);
      const lane=flight.events.filter(e=>e.type.startsWith('lane'));
      assert.deepEqual(lane.map(e=>e.type),['laneEnter','laneExit']);
      assert.equal(lane[0].id,lane[1].id);
    }

    await board(heavy);
    await run({kind:'fleet',options:{scenario:'escort',difficulty:'cadet'},fireUntil:740,
      orders:[[1,['wing','assistFleet']],[219,['subsystem']],[740,['salvage']],[3580,['dock']]]});
    await board(player().vessel);
    await order('buy',{good:'alloys',qty:1});
    await order('jumpCharter');
    const dispatch=jumpDesk(player(),'lyra').offers.find(o=>o.kind==='courier');
    await order('jumpBook',{id:dispatch.id});
    await jump('lyra','distress');
    assert.equal(player().jump.contract,null);
    assert.equal(player().cargo.alloys,1);
    await order('jumpSell',{good:'alloys',qty:1});
    await order('jumpExport',{good:'steel',qty:1});
    await restore();
    await jump('reach','beacon');
    await cruise('pad');
    await cruise('reach');
    assert.equal(player().station,'reach');
  }else{
    // Start afresh from the same historical checkpoint. No rewards or
    // equipment from the other route can fund this deployment.
    await cruise('cinderEast');
    await order('jumpCharter');
    const retained=ownership(player());
    await board(heavy);
    await jump('lyra');
    assert.deepEqual(player().jump.deployment,{vessel:heavy,home:'cinderEast',
      mooring:'lyraSpindle',regular:retained.vessel});
    assert.equal(player().capital.ships[0].station,'lyraSpindle');
    await restore();
    await jump('reach');
    await run({kind:'fleet',options:{scenario:'recovery',difficulty:'peaceful'},
      orders:[[0,['dock']]],fireUntil:0});
    await board(retained.vessel);
    assert.deepEqual(ownership(player()),retained);
  }
  await restore();
  if(tape)assert.equal(rows.length,tape.rows.length);
  const p=player();
  assert.equal(p.jump.arrivals,2);
  assert.equal(p.jump.deployment,null);
  assert.equal(p.capital.active,null);
  assert.equal(p.capital.ships[0].station,'cinderEast');
  const {mined,made,used,spent,lost}=p.industry??{};
  return {format:'fv-010.route.v1',route,sources,seed:p.seed,hz:HZ,ticks,opening,rows,
    discoveries:{local:p.discoveries,interstellar:p.jump.discoveries},ownership:ownership(p),
    industry:p.industry?{mined,made,used,spent,lost}:null};
}

const [mode,folder,...rest]=process.argv.slice(2);
assert(['--check','--out'].includes(mode)&&folder&&!rest.length,
  'bun scripts/grand-voyage.js (--out|--check) DIR');
const check=mode==='--check';
if(!check)mkdirSync(folder,{recursive:true});
const file=id=>join(folder,id+'.json');
const readSaved=id=>readFileSync(file(id),'utf8');
function publish(id,raw){
  if(check)assert.equal(raw,readSaved(id),id+' differs from recorded evidence');
  else writeFileSync(file(id),raw);
}
const routes={};
for(const id of ['voyage','deployment']){
  const route=await replay(id,check?JSON.parse(readSaved(id)):null);
  const raw=json(route),last=route.rows.at(-1);
  routes[id]={sha256:sha(raw),ticks:route.ticks,orders:last.after.rev-route.opening.rev,
    final:last.after,checkpointSha256:last.sha256};
  publish(id,raw);
}
const index=json({format:'fv-010.grand-voyage.v1',hz:HZ,sources,routes});
publish('index',index);
console.log(index.trim());
