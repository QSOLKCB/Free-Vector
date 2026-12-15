// SPDX-License-Identifier: Apache-2.0
import {registryFields,registryOrder,checkRegistry} from './enterprise-registry.js';
export const enterpriseFields=registryFields;
export function enterpriseOrder(p,a,check,actor){
  check(a.type==='enterpriseCharter'||p.enterprise?.owner===actor,'Register your enterprise first.');
  return registryOrder(p,a,check,actor);
}
export function enterpriseAdvance(){}
export function checkEnterprise(p,check,actor){
  checkRegistry(p,check,actor);
}
export function enterpriseReserve(p){
  return 0;
}
