// SPDX-License-Identifier: Apache-2.0
import {registryFields,registryOrder,checkRegistry} from './enterprise-registry.js';
import {productionFields,productionOrder,productionAdvance,checkProduction,releaseWork} from './enterprise-production.js';

export const enterpriseFields=Object.freeze({...registryFields,...productionFields,releaseEnterprise:[]});
export function enterpriseOrder(p,a,check,actor){
  check(a.type==='enterpriseCharter'||p.enterprise?.owner===actor,'Register your enterprise first.');
  if(a.type==='releaseEnterprise'){
    check(enterpriseReserve(p),'No outstanding industrial operations.');
    const jobs=releaseWork(p,check);
    return 'Closed '+jobs+' schedules. All pending inputs returned. Paid fees retained.';
  }
  if(Object.hasOwn(productionFields,a.type))return productionOrder(p,a,check);
  return registryOrder(p,a,check,actor);
}
export function enterpriseAdvance(before,p,check){
  productionAdvance(p,check,p.industry.day>before.industry.day);
}
export function checkEnterprise(p,check,actor){
  checkRegistry(p,check,actor);
  checkProduction(p,check);
}
export function enterpriseReserve(p){
  return Number(!!p.enterprise&&Object.values(p.enterprise.facilities).some(f=>f.queue.length>0));
}
