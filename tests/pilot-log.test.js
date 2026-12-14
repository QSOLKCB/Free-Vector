import { test, expect } from 'bun:test';
import { pilotLog, restoreLog, MAX_BYTES, SLOT } from '../src/pilot-log.js';
import { offers } from '../src/career.js';
import { createGame, step } from '../src/sim.js';

const seed=49619, trade={type:'buy',good:'machinery',qty:1};
const storage=()=>({
  data:null,writes:0,
  getItem(key){expect(key).toBe(SLOT);return this.data;},
  setItem(key,value){
    expect(key).toBe(SLOT);
    if(this.full)throw Error('Quota');
    this.data=value;this.writes++;
  }
});
async function start(store=storage()){
  const l=pilotLog(store,null);
  await l.open(seed);
  return l;
}

test('the same transaction can retry even after reload, a conflict never rewrites a different order',async()=>{
  const store=storage(),l=await start(store);
  const first=l.ticket;
  const receipt=await l.commit(first,trade);
  expect(receipt.id).toBe(first.id+'/1');
  await l.commit(l.ticket,trade);
  const revived=await start(store),raw=revived.raw;
  expect(await revived.commit(first,{qty:1,good:'machinery',type:'buy'})).toEqual(receipt);
  await expect(revived.commit(first,{...trade,qty:2})).rejects.toThrow(/conflict/);
  await expect(revived.commit({...first,rev:3},trade)).rejects.toThrow(/Stale/);
  expect(store.writes).toBe(3);
  expect(store.data).toBe(raw);
  expect(revived.snapshot.player.cargo.machinery).toBe(2);
});

test('a real crossing commits once after quota recovery, retransmission cannot reissue the job',async()=>{
  const store=storage(),l=await start(store);
  const job=offers(l.snapshot.player)[0],accept={type:'accept',id:job.id};
  await l.commit(l.ticket,accept);
  const origin=l.raw, ticket=l.ticket, player=l.snapshot.player;
  const g=createGame(seed,'career',{player,to:job.to});
  while(g.status==='flying'&&g.tick<5000)step(g,{throttle:1});
  expect(g.status).toBe('won');
  expect(g.career.action.proof).toBe(job.id);
  expect(JSON.stringify(l.snapshot)).toBe(origin);
  store.full=true;
  await expect(l.commit(ticket,g.career.action)).rejects.toThrow(/save/);
  expect(l.raw).toBe(origin);
  expect(store.data).toBe(origin);
  store.full=false;
  const once=await l.commit(ticket,g.career.action);
  const fresh=await start(store);
  expect(await fresh.commit(ticket,g.career.action)).toEqual(once);
  await expect(fresh.commit(fresh.ticket,accept)).rejects.toThrow();
  await expect(fresh.commit(fresh.ticket,g.career.action)).rejects.toThrow();
  expect(fresh.snapshot.player.credits).toBe(player.credits+job.reward);
  expect(fresh.snapshot.player.stats.missions).toBe(1);
  expect(store.writes).toBe(3);
});

test('two open copies, overlapping calls, captain replacement and rejected trades stay atomic',async()=>{
  const store=storage(),a=await start(store),b=await start(store);
  const order=b.ticket;
  const receipts=await Promise.all([a.commit(order,trade),a.commit(order,trade)]);
  expect(receipts[0]).toEqual(receipts[1]);
  await expect(b.commit(order,trade)).rejects.toThrow(/Another/);
  const saved=store.data;
  await expect(b.reset(seed)).rejects.toThrow(/Another/);
  await expect(a.commit(a.ticket,{...trade,qty:1000})).rejects.toThrow();
  expect(store.data).toBe(saved);
  await a.reset(seed);
  expect(a.ticket.id).not.toEqual(order.id);
  await expect(a.commit(order,trade)).rejects.toThrow(/Stale/);
  expect(a.ticket.rev).toBe(0);
});

test('invalid receipts, duplicate IDs, altered balances and ill-formed backups are refused',async()=>{
  const l=await start();
  await l.commit(l.ticket,trade);
  await l.commit(l.ticket,trade);
  const original=l.raw;
  for(const corrupt of [
    r=>delete r.seed,r=>r.entries.splice(0,1),r=>r.player.credits++,
    r=>r.entries[0].action.qty=2,r=>r.entries[0].text='OK',
    r=>r.entries[1].id=r.entries[0].id,r=>r.entries.push(r.entries[1]),
    r=>r.player.markets.pad.stock.machinery++,r=>r.entries[0].action.extra=1,
    r=>r.entries[0].action.good='__proto__',r=>r.format='fv.independent.v0'
  ]){
    const edited=JSON.parse(original);
    corrupt(edited);
    await expect(l.restore(JSON.stringify(edited))).rejects.toThrow();
    expect(l.raw).toBe(original);
  }
  for(const invalid of [original.slice(0,-1),original.replace('{','{"seed":1,'),' '.repeat(MAX_BYTES+1)])
    expect(()=>restoreLog(invalid)).toThrow();
});

test('recover a broken slot explicitly, retain session-only state and reject same-captain rollback',async()=>{
  const disk=storage();
  disk.data='unfinished';
  const broken=pilotLog(disk,null);
  await expect(broken.open(seed)).rejects.toThrow();
  expect(disk.data).toBe('unfinished');
  const temp=await start(null),empty=temp.raw;
  await temp.commit(temp.ticket,trade);
  await temp.open(0);
  await broken.restore(temp.raw);
  expect(broken.snapshot).toEqual(temp.snapshot);
  await expect(broken.restore(empty)).rejects.toThrow(/older/);
  expect(disk.data).toBe(temp.raw);
});
