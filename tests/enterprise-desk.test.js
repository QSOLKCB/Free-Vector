// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {readFileSync} from 'node:fs';
import {transact} from '../src/career.js';
import {enterprisePanel} from '../src/enterprise-desk.js';
import {catalogue} from '../src/enterprise-registry.js';
import {transportQuote} from '../src/enterprise-transport.js';

const load=()=>JSON.parse(readFileSync(new URL('../evidence/fv-006d/voyage/orbital.json',import.meta.url))).player;
const complex='complex/cinderEast';
function admit(p,type,fields={}){
  const result=transact(p,{type,...fields});
  expect(result.ok,result.text).toBe(true);
  return result.player;
}
function project(p,page,selection={}){
  const controls=new Map(),selectors=new Map(),steps=[];
  const before=structuredClone(p);
  const html=enterprisePanel({p,prefs:{epHere:p.station,epOwner:p.enterprise?.owner,epPage:page,...selection},
    button:(id,label,run,reason)=>{
      expect(controls.has(id)).toBe(false);
      controls.set(id,{run,reason});
      return label;
    },
    select:(id,label,choices,selected)=>{
      expect(selectors.has(id)).toBe(false);
      expect(choices.some(([key])=>key===selected)).toBe(true);
      selectors.set(id,choices);
      return label;
    },metric:(a,b)=>a+' '+b,text:String,tabs:{overview:true,industry:true,merchant:true,system:true},
    selectTab:(...args)=>steps.push(args),perform:()=>{throw Error('A projection submitted an order');}});
  expect(html).not.toMatch(/undefined|NaN|Infinity/);
  expect(p).toEqual(before);
  return {html,controls,selectors,steps};
}
function captain(){
  return admit(admit(load(),'merchantCharter'),'enterpriseCharter');
}
test('Optional registration explains missing prerequisites and all six enterprise pages are read-only',()=>{
  const before=load();
  const intro=project(before);
  expect(intro.controls.get('ep-join').reason).toContain('Traders');
  intro.controls.get('ep-traders').run();
  expect(intro.steps[0][0]).toBe('merchant');
  let p=captain();
  const pages=['overview','dealer','stock','work','shipping','accounts'];
  for(const page of pages)project(p,page);
  const dealer=project(p,'dealer');
  expect(dealer.selectors.get('epOffer').length).toBe(catalogue(p.station).length);
  expect(dealer.selectors.get('epRegion').length).toBe(7);
  const remote=project(p,'dealer',{epRegion:'iskra',epStation:'iskraEast'});
  expect(remote.controls.get('ep-buy').reason).toContain('gate');
  p=admit(p,'acquireWorks',{id:complex,tenure:'lease'});
  p=admit(p,'acquireWorks',{id:'warehouse/cinderEast',tenure:'buy'});
  for(const epFacility of Object.keys(p.enterprise.facilities)){
    for(const page of pages)project(p,page,{epFacility});
  }
  const warehouse=project(p,'work',{epFacility:'warehouse/cinderEast'});
  expect(warehouse.controls.has('ep-schedule')).toBe(false);
  expect(project(p,'work',{epFacility:complex}).selectors.get('epProduct').length).toBe(8);
});

test('A pending batch displays shortages, reserved inputs and the single terminal recovery action',()=>{
  let p=admit(captain(),'acquireWorks',{id:complex,tenure:'buy'});
  p=admit(p,'schedule',{id:complex,good:'steel',qty:1,priority:1,reserve:0,limit:3});
  const shortage=project(p,'work');
  expect(shortage.html).toContain('2 short');
  expect(shortage.html).toContain('Awaiting materials');
  p=admit(p,'storeLots',{from:'hold',to:complex,good:'iron',qty:2});
  expect(project(p,'work').html).toContain('Awaiting funds');
  p=admit(p,'fundEnterprise',{amount:500});
  expect(project(p,'work').html).toContain('2 × Iron ore reserved');
  expect(project(p,'accounts').controls.get('ep-release').reason).toBe('');
  p=admit(p,'worksShift',{id:complex});
  expect(project(p,'work').html).toContain('Completed');
  expect(project(p,'accounts').controls.get('ep-release').reason).not.toBe('');
  const q=transportQuote(p,complex,'sale','steel',1);
  p=admit(p,'enterpriseSupply',{id:complex,kind:'sale',good:'steel',qty:1,target:'',offer:q.offer});
  const freight=project(p,'shipping');
  expect(freight.html).toContain(p.enterprise.agreement.id);
  expect(freight.controls.get('ep-cancel').reason).toBe('');
  expect(project(p,'accounts').controls.get('ep-release').reason).toBe('');
});
