import { test, expect } from 'bun:test';
import { createGame, step } from '../src/sim.js';
import { MISSIONS, missionTick } from '../src/under-missions.js';
import { chapters, stages, beginRecord, recordInput, recording, replayRecord, journal } from '../src/flight-log.js';
import { command } from '../scripts/deep-replay.js';

const options=scenario=>({scenario,assist:'manual',atmosphere:{handling:'fv004'}});
const launch=scenario=>createGame(49619,'underworld',options(scenario));
const receipts=(g,part)=>g.under.log.filter(id=>id.includes('/'+part+'/'));
function reloadable(){
  const records=new Map();
  return ()=>journal(()=>({getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v)}));
}
function advance(g,stop,control=command){
  while(!stop(g)&&g.status==='flying'&&g.tick<120*300)step(g,control(g));
  expect(stop(g)).toBe(true);
}

test('The four chapter journal restores from real flight commands and resumes without reissuing events',()=>{
  const reload=reloadable();
  expect(chapters).toEqual(['manifest','beneath','equity','freedom']);
  const phases=new Map([['manifest','witness'],['beneath','shutter'],['equity','guardian'],['freedom','escort']]);
  for(const [i,scenario] of chapters.entries()){
    const g=launch(scenario),tape=beginRecord(g,options(scenario));
    const book=reload();
    let save=null,checkpoints=0;
    // No shortcuts into the phases under test. Run the same stock controls as
    // the offline pilot and retain a real checkpoint mid-flight in each mission.
    advance(g,g=>g.status==='won',g=>{
      const input=command(g);
      if(g.under.checkpoint===g.tick){
        expect(book.checkpoint(g,{...tape,options:{...tape.options,practice:true}})).toBe(false);
        expect(book.checkpoint(g,tape)).toBe(true);
        checkpoints++;
        if(g.living.phase===phases.get(scenario))save=reload().state().save;
      }
      recordInput(tape,g,input);
      return input;
    });
    expect(checkpoints).toBe(receipts(g,'leg').length-1);
    expect(typeof save).toBe('string');
    expect(reload().state().complete).toEqual(chapters.slice(0,i));
    const {game:resumed,tape:copy}=replayRecord(save,true);
    expect(resumed.under.checkpoint).toBe(resumed.tick);
    expect(resumed.living.phase).toBe(phases.get(scenario));
    expect(recording(resumed,copy)).toBe(save);
    advance(resumed,g=>g.status==='won',g=>{
      const input=command(g);
      recordInput(copy,g,input);
      return input;
    });
    expect(recording(resumed,copy)).toBe(recording(g,tape));
    expect(resumed.under.log).toEqual(g.under.log);
    expect(resumed.living.debrief).toBe(g.living.debrief);
    expect(resumed.combat.allies).toEqual(g.combat.allies);
    expect(new Set(g.under.log).size).toBe(g.under.log.length);
    expect(g.under.log.at(-1)).toBe('depth:v1/49619/'+scenario+'/complete');
    if(scenario==='manifest')expect(g.under.disclosure).toBe('private');
    book.record(g,true);
    expect(reload().state().complete).toHaveLength(i);
    book.record(resumed);
    book.record(g);
    expect(reload().state()).toEqual({complete:chapters.slice(0,i+1),save:null,best:0});
  }
},120000);

test('The public witness route defends the transfer vault and leaves by the western relief mouth',()=>{
  const g=launch('manifest');
  // Only the pilot changes its destination. The simulation always receives
  // ordinary inputs and keeps its own real mission marker and assignment list.
  advance(g,g=>g.status==='won',g=>g.living.phase!=='witness'?command(g):command({
    ...g,living:{...g.living,mark:{pos:g.under.facilities.rift.nodes.arena}}
  }));
  expect(g.under.disclosure).toBe('public');
  expect(receipts(g,'record')).toEqual(['depth:v1/49619/manifest/record/public']);
  expect(receipts(g,'down').filter(k=>k.includes('/witness/'))).toHaveLength(3);
  expect(g.under.cross).toMatchObject({key:'relief',entering:false});
  expect(g.living.debrief).toContain('public');
},60000);

test('Practice, abandoned flights, damaged tapes and flights outside Story cannot earn a checkpoint',()=>{
  const g=launch('manifest'),book=reloadable()(),tape=beginRecord(g,options('manifest'));
  const first=command(g);
  recordInput(tape,g,first);
  step(g,first);
  expect(book.checkpoint(g,tape)).toBe(false);
  expect(()=>replayRecord(recording(g,tape),true)).toThrow();
  const damaged=JSON.parse(recording(g,tape));
  damaged.runs[0][1][3]=2;
  expect(()=>replayRecord(JSON.stringify(damaged))).toThrow();
  book.record(g);
  expect(book.state().complete).toEqual([]);
  const other=launch('emergency'),attempt=beginRecord(other,options('emergency'));
  advance(other,g=>g.status==='won',g=>{
    const input=command(g);
    recordInput(attempt,g,input);
    return input;
  });
  expect(()=>replayRecord(recording(other,attempt),true)).toThrow();
  book.record(other);
  expect(book.state()).toEqual({complete:[],best:0,save:null});
});

test('Every arcade stage and expedition remains directly selectable without journal state',()=>{
  expect(stages).toEqual(['run','industry','cavern','sentinel','escape']);
  for(const [name,m] of Object.entries(MISSIONS)){
    const g=launch(name);
    expect(g.living.title).toBe(m.name);
    expect(g.under.region).toBe(m.region);
    expect(g.living.stage).toBe(stages.indexOf(name)+1);
    expect(g.under.log).toEqual([]);
    expect(g.status).toBe('flying');
  }
  expect(launch('free').living.phase).toBe('explore');
});

test('An alarm needs an outbound crossing of the assigned exit before the deadline',()=>{
  const g=launch('reactor'),u=g.under;
  advance(g,g=>g.under.alarm);
  expect(g.status).toBe('flying');
  expect(g.combat.objects.find(t=>t.design==='reactor').hp).toBe(0);
  const reject=()=>{throw Error('premature settlement');};
  const before=u.log.slice();
  for(const [near,key,entering] of [['ash','entry',false],['ash','exit',true],['iron','exit',false]]){
    u.near=near;
    u.cross={key,entering};
    missionTick(g,g.pos,reject);
    expect(u.log).toEqual(before);
  }
  const expired=launch('emergency');
  expired.living.deadline=1;
  step(expired,{});
  step(expired,{});
  expect(expired.status).toBe('lost');
  expect(expired.under.log).toEqual([]);
});

test('A duplicate destruction receipt cannot grant score or stand in for another defender',()=>{
  const g=launch('industry'),u=g.under,l=g.living;
  advance(g,g=>g.events.some(e=>e.type==='destroy'&&e.id.endsWith('/0')));
  const before={log:u.log.slice(),score:l.score};
  const original=g.events.find(e=>e.type==='destroy');
  g.events.push({...original});
  g.combat.destroyed=g.combat.total;
  missionTick(g,g.pos,()=>{throw Error('unearned credit');});
  expect({log:u.log,score:l.score}).toEqual(before);
  expect(l.phase).toBe('clear');
  advance(g,g=>g.living.phase==='exit');
  const claims=receipts(g,'down');
  expect(new Set(claims).size).toBe(3);
  // Deliberate fault injection. Keep the same kill count and dead bodies but
  // substitute the turret's receipt for the generator's in the active ledger.
  u.log[u.log.indexOf(claims.at(-1))]=claims.at(-2);
  advance(g,g=>g.under.cross?.key==='exit');
  expect(g.status).toBe('flying');
  expect(u.log.some(k=>k.endsWith('/complete'))).toBe(false);
});

test('Failed cargo rescue and escaped runners cannot settle their respective objectives',()=>{
  const g=launch('manifest');
  g.combat.allies.find(t=>t.id===g.living.cargo).hp=0;
  step(g,{});
  expect(g.status).toBe('lost');
  expect(g.under.log).toBeEmpty();
  const chase=launch('pursuit');
  advance(chase,g=>g.status==='lost',()=>({throttle:-1}));
  expect(chase.reason).toBe('Courier escaped');
  expect(chase.under.log).toBeEmpty();
},30000);

test('Beneath waits for physical clearance before offering the laboratory turn on Classic Atmospheric',()=>{
  // Turning on the old scan cue caused piston strikes on all three seeds.
  for(const seed of [1,17,4294967295]){
    const g=createGame(seed,'underworld',{...options('beneath'),atmosphere:{handling:'classic-v1'}});
    advance(g,g=>g.under.goal==='lab');
    const gate=g.under.facilities.iron.nodes.gate;
    expect(gate[2]-g.pos[2]).toBeGreaterThan(65);
    advance(g,g=>g.status==='won');
  }
},60000);
