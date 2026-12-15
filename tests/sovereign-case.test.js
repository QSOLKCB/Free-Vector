// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {TRUST,openCase,request,frontier,checkCase} from '../src/sovereign-case.js';
const guard=(ok,m)=>{if(!ok)throw Error(m);};
const ops=[{id:'one',choices:[{id:'seal'}]},{id:'two',choices:[]}];
test('independent registration and stale or out-of-order requests',()=>{
  expect(request(null,ops,{type:'campaignStart',rev:18},18,guard)).toEqual({start:true});
  const c=openCase(18);
  checkCase(c,guard);
  expect(c.fund).toBe(TRUST);
  expect(frontier(c,ops).op).toBe(ops[0]);
  for(const x of [{type:'campaignStart'},{type:'campaignAccept',rev:4},{type:'campaignAccept',op:'two'},
    {type:'campaignFlight'},{type:'campaignDecline'},{type:'campaignDecide',choice:'seal'}]){
    expect(()=>request(c,ops,{rev:19,op:'one',...x},19,guard)).toThrow();
  }
  expect(c).toEqual(openCase(18));
});
test('a sealed file needs the matching chapter choice, and cash requires a matching receipt',()=>{
  const c=openCase(0);
  c.receipts.push({op:'one',rev:3,reward:25});
  c.evidence.push({id:'record',op:'one',rev:3,state:'sealed'});
  expect(()=>checkCase(c,guard)).toThrow();
  c.fund-=25;c.paid=25;
  checkCase(c,guard);
  const get=choice=>request(c,ops,{type:'campaignDecide',op:'one',rev:3,choice},3,guard);
  expect(frontier(c,ops).op).toBeNull();
  expect(()=>get('other')).toThrow();
  expect(get('seal').choice).toBe(ops[0].choices[0]);
  c.evidence[0].state='seal';
  expect(frontier(c,ops).op).toBe(ops[1]);
  expect(()=>get('seal')).toThrow();
  c.rep.bond=101;
  expect(()=>checkCase(c,guard)).toThrow();
});
