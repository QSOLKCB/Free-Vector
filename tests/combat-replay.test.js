import { expect,test } from 'bun:test';
import { play, record } from '../scripts/combat-replay.js';
import { step, createGame } from '../src/sim.js';
import { nextObjective } from '../src/sorties.js';
import archived from '../evidence/fv-003/replay.json';

for(const receipt of archived.flights){
  const {mode,seed,density}=receipt.trace;
  test(mode+' '+density+' verifies across render schedules and settles once',()=>{
    expect(record(mode,seed,density)).toEqual(receipt);
    for(const rate of [30,60,144,165]){
      const g=play(receipt,rate);
      expect(g.combat.destroyed).toBe(3);
      expect(g.combat.objects.filter(o=>o.required).every(o=>o.hp===0)).toBeTrue();
      expect(g.progress).toBe(mode==='assault'?5:0);
      expect(nextObjective(g)).toBeNull();
      expect(g.combat.queue).toEqual([]);
      for(let i=0;i<80;i++)step(g,{fire:true,secondary:true});
      expect([g.events.length,g.tick,g.status]).toEqual([0,receipt.ticks,'won']);
    }
  },30000);
}
test('changing density, replay rules, one steering command or outcome invalidates the receipt',()=>{
  const t=archived.flights[0];
  for(const mutate of [x=>x.trace.density='warzone',x=>x.trace.ruleset=2,
    x=>x.trace.runs[0][1].dx=.7,x=>x.eventSha256='',x=>x.ticks--]){
    const copy=structuredClone(t);
    mutate(copy);
    expect(()=>play(copy)).toThrow();
  }
});
test('clearing all relays cannot skip the ordered gates, nor can gates alone win',()=>{
  for(const gates of [true,false]){
    const g=createGame(49619,'assault');
    if(gates)g.progress=g.route.length;
    else {
      g.combat.destroyed=g.combat.total;
      for(const t of g.combat.objects)t.hp=0;
    }
    for(let i=0;i<230;i++)step(g);
    expect(g.status).toBe('flying');
    expect(g.combat.settleAt).toBeNull();
  }
});
test('peaceful flight and quiet expeditions keep old rules, armed sandbox has full magazines',()=>{
  for(const mode of ['legacy','training','rift','survey','circuit','impact','lab']){
    const g=createGame(45,mode,{density:'warzone'});
    expect(g.encounters).toBeUndefined();
  }
  expect(createGame(45,'free',{density:'peaceful'}).ruleset).toBe(2);
  expect(createGame(45,'roam').combat.unlocked.slice(1).every(Boolean)).toBeTrue();
  expect(()=>createGame(45,'free',{density:'__proto__'})).toThrow();
});
