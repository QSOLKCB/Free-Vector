// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {order,summariseProfile,workRecord} from '../scripts/observatory-cpu.js';

test('CPU trials counterbalance process order and separate sampling from wall comparisons',()=>{
  const plan=order(3,true);
  expect(plan.length).toBe(12);
  expect(plan.filter(t=>!t.sampled).map(t=>t.arm)).toEqual([
    'reference','candidate','candidate','reference','reference','candidate']);
  expect(plan.filter(t=>t.sampled).map(t=>t.arm)).toEqual([
    'candidate','reference','reference','candidate','candidate','reference']);
  expect(order(1,false)).toEqual([
    {round:1,arm:'candidate',sampled:false},{round:1,arm:'candidate',sampled:true}]);
  for(const bad of [0,1.1,-1,11,NaN])expect(()=>order(bad,true)).toThrow();
});

test('CPU samples have exclusive owners including native leaves and unattributed frames',()=>{
  const node=(id,url,functionName,children)=>({id,callFrame:{url,functionName,lineNumber:5},children});
  const nodes=[node(1,'','root',[2]),node(2,'/test/capital.js','battleTick',[3]),
    node(3,'/test/capital-hulls.js','segmentHit',[4]),node(4,'','max')];
  const report=summariseProfile({nodes,samples:[1,2,3,4,4]});
  expect([report.groups.other,report.groups.fleet,report.groups.collision]).toEqual([1,1,3]);
  expect(Object.values(report.groups).reduce((a,b)=>a+b,0)).toBe(report.samples);
  expect(JSON.stringify(report)).not.toContain('/test');
  for(const samples of [[],[10]])expect(()=>summariseProfile({nodes,samples})).toThrow();
});

test('CPU comparison binds workload order, receipts and digests independent of elapsed cost',()=>{
  const rows=['sunrise','destruction','campaign','combat','jump','terrain','controller','ledger','presentation']
    .map(id=>({id,receipt:{ticks:10},wallMs:1,sha256:'a'.repeat(64)}));
  const record=workRecord(rows);
  expect(workRecord(rows.map(r=>({...r,wallMs:80})))).toEqual(record);
  expect(workRecord(rows.map(r=>({...r,sha256:'b'.repeat(64)})))).not.toEqual(record);
  expect(workRecord(rows.map(r=>({...r,receipt:{ticks:9}})))).not.toEqual(record);
  expect(()=>workRecord(rows.slice(1))).toThrow();
  expect(()=>workRecord([...rows,rows[0]])).toThrow();
  expect(()=>workRecord(rows.reverse())).toThrow();
});
