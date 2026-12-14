// SPDX-License-Identifier: Apache-2.0
// One continuous, independent playthrough with live Frontier traffic. Only
// normal flight inputs, port orders and a fresh logbook on the first leg.
import {createGame,step} from '../src/sim.js';
import {pilotLog} from '../src/pilot-log.js';
import {levelOf,netWorth,repairCost} from '../src/career.js';

const log=pilotLog(null,null);
await log.open(49619);
const digest=x=>new Bun.CryptoHasher('sha256').update(JSON.stringify(x)).digest('hex');
const captain=()=>log.snapshot.player;
const order=action=>log.commit(log.ticket,action);
const legs=[];
for(const to of ['reach','outpost','pool','magma','yard','ruin','pad','reach','outpost',
  'pool','magma','yard','ruin','pad']){
  const from=captain().station;
  if(from==='pad')await order({type:'buy',good:'machinery',qty:3});
  const player=captain(),ticket=log.ticket;
  const g=createGame(player.seed,'career',{player,to});
  if(g.combat.density!=='frontier'||player.mission)throw Error('Expected unbooked Frontier flight');
  while(g.status==='flying'&&g.tick<20000)step(g,{throttle:1,boost:true,fire:true});
  if(g.status!=='won'||g.career.action?.to!==to)throw Error(from+' to '+to+' · '+g.reason);
  const action=g.career.action;
  const paid=await order(action);
  const raw=log.raw;
  await log.open(player.seed);
  const retry=await log.commit(ticket,action);
  if(log.raw!==raw||retry.id!==paid.id)throw Error('Duplicate settlement');
  const p=captain();
  if(to==='outpost'&&p.cargo.machinery)await order({type:'sell',good:'machinery',qty:p.cargo.machinery});
  if(repairCost(captain()))await order({type:'repair'});
  if(to==='reach'&&captain().hull==='kestrel'&&levelOf(captain())>=2)
    await order({type:'hull',id:'swift'});
  if(to==='yard'&&captain().hull==='swift'&&captain().credits>=10400&&levelOf(captain())>=3)
    await order({type:'hull',id:'atlas'});
  legs.push({from,to,ticks:action.ticks,paid:paid.delta,hp:action.hp,
    events:action.events?.length??0,revision:captain().rev,credits:captain().credits,
    hull:captain().hull,netWorth:netWorth(captain()),checkpoint:digest(captain())});
}
const {stats,discoveries,rep,visited}=captain();
if(visited.length!==7||stats.missions||!stats.bounties||!stats.salvage||!stats.surveys||
   discoveries.filter(id=>id==='western-shelf').length!==1||
   new Set(legs.map(l=>l.hull)).size<2)throw Error('Insufficient career coverage');
console.log(JSON.stringify({seed:49619,defaultDensity:'frontier',status:'PASS',legs,stats,
  discoveries,rep,visited,history:digest(log.snapshot.entries.map(({action})=>action))},null,2));
