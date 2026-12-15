// SPDX-License-Identifier: Apache-2.0
// A plot is a concession on a public port's footprint. Its title survives a
// change of operator. The outer v3 journal owns the only publish operation.
import {ALL_PORTS,NETWORK_PORTS} from './orbital-economy.js';
import {MATERIALS} from './industry.js';

export const registryFields=Object.freeze({
  enterpriseCharter:[], fundEnterprise:['amount'], drawEnterprise:['amount'],
  acquireWorks:['id','tenure'], disposeWorks:['id']
});
export const FACILITY_LIMIT=12;
const classes=[
  ['surface','Surface processing works',620,120,1,12,'Refine local ore beside the surface gate.'],
  ['refinery','Orbital refinery',980,210,2,16,'Run two refining lines at a commercial ring.'],
  ['workshop','Manufacturing workshop',1120,240,2,16,'Assemble trusses, pumps, cells and arrays.'],
  ['warehouse','Commercial warehouse',740,140,0,48,'Store the largest local reserve. No production.'],
  ['depot','Logistics depot',1450,310,0,32,'Dispatch paired-station freight at a reduced fee.'],
  ['complex','Integrated industrial complex',3900,850,3,36,'Share three lines across refining and assembly with discounted freight.']
];
const sites=new Map();
export function catalogue(station){
  if(typeof station!=='string'||!Object.hasOwn(ALL_PORTS,station))return [];
  if(!sites.has(station)){
    const orbital=Object.hasOwn(NETWORK_PORTS,station);
    const list=classes.filter(([type])=>orbital?type!=='surface':['surface','workshop','warehouse'].includes(type));
    sites.set(station,Object.freeze(list.map(([type,name,price,lease,capacity,storage,description])=>
      Object.freeze({id:type+'/'+station,station,type,name,price,lease,capacity,storage,description}))));
  }
  return sites.get(station);
}
const count=n=>Number.isSafeInteger(n)&&n>=0;
const serial=(e,id)=>'works:v1/'+e.owner+'/'+id;
const treasury=station=>'port/'+station;
const sum=obj=>Object.values(obj).reduce((v,n)=>v+n,0);
export function owned(p,id,check){
  const e=p.enterprise;
  check(e&&typeof id==='string'&&Object.hasOwn(e.facilities,id),'Choose a facility you operate.');
  const f=e.facilities[id];
  check(f.id===id&&f.owner===e.owner&&f.serial===serial(e,id),'Facility title mismatch.');
  return f;
}
export const resale=f=>f.tenure==='lease'?0:Math.floor(f.price*f.condition*6/1000);

const categories=['capital','drawings','acquisition','lease','resale','processing','shift','maintenance',
  'upgrades','transport','purchases','sales','contracts','reserve','refunds'];
const property=['acquisition','lease','resale'];
function record(p,category,delta,station,ref){
  const e=p.enterprise;
  e.accounts[category]+=delta;
  // A bounded display cache. Every posting of this revision is also copied
  // to the immutable journal before the next command may replace the cache.
  e.history.unshift({rev:p.rev+1,category,delta,station,ref});
}
// A null station is escrow or an owner transfer. Those callers move the
// counterpart inside the same unpublished draft.
export function post(p,category,delta,station,check,ref){
  const e=p.enterprise;
  check(e&&Object.hasOwn(e.accounts,category)&&!property.includes(category)&&
    Number.isSafeInteger(delta)&&typeof ref==='string','Invalid operating entry.');
  check(count(e.funds+delta),'Insufficient operating funds.');
  if(station!==null){
    check(typeof station==='string'&&Object.hasOwn(p.markets,station)&&
      count(p.markets[station].credits-delta),'Port treasury too low.');
    p.markets[station].credits-=delta;
  }
  e.funds+=delta;
  record(p,category,delta,station,ref);
}
export function statement(p){
  const {accounts:a,funds,facilities}=p.enterprise;
  const revenue=a.sales+a.contracts;
  const expenses=0-(a.processing+a.shift+a.maintenance+a.transport+a.purchases+a.lease);
  const costs=expenses-a.acquisition-a.upgrades;
  const inventory=Object.values(facilities).reduce((value,f)=>value+
    Object.entries(f.stock).reduce((n,[key,q])=>n+MATERIALS[key].price*q,0),0);
  return {revenue,expenses,costs,funds,inventory,profit:revenue+a.resale-costs,
    escrow:0-(a.reserve+a.refunds),operatingResult:revenue-expenses};
}
export function registryOrder(p,a,check,actor){
  if(a.type==='enterpriseCharter'){
    check(!p.enterprise&&p.industry?.version===1&&p.merchant?.version===1,
      'Join Industry and Traders first. Each captain can register once.');
    p.enterprise={version:1,owner:actor,through:p.rev,funds:0,facilities:{},agreement:null,
      accounts:Object.fromEntries(categories.map(k=>[k,0])),history:[],changes:[]};
    return 'Enterprise v1 · private works available. No title or money granted.';
  }
  const e=p.enterprise;
  if(a.type==='fundEnterprise'||a.type==='drawEnterprise'){
    check(count(a.amount)&&a.amount>0,'Choose whole positive credits.');
    const deposit=a.type==='fundEnterprise',delta=deposit?a.amount:-a.amount;
    check(count(p.credits-delta),'Not enough personal credits.');
    post(p,deposit?'capital':'drawings',delta,null,check,e.owner);
    p.credits-=delta;
    return (deposit?'Capital deposited':'Capital withdrawn')+' · '+a.amount+' CR.';
  }
  const {station,rev}=p;
  const lot=catalogue(station).find(x=>x.id===a.id);
  check(lot,'Inspect the property at its own service gate.');
  const {id,price,type,capacity,storage}=lot,revId=rev+1,code=serial(e,id);
  const buying=a.type==='acquireWorks';
  let tenure,delta;
  if(buying){
    check(a.tenure==='lease'||a.tenure==='buy','Choose purchase or lease.');
    check(!Object.hasOwn(e.facilities,id),'Property already registered.');
    check(Object.keys(e.facilities).length<FACILITY_LIMIT,'Twelve operating concessions already registered.');
    tenure=a.tenure;
    const rent=tenure==='lease';
    delta=-(rent?lot.lease:price);
    check(count(p.credits+delta),'Not enough personal credits for this property.');
    e.facilities[id]={id,serial:code,station,type,owner:e.owner,tenure,price:-delta,
      receipt:e.owner+'/'+revId,condition:100,capacity,storage:rent?Math.ceil(storage/2):storage,
      modules:[],status:'idle',stock:{},inbound:{},queue:[],work:[],suspended:false};
  }else{
    const f=owned(p,id,check);
    check(!sum(f.stock)&&!sum(f.inbound)&&!f.queue.length&&!f.work.length,
      'Empty storage and release all work and freight before disposal.');
    tenure=f.tenure;
    delta=resale(f);
    check(delta<=p.markets[station].credits,'Dealer cannot fund this resale.');
    delete e.facilities[id];
  }
  p.credits+=delta;
  p.markets[station].credits-=delta;
  const from=buying?treasury(station):e.owner,to=buying?e.owner:treasury(station);
  e.changes.unshift({rev:revId,id,serial:code,from,to,tenure,price:Math.abs(delta)});
  record(p,buying?(tenure==='buy'?'acquisition':'lease'):'resale',delta,station,code);
  return (buying?(tenure==='buy'?'Purchased':'Leased'):'Released')+' '+lot.name+' · '+delta+' CR · '+id+'.';
}
export function checkRegistry(p,check,actor){
  const e=p.enterprise;
  check(e.version===1&&e.owner===actor&&count(e.through)&&e.through<p.rev&&
    e.through>p.industry.through&&e.through>p.merchant.through,'Invalid enterprise activation.');
  check(count(e.funds)&&categories.every(k=>Number.isSafeInteger(e.accounts[k]))&&
    sum(e.accounts)-property.reduce((n,k)=>n+e.accounts[k],0)===e.funds,'Unbalanced operating account.');
  const lots=Object.keys(e.facilities);
  check(lots.length<=FACILITY_LIMIT,'Too many properties.');
  for(const id of lots){
    const f=owned(p,id,check),lot=catalogue(f.station).find(x=>x.id===id);
    check(lot&&f.type===lot.type&&['buy','lease'].includes(f.tenure)&&
      f.price===(f.tenure==='buy'?lot.price:lot.lease)&&count(f.condition)&&f.condition<=100&&
      f.receipt.startsWith(actor+'/'),'Invalid facility record.');
  }
}

// Journal the actual balances and title changes. No time series is embedded
// in the authoritative inventory. The previous entry remains independently replayable.
export function enterpriseReceipt(p){
  const e=p.enterprise,rev=p.rev;
  const postings=e.history.filter(x=>x.rev===rev).reverse();
  const change=e.changes[0]?.rev===rev?e.changes[0]:null;
  const batches=Object.values(e.facilities).flatMap(f=>(f.recent??[]).filter(w=>w.end===rev)
    .map(w=>({id:w.id,good:w.good,result:w.result})));
  const shipments=p.merchant.recent.filter(s=>s.receipt===rev&&
    ['sale','buy','move','recall','reclaim'].includes(s.kind));
  return {funds:e.funds,postings,...(change?{change}:{}),...(batches.length?{batches}:{}),
    ...(shipments.length?{shipments}:{})};
}
