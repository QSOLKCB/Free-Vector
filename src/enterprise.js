// SPDX-License-Identifier: Apache-2.0
import {regionFields,regionOrder,regionAdvance,checkRegion} from './region.js';
import {colonyFields,colonyOrder,colonyAdvance,checkColonies} from './colony.js';
import {admiralFields,admiralOrder,admiralAdvance,checkAdmiral} from './admiral.js';
import {registryFields,registryOrder,checkRegistry} from './enterprise-registry.js';
import {productionFields,productionOrder,productionAdvance,checkProduction,releaseWork} from './enterprise-production.js';

import {transportFields,transportOrder,checkTransport,releaseTransport,hasTransport} from './enterprise-transport.js';

export const enterpriseFields=Object.freeze({...regionFields,...colonyFields,...admiralFields,...registryFields,...productionFields,...transportFields,releaseEnterprise:[]});
export function enterpriseOrder(p,a,check,actor){
  check(a.type==='enterpriseCharter'||p.enterprise?.owner===actor,'Register your enterprise first.');
  if(Object.hasOwn(regionFields,a.type))return regionOrder(p,a,check);
  if(Object.hasOwn(colonyFields,a.type))return colonyOrder(p,a,check);
  if(a.type==='disposeWorks')check(!p.enterprise.facilities[a.id]?.site,'Cannot dispose of a secured development.');
  if(Object.hasOwn(admiralFields,a.type))return admiralOrder(p,a,check);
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
export function enterpriseAdvance(before,p,check,action){
  admiralAdvance(before,p,action,check);
  colonyAdvance(before,p,action);
  regionAdvance(before,p,action,check);
  productionAdvance(p,check,p.industry.day>before.industry.day);
}
export function checkEnterprise(p,check,actor){
  checkRegion(p,check);
  checkColonies(p,check);
  checkAdmiral(p,check);
  checkRegistry(p,check,actor);
  checkProduction(p,check);
  checkTransport(p,check);
}
export function enterpriseReserve(p){
  return Number(!!p.enterprise&&(!!p.regional?.job||!!p.command?.roster.length||hasTransport(p)||p.industry.jobs.some(j=>j.protected&&j.ready>p.industry.day)||
    Object.values(p.enterprise.facilities).some(f=>f.queue.length>0||f.site?.work)));
}
