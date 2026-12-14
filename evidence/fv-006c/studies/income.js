// Read-only FV-006B commercial sensitivity study. Run from repository root with
// bun /path/to/income.js. Synthetic flights. No alteration of the source pilot.
import assert from 'node:assert/strict';
const {levelOf,maxBuy,offers}=await import(process.cwd()+'/src/career.js');
const {galacticLog,restoreGalactic}=await import(process.cwd()+'/src/galactic-log.js');
const {stockAndCash}=await import(process.cwd()+'/tests/galactic-ledger.js');
const input=await Bun.file('evidence/fv-006b/voyage/traded.json').text();
const hash=s=>new Bun.CryptoHasher('sha256').update(s).digest('hex');
const results={sourceSha256:hash(input),scenario:'Historical docked Kestrel. Synthetic 30,000-tick landings without incidental earnings or combat. No change to save file.',runs:[]};
for(const style of ['recorder','recorder + trade','trade']){
  const l=galacticLog(null,null);await l.open(49619);await l.restore(input);
  let p=l.snapshot.player;
  const opening=stockAndCash(p);
  const order=async a=>{await l.commit(l.ticket,a);p=l.snapshot.player;assert.deepEqual(stockAndCash(p),opening)};
  const snap=legs=>({legs,credits:p.credits,rank:levelOf(p),rev:p.rev});
  const r={style,opening:snap(0),thresholds:{},history:[]};
  for(let i=1;i<=600;i++){
    const to=p.station==='cinderEast'?'cinderWest':'cinderEast',good=p.station==='cinderEast'?'alloys':'fuel';
    const job=offers(p).find(j=>j.kind==='salvage');
    if(style!=='trade'&&job)await order({type:'accept',id:job.id});
    const qty=style!=='recorder'?maxBuy(p,good):0;
    if(qty)await order({type:'buy',good,qty});
    await order({type:'flight',to,outpost:to,ticks:30000,hp:p.hp,ammo:p.ammo.slice(),kills:0,proof:p.mission?.id??null,lost:false});
    if(qty)await order({type:'sell',good,qty});
    if(i%10===0)r.history.push(snap(i));
    if(p.station==='cinderEast')for(const price of [105000,126000,150000,200000,250000,275000,320000,390000,550000,850000,1250000])
      if(p.credits>=price&&!r.thresholds[price])r.thresholds[price]=snap(i);
    if(r.thresholds[1250000])break;
  }
  const saved=await restoreGalactic(l.raw);assert.deepEqual(saved.player,p);
  r.journalSha256=hash(l.raw);r.bytes=l.raw.length;r.conserved=opening;r.replayed=true;
  results.runs.push(r);
}
console.log(JSON.stringify(results,null,2));
