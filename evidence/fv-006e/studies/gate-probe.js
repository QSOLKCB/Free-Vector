import assert from 'node:assert/strict';
import {newPlayer} from './offline/VAGRANT_STARS/js/sim/player.js';
import {World} from './offline/VAGRANT_STARS/js/sim/world.js';
const observed=[];
for(const distance of [559,560,561]){
 const player=newPlayer(5);
 const w=new World(player,{traffic:false});
 const gate=w.sector.pois.find(p=>p.type==='gate');
 w.target={kind:'poi',id:gate.id};
 const b=w.playerShip.body;
 b.position=[gate.pos[0]+distance,gate.pos[1],gate.pos[2]];
 b.velocity=[0,0,0];
 const initial=w.system.id;
 w.use();
 const row={distance,gate:gate.id,source:initial,velocity:b.velocity.slice(),target:gate.def.to,
   initialJump:!!w.jump,assisted:!!w.auto,inputs:1,priorFlightTicks:0};
 assert.equal(row.initialJump,distance<=560);
 if(w.jump){
   let ticks=0;
   while(w.jump&&ticks<150){w.step(1/60,{});ticks++}
   Object.assign(row,{ticks,arrival:w.system.id,arrivalSpeed:Math.hypot(...w.playerShip.body.velocity)});
   assert.equal(w.system.id,gate.def.to);
 }
 observed.push(row);
}
console.log(JSON.stringify(observed,null,2));
