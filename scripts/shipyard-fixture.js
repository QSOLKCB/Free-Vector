// SPDX-License-Identifier: Apache-2.0
// Synthetic public pilot. The only chosen identity is for a fresh v1 log.
// Seven simulated Frontier flights and legal commodity orders earn the same
// balance as one owner checkpoint via a different history. Never copy a
// personal logbook, inject a reward event or write a balance after genesis.
import {newPlayer} from '../src/career.js';
import {pilotLog,restoreLog,SLOT} from '../src/pilot-log.js';
import {createGame,step} from '../src/sim.js';

const seed=49619, log=pilotLog(null,null);
const genesis={format:SLOT,id:'005d'.repeat(8),seed,entries:[],player:newPlayer(seed)};
await log.restore(JSON.stringify(genesis));
const order=action=>log.commit(log.ticket,action);
for(const [to,good,qty] of [
  ['outpost','machinery',14],['pool','provisions',14],['magma','water',13],
  ['ruin','fuel',14],['yard','rawore',14],['reach','alloys',13],['ruin','medgel',10]
]){
  await order({type:'buy',good,qty});
  const player=log.snapshot.player;
  const game=createGame(seed,'career',{player,to,density:'frontier'});
  while(game.status==='flying'&&game.tick<20000)step(game,{throttle:1,fire:true,boost:true});
  if(game.status!=='won'||game.career.action?.to!==to)throw Error('Unverified arrival at '+to);
  await order(game.career.action);
  await order({type:'sell',good,qty});
}
const {player:p}=restoreLog(log.raw);
if(p.credits!==37180||p.hull!=='kestrel'||p.station!=='ruin'||p.stats.flights!==7||
    p.mission||p.rev!==21||p.recovered.length)throw Error('Unexpected v1 progression');
console.log(log.raw);
