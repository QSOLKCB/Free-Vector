// SPDX-License-Identifier: Apache-2.0
// Exercise the same station projection as the game, capturing the requests
// sent to the desk. Browser navigation and physical collection are separate.
import {expect,test} from 'bun:test';
import {newV3,offers,transact} from '../src/career.js';
import {WORLDS} from '../src/worlds.js';
import {ALL_PORTS} from '../src/orbital-economy.js';
import {depositsFor} from '../src/deposits.js';
import {industryPanel,industryCargo} from '../src/industry-panel.js';
import {industryDesk} from '../src/industry.js';

function post(p,action){
  const result=transact(p,action);
  if(!result.ok)throw Error(result.text);
  return result.player;
}
function enrol(world='cinder'){
  const p=post(newV3(49619),{type:'charter'});
  return post(world==='cinder'?p:post(p,{type:'transfer',id:world}),{type:'industry'});
}
function view(p,workbench,prefs={},surfaceOnly=false){
  const before=structuredClone(p),actions={},selects={},navigation=[],orders=[];
  prefs.workbench=workbench;
  const markets=Object.values(ALL_PORTS).filter(s=>s.world===p.world&&s.id!==p.station);
  const to=markets[0].id;
  const html=industryPanel({
    p,prefs,to,markets,surfaceOnly,text:String,key:id=>'bound-'+id,
    button(id,label,click,why,cls,pressed){
      if(Object.hasOwn(actions,id))throw Error('Repeated control '+id);
      actions[id]={click,why,pressed};
      return label;
    },
    select(id,label,options,pick){
      selects[id]={options,pick};
      return label;
    },
    metric:(label,value)=>label+' '+value,
    selectTab:(...args)=>navigation.push(args),
    perform:(...args)=>orders.push(args)
  });
  expect(html).not.toMatch(/undefined|NaN|Infinity/);
  expect(p).toEqual(before);
  function press(id){
    const action=actions[id];
    expect(action.why).toBeFalsy();
    action.click();
    expect(p).toEqual(before);
  }
  function command(id){
    press(id);
    expect(orders).toHaveLength(1);
    expect(orders[0].slice(1)).toEqual(['industry',to]);
    return orders[0][0];
  }
  return {html,prefs,actions,selects,navigation,orders,press,command,to};
}

test('survey plots a local face without changing the dock bearing or spending credits on inspection',()=>{
  for(const world of Object.keys(WORLDS)){
    const start=enrol(world);
    const desk=view(start,'survey');
    expect(desk.actions['plot-deposit'].why).toContain('cutter');
    desk.press('see-cutter');
    expect(desk.navigation).toEqual([['outfit',desk.to]]);
    expect(desk.prefs.item).toBe('cutter');
    desk.press('see-excavator');
    expect(desk.navigation.at(-1)).toEqual(['shipyard',desk.to]);
    expect(desk.prefs.inspect).toBe('excavator');
    expect(desk.orders).toEqual([]);
    const fitted=post(start,{type:'equip',id:'cutter'});
    const sites=depositsFor(world,fitted.seed);
    for(const domain of ['surface','orbit']){
      const site=sites.find(s=>s.domain===domain);
      const chart=view(fitted,'survey',{deposit:site.id});
      expect(chart.actions.survey.pressed).toBe(true);
      expect(chart.selects.deposit.options.map(([id])=>id)).toEqual(sites.map(s=>s.id));
      expect(chart.selects.deposit.pick).toBe(site.id);
      expect(chart.html).toContain('bound-mine');
      expect(chart.html).toContain('Scan on site');
      chart.press('plot-deposit');
      expect(chart.prefs.marker.pilot).toBe(fitted);
      expect(chart.prefs.marker.site.id).toBe(site.id);
      expect(chart.navigation).toEqual([['overview',chart.to]]);
      expect(chart.orders).toEqual([]);
    }
    expect(view(fitted,'survey',{},true).actions['plot-deposit'].why).toContain('Logbook');
    const job=post(fitted,{type:'accept',id:offers(fitted)[0].id});
    expect(view(job,'survey').actions['plot-deposit'].why).toContain('contract');
  }
});

test('local processing, paid shifts, collection, contract and sale use the displayed material and exact order',()=>{
  const ship=post(enrol(),{type:'equip',id:'cutter'});
  const site=depositsFor(ship.world,ship.seed)[0],id=site.id;
  let p=post(ship,{type:'flight',to:'cinderEast',ticks:18000,kills:0,
    outpost:'cinderEast',hp:ship.hp,ammo:ship.ammo.slice(),lost:false,proof:null,
    mining:{rev:ship.rev,vessel:ship.vessel,lots:[{id,cut:9,taken:9}]}});
  expect(view(p,'survey',{deposit:id}).html).toContain((site.initial-9)+' / '+site.initial);
  expect(industryCargo(p)).toContain('Iron ore × 9');
  const apply=(panel,button,action)=>{
    const request=view(p,panel).command(button);
    expect(request).toEqual(action);
    p=post(p,request);
  };
  const offer=industryDesk(p).offers.find(o=>o.good==='steel');
  apply('pledges','pledge-1',{type:'pledge',id:offer.id});
  expect(view(p,'pledges').actions.fulfil.why).toBeTruthy();
  expect(view(p,'works').actions.shift.why).toBeTruthy();
  for(let n=0;n<4;n++)apply('works','process-steel',{type:'process',good:'steel'});
  const full=view(p,'works');
  expect(full.actions['process-steel'].why).toContain('occupied');
  expect(full.actions['collect-0'].why).toContain('production');
  apply('works','shift',{type:'shift'});
  const receipts=p.industry.jobs.map(j=>j.id);
  for(const id of receipts)apply('works','collect-0',{type:'collect',id});
  expect(view(p,'works').actions['collect-0']).toBeUndefined();
  apply('pledges','fulfil',{type:'fulfil',id:offer.id});
  expect(view(p,'exchange',{lots:'4'}).actions['deliver-steel'].why).toBeTruthy();
  const quote=view(p,'exchange',{lots:'3',buyer:'cinderWest'});
  expect(quote.selects.buyer.pick).toBe('cinderWest');
  expect(quote.command('deliver-steel')).toEqual({type:'deliver',good:'steel',qty:3});
  expect(p.industry.hold).toEqual({iron:1,steel:3});
});
