// SPDX-License-Identifier: Apache-2.0
// Synthetic, launch-bound mining and bounty receipts. This oracle supplies
// its own recipe columns, fees, timing and storage projections. The physical
// voyage is a separate experiment. No fixture assigns stock or grants money.
import assert from 'node:assert/strict';
import {newV3,transact} from '../src/career.js';
import {command,execute} from '../src/pilot-log.js';
import {SLOT,restoreGalactic} from '../src/galactic-log.js';
import {depositsFor} from '../src/deposits.js';

const worlds=['cinder','iskra','vesper','aurelia','pelagos','brimstone','noctis'];
const recipes={
  steel:[{iron:2},64,1],coolant:[{ice:2},70,1],cathode:[{cobalt:2},96,1],lens:[{crystal:2},145,1],
  truss:[{steel:2},140,2],pump:[{steel:1,coolant:1},190,2],
  cell:[{coolant:1,cathode:1},230,2],array:[{lens:1,cathode:1},380,2],
};
const products=['truss','pump','cell','array'];
const digest=raw=>new Bun.CryptoHasher('sha256').update(raw).digest('hex');
function adjust(bin,key,delta){
  const n=(bin[key]??0)+delta;
  assert.ok(n>=0);
  if(n)bin[key]=n;
  else delete bin[key];
}
export const transfer=(from,to,good,qty)=>({type:'storeLots',from,to,good,qty});
export const plan=(id,good,qty=1,extra={})=>({type:'schedule',id,good,qty,priority:1,reserve:0,limit:5,...extra});
export const purchase=(id,tenure='buy')=>({type:'acquireWorks',id,tenure});
export const shift=id=>({type:'worksShift',id});
export function landing(p,raw={},to=p.station,kills=0){
  const leg={type:'flight',to,ticks:60000,hp:p.hp,ammo:p.ammo.slice(),lost:false,proof:null,kills};
  if(to===p.station)leg.returned=true;
  const orbit=to.endsWith('East')||to.endsWith('West');
  if(orbit)leg.outpost=to;
  if(kills)leg.events=Array.from({length:kills},(_,i)=>({id:'v1/'+p.rev+'/bounty/synthetic-'+i,kind:'bounty'}));
  if(Object.keys(raw).length){
    const lots=Object.entries(raw).map(([good,cut])=>{
      const available=s=>s.mineral===good&&s.initial-(p.industry.spent[s.id]??0)>=cut;
      const sites=depositsFor(p.world,p.seed);
      const site=sites.find(s=>available(s)&&s.domain===(orbit?'orbit':'surface'))??sites.find(available);
      assert.ok(site,'Insufficient geological reserve');
      return {id:site.id,cut,taken:cut};
    });
    leg.mining={rev:p.rev,vessel:p.vessel,lots};
  }
  return leg;
}

// Compare the complete player state after every accepted canonical command
// against a second replay starting from its own seeded career. Also check
// account endpoints and recipe columns independently of either execution.
function run(seed){
  const log={format:SLOT,id:seed.toString(16).padStart(32,'0'),seed,migration:null,
    expansion:null,entries:[],player:newV3(seed)};
  let shadow=newV3(seed);
  function send(action){
    const {player,receipt}=execute(log,command(action));
    const replay=transact(shadow,structuredClone(action),log.id);
    assert.ok(replay.ok,replay.text);
    shadow=replay.player;
    assert.deepEqual(player,shadow);
    assert.equal(receipt.id,log.id+'/'+(log.player.rev+1));
    log.player=player;
    log.entries.push(receipt);
    return player;
  }
  async function restore(){
    const raw=JSON.stringify(log);
    assert.equal(JSON.stringify(await restoreGalactic(raw)),raw);
    return digest(raw);
  }
  return {send,restore,log};
}

async function history(n,results){
  const seed=Math.imul(n+1,0x9e3779b1)>>>0,world=worlds[n%7];
  const orbital=!!(seed&8),station=orbital?world+'East':n%7?world+'1':'pad';
  const warehouse='warehouse/'+station,refiner=(orbital?'refinery/':'surface/')+station,workshop='workshop/'+station;
  const product=products[n%4],intermediate=Object.entries(recipes[product][0]).flatMap(([k,q])=>Array(q).fill(k));
  const raw={};
  for(const output of intermediate)adjust(raw,Object.keys(recipes[output][0])[0],3);
  const {send,restore,log}=run(seed);
  if(n%7)send({type:'transfer',id:world});
  send({type:'charter'});
  send({type:'industry'});
  send({type:'equip',id:'cutter'});
  send(landing(log.player,raw,station,12));
  assert.deepEqual(log.player.industry.mined,raw);
  send({type:'merchantCharter'});
  send({type:'enterpriseCharter'});
  for(const id of [refiner,workshop,warehouse])send(purchase(id,seed&16?'buy':'lease'));
  send({type:'fundEnterprise',amount:2000});
  const {day,credits,markets,industry}=log.player;
  const bins={hold:{...raw},[warehouse]:{},[refiner]:{},[workshop]:{}};
  const wear={[warehouse]:0,[refiner]:0,[workshop]:0};
  const used={},made={},started={};
  let fees=0,shifts=0;
  function verify(action){
    const p=send(action),e=p.enterprise,i=p.industry;
    assert.equal(e.funds,2000-fees-shifts*40);
    assert.equal(e.accounts.processing,-fees||0);
    assert.equal(e.accounts.shift,-40*shifts||0);
    assert.equal(p.credits,credits);
    assert.equal(p.day,day);
    assert.equal(i.day,industry.day+shifts);
    assert.equal(p.markets[station].credits,markets[station].credits+fees+shifts*40);
    assert.deepEqual(i.hold,bins.hold);
    assert.deepEqual(i.mined,raw);
    assert.deepEqual(i.used,used);
    assert.deepEqual(i.made,made);
    for(const [id,f] of Object.entries(e.facilities)){
      assert.equal(f.condition,100-wear[id]);
      assert.deepEqual(f.stock,bins[id]);
      const w=started[id];
      assert.equal(f.work.length,w?1:0);
      if(w){
        const batch=f.work[0];
        assert.deepEqual(batch.input,w.input);
        assert.equal(batch.good,w.good);
        assert.equal(batch.fee,w.fee);
        assert.equal(batch.left,w.left);
      }
    }
    results.verifiedOperations++;
  }
  function move(from,to,good,n){
    adjust(bins[from],good,-n);
    adjust(bins[to],good,n);
    verify(transfer(from,to,good,n));
    results.transfers++;
  }
  function produce(id,good){
    const [input,fee,days]=recipes[good];
    for(const [item,qty] of Object.entries(input))adjust(bins[id],item,-qty);
    fees+=fee;
    started[id]={good,input,fee,left:days};
    verify(plan(id,good,1,{priority:seed%10}));
    for(let left=days-1;left>=0;left--){
      shifts++;
      if(!left){
        for(const [item,qty] of Object.entries(input))adjust(used,item,qty);
        adjust(made,good,1);
        adjust(bins[id],good,1);
        wear[id]+=5;
        delete started[id];
      }else started[id].left=left;
      verify(shift(id));
    }
    results.batches[good]++;
  }
  for(const [good,qty] of Object.entries(raw))move('hold',warehouse,good,qty);
  for(const output of intermediate){
    const ore=Object.keys(recipes[output][0])[0];
    move(warehouse,refiner,ore,2);
    assert.ok(bins[warehouse][ore]>0);
    produce(refiner,output);
    move(refiner,workshop,output,1);
  }
  produce(workshop,product);
  move(workshop,warehouse,product,1);
  move(warehouse,'hold',product,1);
  assert.deepEqual(bins.hold,{[product]:1});
  assert.equal(Object.values(bins[warehouse]).reduce((n,x)=>n+x,0),2);
  results.productionHistories++;
  results.warehouseHistories++;
  results.events+=log.entries.length;
  return restore();
}

async function stress(){
  // Every shift is a real market-day edge here. Five geological deliveries
  // drain separate faces as needed. The same plan waits across 4,096 days.
  const seed=49619,id='surface/pad';
  const {log,send,restore}=run(seed);
  send({type:'charter'});
  send({type:'industry'});
  send({type:'equip',id:'cutter'});
  send({type:'merchantCharter'});
  send({type:'enterpriseCharter'});
  send(purchase(id));
  send({type:'fundEnterprise',amount:1200});
  send({type:'upgradeWorks',id,module:'storage'});
  send(plan(id,'steel',30,{limit:12}));
  const delivery=[1,1000,2000,3000,4000];
  let stock=0,sold=0;
  for(let day=1;day<=4096;day++){
    const mining=delivery.includes(day);
    const p=send(landing(log.player,mining?{iron:12}:{},'pad',day===1?12:0));
    assert.equal(p.industry.day,day);
    if(mining){
      if(day===1)send({type:'fundEnterprise',amount:2000});
      send(transfer('hold',id,'iron',12));
      stock+=12;
    }
    if(day===3020){
      assert.equal(p.enterprise.facilities[id].status,'maintenance required');
      assert.equal(p.industry.made.steel,20);
      send({type:'serviceWorks',id});
    }
    if(delivery.includes(day-32)){
      send(transfer(id,'hold','steel',6));
      send({type:'deliver',good:'steel',qty:6});
      sold+=6;
    }
    const f=log.player.enterprise.facilities[id],i=log.player.industry;
    assert.equal((f.stock.iron??0)+f.work.length*2+(i.used.iron??0),stock);
    assert.equal((f.stock.steel??0)+sold,i.made.steel??0);
    assert.equal(i.used.iron??0,2*(i.made.steel??0));
    assert.equal(log.player.enterprise.accounts.processing,-64*((i.made.steel??0)+f.work.length)||0);
  }
  assert.equal(sold,30);
  assert.equal(log.player.enterprise.facilities[id].queue.length,0);
  assert.equal(log.player.enterprise.accounts.maintenance,-200);
  return {shifts:4096,events:log.entries.length,seed,iron:stock,steel:sold,fees:1920,
    maintenance:200,checkpointSha256:await restore()};
}
export async function corpus(count=1000,extended=true){
  const results={format:'fv.enterprise.production.v1',kind:'synthetic journal receipts',
    productionHistories:0,warehouseHistories:0,events:0,verifiedOperations:0,transfers:0,
    batches:Object.fromEntries(Object.keys(recipes).map(k=>[k,0]))};
  const hash=new Bun.CryptoHasher('sha256');
  for(let n=0;n<count;n++)hash.update(await history(n,results)+'\n');
  return {...results,traceSha256:hash.digest('hex'),...(extended?{longRun:await stress()}:{})};
}
if(import.meta.main)console.log(JSON.stringify(await corpus(),null,2));
