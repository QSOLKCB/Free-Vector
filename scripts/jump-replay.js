// SPDX-License-Identifier: Apache-2.0
// Replay the browser's menu and tick inputs against unbundled modules.
// No recorded pose, event or gate sample ever drives a simulation tick.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {restoreGalactic} from '../src/galactic-log.js';
import {execute,command} from '../src/pilot-log.js';
import {createGame,step} from '../src/sim.js';
import {jumpDesk} from '../src/jump-ledger.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';

const file=name=>readFileSync(join(process.argv[2],name+'.json'),'utf8');
const report=JSON.parse(file('voyage'));
const hash=s=>new Bun.CryptoHasher('sha256').update(s).digest('hex');
const source=readFileSync(new URL('../evidence/fv-006d-hf1/voyage/surface.json',import.meta.url),'utf8');
assert.equal(report.source,hash(source));
const log=await restoreGalactic(source);
const survey='survey:v1/lyra/beacon';

function vector(a,b,eps=1e-7){
  assert.equal(a.length,b.length);
  assert.ok(a.every((v,i)=>Math.abs(v-b[i])<=eps),'Deviation in '+a+' vs '+b);
}
function fly(name,player,to,jump=false){
  const leg=report.legs[name],site=name==='outbound'?survey:null;
  assert.deepEqual([leg.name,leg.to,leg.site,leg.assisted],[name,to,site,jump]);
  const game=jump?createPassage(player,{to,site,assist:true,difficulty:'peaceful'}):
    createGame(player.seed,'career',{player,to,ascension:true,density:'peaceful'});
  const held=new Set();
  let at=0,fix=0;
  while(true){
    const {tick,status}=game,ship=jump?game.player:game;
    assert.ok(tick<=30000);
    while(leg.inputs[at]?.[0]===tick){
      const [,key,down]=leg.inputs[at++];
      assert.ok(!jump&&['KeyW','ShiftLeft'].includes(key)&&held.has(key)===!down);
      if(down)held.add(key);else held.delete(key);
    }
    if(leg.route[fix]?.tick===tick){
      const point=leg.route[fix++];
      assert.equal(point.status,status);
      assert.equal(point.phase,jump?game.phase:game.orbit.domain);
      assert.equal(point.system,jump?game.system:'reach');
      assert.deepEqual(point.discoveries,jump?game.discoveries:[]);
      vector(point.pos,ship.pos);
      vector(point.q,ship.q,1e-10);
      vector([point.speed],[ship.speed],1e-8);
    }
    if(status!=='flying')break;
    if(jump)passageTick(game,{});
    else step(game,{throttle:Number(held.has('KeyW')),boost:held.has('ShiftLeft')});
  }
  assert.equal(game.status,'won');
  assert.equal(game.tick,leg.last.tick);
  assert.equal(at,leg.inputs.length);
  assert.equal(fix,leg.route.length);
  assert.equal(held.size,0);
  const action=jump?{type:'jumpFlight',rev:player.rev,receipt:passageReceipt(game)}:game.career.action;
  return action;
}

const itinerary=[
  p=>fly('climb',p,'cinderEast'),
  ()=>({type:'buy',good:'alloys',qty:1}),
  ()=>({type:'jumpCharter'}),
  p=>({type:'jumpBook',id:jumpDesk(p,'lyra').offers.find(o=>o.kind==='courier').id}),
  p=>fly('outbound',p,'lyra',true),
  ()=>({type:'jumpSell',good:'alloys',qty:1}),
  p=>fly('return',p,'reach',true),
  p=>fly('descent',p,'pad')
];
assert.equal(report.receipts.length,itinerary.length);
for(const [i,order] of itinerary.entries()){
  const row=report.receipts[i], a=command(order(log.player));
  // JSON canonicalises signed zero just as the game's journal does. Settle
  // only the source-generated order, never a browser-provided receipt.
  const {player,receipt}=execute(log,a);
  assert.equal(JSON.stringify(receipt),JSON.stringify(row.entry),'Receipt mismatch at '+i);
  const j=player.jump,market=j?.markets[j.system]??player.markets[player.station];
  assert.deepEqual([player.rev,player.credits,player.station,player.berth??null,player.vessel,player.cargo,
    j?.system??'reach',market.stock.alloys,market.credits,j?.discoveries??[],j?.contract??null,j?.transit??[]],
    [row.revision,row.credits,row.station,row.berth,row.vessel,row.cargo,
      row.system,row.alloys,row.treasury,row.discoveries,row.contract,row.transit]);
  log.entries.push(receipt);
  log.player=player;
  const raw=JSON.stringify(log);
  assert.equal(hash(raw),row.sha256);
  const save={0:'climb',5:'abroad',6:'return',7:'home'}[i];
  if(save){
    assert.equal(hash(file(save)),hash(raw));
    assert.equal(report.journals[save],hash(raw));
    assert.equal(JSON.stringify(await restoreGalactic(file(save))),raw);
  }
}
