// SPDX-License-Identifier: Apache-2.0
import {registryFields,registryOrder,checkRegistry} from './enterprise-registry.js';
import {productionFields,productionOrder,productionAdvance,checkProduction,releaseWork} from './enterprise-production.js';

import {transportFields,transportOrder,checkTransport,releaseTransport,hasTransport} from './enterprise-transport.js';

export const enterpriseFields=Object.freeze({...registryFields,...productionFields,...transportFields,releaseEnterprise:[]});
export function enterpriseOrder(p,a,check,actor){
  check(a.type==='enterpriseCharter'||p.enterprise?.owner===actor,'Register your enterprise first.');
  if(a.type==='releaseEnterprise'){
    check(enterpriseReserve(p),'No outstanding industrial operations.');
    const jobs=releaseWork(p,check);
    releaseTransport(p,check);
    // New public orders can be interrupted remotely, even with no cargo
    // space. Their original bin becomes a collection point for the inputs.
    const bins=p.industry.jobs.filter(j=>j.protected&&j.ready>p.industry.day);
    for(const j of bins){j.ready=p.industry.day;j.returned=true;}
    if(bins.length)return 'Closed '+jobs+' schedules and recalled freight. Inputs held for pickup at '+bins.map(j=>j.id).join(', ')+'. Fees retained.';
    return 'Closed '+jobs+' schedules and recalled outstanding freight. Returned inputs and released escrow. Paid fees retained.';
  }
  if(Object.hasOwn(transportFields,a.type))return transportOrder(p,a,check);
  if(Object.hasOwn(productionFields,a.type))return productionOrder(p,a,check);
  return registryOrder(p,a,check,actor);
}
export function enterpriseAdvance(before,p,check){
  productionAdvance(p,check,p.industry.day>before.industry.day);
}
export function checkEnterprise(p,check,actor){
  checkRegistry(p,check,actor);
  checkProduction(p,check);
  checkTransport(p,check);
}
export function enterpriseReserve(p){
  return Number(!!p.enterprise&&(hasTransport(p)||p.industry.jobs.some(j=>j.protected&&j.ready>p.industry.day)||
    Object.values(p.enterprise.facilities).some(f=>f.queue.length>0)));
}
