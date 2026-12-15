// SPDX-License-Identifier: Apache-2.0
// Reproduce with the pinned OFFLINE-GAMES checkout as the working directory.
// Simulated fixture, no writes or vendor modifications.
import assert from 'node:assert/strict';
const history=[];
for(const title of ['IRONWAKE','VAGRANT_STARS']){
  const base=process.cwd()+'/'+title+'/js/sim/';
  const {newPlayer,cargoFree}=await import(base+'player.js');
  const {World}=await import(base+'world.js');
  for(const room of [0,1,3]){
    const p=newPlayer(5);
    const good=title==='IRONWAKE'?'ore':'rawore';
    p.cargo[good]=cargoFree(p)-room;
    const w=new World(p,{traffic:false});
    const start=p.cargo[good], initial=3;
    const pos=[...w.playerShip.body.position];
    const row={id:987654,qty:initial,life:20,kind:'good',good};
    if(title==='IRONWAKE')w.pickups.push({...row,x:pos[0],z:pos[2],vx:0,vz:0});
    else w.loot.push({...row,pos,vel:[0,0,0]});
    w.step(1/60,{});
    const credited=p.cargo[good]-start, loose=(w.loot??w.pickups).find(q=>q.id===row.id)?.qty??0;
    assert.equal(credited,Math.min(room,initial));
    history.push({title,room,initial,credited,loose,unaccounted:initial-credited-loose});
  }
}
console.log(JSON.stringify(history,null,2));
