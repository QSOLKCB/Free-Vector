// SPDX-License-Identifier: Apache-2.0
// Enterprise v1 uses the Prospector's material units, recipes and industrial
// clock. All mutations run on the private career draft before publication.
import {addedRooms,addedLines,economy} from './colony.js';
import {MATERIALS,RECIPES,SHIFT_FEE,industrialDay,add,progress} from './industry.js';
import {catalogue,owned,post} from './enterprise-registry.js';

export const productionFields=Object.freeze({
  storeLots:['from','to','good','qty'],
  schedule:['id','good','qty','priority','reserve','limit'],
  stopOrder:['id','order'],suspendWorks:['id','suspended'],serviceWorks:['id'],
  upgradeWorks:['id','module'],worksShift:['id'],
});
export const MODULES=Object.freeze({
  storage:Object.freeze({name:'Storage expansion · +12 lots',price:240}),
  capacity:Object.freeze({name:'Production line · +1 batch',price:480}),
  efficiency:Object.freeze({name:'Heat recovery · 25% lower fees',price:320}),
});
const WEAR=5, QUEUE_LIMIT=4, BATCH_LIMIT=32;
const valid=(table,key)=>typeof key==='string'&&Object.hasOwn(table,key);
const range=(n,low,high)=>Number.isSafeInteger(n)&&n>=low&&n<=high;
const total=q=>Object.values(q).reduce((n,x)=>n+x,0);
const reserved=(f,order)=>f.work.filter(w=>w.order===order).length;
const facilities=p=>Object.values(p.enterprise.facilities);

// Keep a shelf for each output AND space for all inputs on abort. Incoming
// loads and possible cargo returns have space claims but no inventory here.
export function occupied(f){
  return Number(!!f.site?.work)+total(f.stock)+total(f.inbound)+f.work.reduce((n,w)=>n+total(w.input)+RECIPES[w.good].qty,0);
}
export function supports(f,good){
  if(!valid(RECIPES,good))return false;
  const refining=Object.keys(RECIPES[good].input).every(id=>!valid(RECIPES,id));
  return f.type==='complex'||(refining?['surface','refinery'].includes(f.type):f.type==='workshop');
}
export function batchCost(f,good){
  const fee=RECIPES[good].fee;
  const rate=(f.modules.includes('efficiency')?3:4)*(economy(f)?4:5);
  return Math.ceil(fee*rate/20);
}
export const serviceCost=f=>2*(100-f.condition);

function transfer(p,{from,to,good,qty},check){
  check(valid(MATERIALS,good)&&range(qty,1,Number.MAX_SAFE_INTEGER),'Select whole industrial lots.');
  check(from!==to,'Choose two different accounts.');
  function endpoint(id){
    if(id==='hold')return null;
    const f=owned(p,id,check);
    check(f.station===p.station,'Dock at both accounts’ shared service gate first.');
    check(!f.suspended,'Resume the facility before moving lots.');
    return f;
  }
  const a=endpoint(from),b=endpoint(to);
  const source=a?a.stock:p.industry.hold,destination=b?b.stock:p.industry.hold;
  check(qty<=(source[good]??0),'Insufficient stock at source.');
  if(b)check(occupied(b)+qty<=b.storage,'Warehouse full or space already reserved.');
  // The career's common cargoFree guard checks personal plus sealed loads.
  add(source,good,-qty);
  add(destination,good,qty);
  return qty+' × '+MATERIALS[good].name+' · '+from+' → '+to+'.';
}

function validPlan(f,{good,qty,priority,reserve,limit}){
  return supports(f,good)&&range(qty,1,BATCH_LIMIT)&&range(priority,0,9)&&
    range(reserve,0,f.storage)&&range(limit,1,f.storage);
}
function remember(f,w,rev,result){
  // Last eight outcomes for the desk. The journal replays every batch.
  f.recent??=[];
  f.recent.unshift({...w,end:rev,result});
  if(f.recent.length>8)f.recent.length=8;
}
function stop(p,f,order){
  for(const w of f.work)if(w.order===order){
    for(const [good,n] of Object.entries(w.input))add(f.stock,good,n);
    remember(f,w,p.rev+1,'cancelled');
  }
  f.work=f.work.filter(w=>w.order!==order);
  f.queue=f.queue.filter(j=>j.id!==order);
}
// One terminal receipt can return every outstanding input even in a remote
// factory, with a suspended line, no cash and only one journal slot left.
export function releaseWork(p,check){
  let closed=0;
  for(const f of facilities(p)){
    for(const j of f.queue){
      stop(p,f,j.id);
      closed++;
    }
    check(!f.work.length,'Orphaned production inputs.');
  }
  return closed;
}

export function productionOrder(p,a,check){
  if(a.type==='storeLots')return transfer(p,a,check);
  const f=owned(p,a.id,check);
  switch(a.type){
    case 'schedule': {
      check(validPlan(f,a),'Incompatible recipe or invalid quantity, priority, reserve or output limit.');
      check(f.queue.length<QUEUE_LIMIT,'At most four orders per facility.');
      const {good,qty,priority,reserve,limit}=a;
      const id=['plan:v1',f.serial,p.rev+1].join('/');
      f.queue.push({id,good,qty,priority,reserve,limit,done:0});
      // Stable sort keeps equal-priority orders in request order.
      f.queue.sort((a,b)=>b.priority-a.priority);
      return 'Scheduled '+qty+' × '+MATERIALS[good].name+' · '+id+'.';
    }
    case 'stopOrder':
      check(f.queue.some(j=>j.id===a.order),'No such pending order.');
      stop(p,f,a.order);
      return 'Stopped '+a.order+' · inputs returned, processing fees retained.';
    case 'suspendWorks':
      check(typeof a.suspended==='boolean'&&a.suspended!==f.suspended,'No change to suspension.');
      f.suspended=a.suspended;
      return f.id+(f.suspended?' · suspended, inputs retained.':' · resumed.');
    case 'serviceWorks': {
      const cost=serviceCost(f);
      check(cost>0,'No maintenance required.');
      post(p,'maintenance',-cost,f.station,check,f.id);
      f.condition=100;
      return f.id+' · service '+cost+' cr.';
    }
    case 'upgradeWorks': {
      check(valid(MODULES,a.module)&&!f.modules.includes(a.module),'Unknown or already installed module.');
      check(a.module==='storage'||f.capacity>0,'A production line is required.');
      const {name,price}=MODULES[a.module];
      post(p,'upgrades',-price,f.station,check,f.id);
      f.modules.push(a.module);
      if(a.module==='storage')f.storage+=12;
      if(a.module==='capacity')f.capacity++;
      return f.id+' · '+name+' · '+price+' cr.';
    }
    case 'worksShift':
      check(f.station===p.station&&!f.suspended&&f.work.length,'No active local batch.');
      post(p,'shift',-SHIFT_FEE,f.station,check,f.id);
      industrialDay(p);
      return 'Expedited shift · '+SHIFT_FEE+' cr · industrial day '+p.industry.day+'.';
    default:
      check(false,'Unknown production request.');
  }
}

function blocked(p,f,j){
  const r=RECIPES[j.good];
  const output=(f.stock[j.good]??0)+(f.inbound[j.good]??0)+
    f.work.filter(w=>w.good===j.good).length*r.qty;
  if(output+r.qty>j.limit||occupied(f)+r.qty>f.storage)return 'output blocked';
  for(const [good,n] of Object.entries(r.input)){
    if((f.stock[good]??0)<n+j.reserve)return 'awaiting materials';
  }
  return p.enterprise.funds<batchCost(f,j.good)?'awaiting funds':'';
}

function start(p,f,j,index,check){
  const good=j.good,rule=RECIPES[good],fee=batchCost(f,good);
  const id=j.id+'/'+index;
  post(p,'processing',-fee,f.station,check,id);
  for(const [key,n] of Object.entries(rule.input))add(f.stock,key,-n);
  f.work.push({id,order:j.id,good,input:{...rule.input},left:rule.days,fee,start:p.rev+1});
}

function finish(p,f,w){
  const i=p.industry,qty=RECIPES[w.good].qty;
  for(const [key,n] of Object.entries(w.input))add(i.used,key,n);
  add(i.made,w.good,qty);
  add(f.stock,w.good,qty);
  progress(i,w.good,qty);
  const j=f.queue.find(j=>j.id===w.order);
  if(++j.done===j.qty)f.queue.splice(f.queue.indexOf(j),1);
  f.condition-=WEAR;
  remember(f,w,p.rev+1,'completed');
}

// Age only the batches already running at the industrial edge. Then fill
// open lines in title acquisition order and descending local priority. A
// blocked order never prevents a different eligible order from running.
export function productionAdvance(p,check,shift){
  for(const f of facilities(p)){
    if(f.suspended){f.status='suspended';continue;}
    if(shift&&f.work.length){
      for(const w of f.work)if(!--w.left)finish(p,f,w);
      f.work=f.work.filter(w=>w.left);
    }
    if(!f.condition){f.status='maintenance required';continue;}
    const slots=Math.min(f.capacity,Math.floor(f.condition/WEAR));
    let waiting='';
    for(const j of f.queue){
      let n=j.done+reserved(f,j.id);
      while(n<j.qty&&f.work.length<slots){
        const reason=blocked(p,f,j);
        if(reason){waiting||=reason;break;}
        start(p,f,j,++n,check);
      }
    }
    f.status=f.work.length?'processing':waiting||
      (f.recent?.[0]?.result==='completed'?'completed':'idle');
  }
}

export function checkProduction(p,check){
  const ids=new Set();
  for(const f of facilities(p)){
    const lot=catalogue(f.station).find(x=>x.id===f.id);
    const rooms=f.tenure==='lease'?Math.ceil(lot.storage/2):lot.storage;
    check(f.modules.every(k=>valid(MODULES,k)&&(k==='storage'||lot.capacity>0))&&
      new Set(f.modules).size===f.modules.length&&
      f.storage===rooms+addedRooms(f)+(f.modules.includes('storage')?12:0)&&
      f.capacity===lot.capacity+addedLines(f)+Number(f.modules.includes('capacity')),'Invalid installed modules.');
    check(range(f.condition,0,100)&&f.condition%WEAR===0&&typeof f.suspended==='boolean'&&
      f.queue.length<=QUEUE_LIMIT&&f.work.length<=f.capacity&&f.work.length*WEAR<=f.condition&&
      occupied(f)<=f.storage,'Facility over capacity or invalid condition.');
    for(const [good,n] of Object.entries(f.inbound)){
      check(valid(MATERIALS,good)&&range(n,1,f.storage),'Invalid shelf reservation.');
    }
    for(const j of f.queue){
      check(!ids.has(j.id)&&validPlan(f,j)&&range(j.done,0,j.qty-1)&&
        j.done+reserved(f,j.id)<=j.qty,'Invalid production schedule.');
      ids.add(j.id);
    }
    for(const w of f.work){
      const j=f.queue.find(j=>j.id===w.order);
      check(j&&j.good===w.good&&!ids.has(w.id)&&range(w.left,1,RECIPES[w.good].days)&&
        JSON.stringify(w.input)===JSON.stringify(RECIPES[w.good].input),'Invalid work in progress.');
      ids.add(w.id);
    }
  }
}
