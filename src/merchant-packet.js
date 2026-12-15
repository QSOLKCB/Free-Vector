// SPDX-License-Identifier: Apache-2.0
// All orbital lots use one departure calendar, identity, carrier and terminal
// statement. Production reservations have no merchant ship until loading.
export const MAX_RECEIPTS=33; // 14 lane + 14 feeder + 4 jump + 1 personal
export function merchantCarrier(p,s){
  const fleet=s.from==='veil'||s.to==='veil'?'titan':
    s.from==='reach'||s.to==='reach'?'longhaul':'packet';
  return ['carrier:v1',fleet,s.id].join('/');
}
export function packetRisk(p,from,day=p.day){
  const elapsed=day-p.merchant.epoch;
  return from.endsWith('West')?elapsed%3===1:elapsed%4===3;
}
export function packet(p,{from,to,good,qty,value}){
  const rev=p.rev+1,id=['merchant:v1',p.seed,rev,from,to,good].join('/');
  return {id,carrier:merchantCarrier(p,{id,from,to}),from,to,good,qty,value,
    rev,due:p.day+1,threat:packetRisk(p,from),custody:'transit'};
}
export function record(p,s,result){
  const recent=p.merchant.recent;
  recent.unshift({id:s.id,from:s.from,to:s.to,good:s.good,qty:s.qty,
    carrier:s.carrier,departure:s.rev,day:p.day,receipt:p.rev+1,paid:0,refund:0,fee:0,
    delivered:0,lost:0,salvage:0,returned:0,recovered:0,...result});
  recent.length=Math.min(MAX_RECEIPTS,recent.length);
}
