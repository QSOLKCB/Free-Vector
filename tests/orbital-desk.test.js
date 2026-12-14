// SPDX-License-Identifier: Apache-2.0
// Pure station projections and synthetic controls. The packaged voyage
// covers WebGL, the browser DOM, storage and actual flight separately.
import {expect,test} from 'bun:test';
import {newV3,transact,offers,priceAt} from '../src/career.js';
import {PilotReader,readProfile,applyProfile} from '../src/pilot-devices.js';
import {stepMenu} from '../src/port-controls.js';
import {orbitPanel} from '../src/orbital-chart.js';
import {WORLDS} from '../src/worlds.js';
import {stationFor} from '../src/orbit.js';
import {NETWORK_PORTS} from '../src/orbital-economy.js';
import {showPort} from '../src/port-ui.js';
import {createGame,step} from '../src/sim.js';

function order(p,action){
  const r=transact(p,action);
  expect(r.ok).toBe(true);
  return r.player;
}
function syntheticDock(p,id){
  const relay=id==='orbit';
  return order(p,{type:'flight',to:relay?WORLDS[p.world].hub:id,ticks:18000,kills:0,
    outpost:relay?stationFor(p.world).id:id,hp:p.hp,ammo:p.ammo.slice(),lost:false,proof:null});
}

// Project each panel disabled, without a rendering context, to check the
// same labels, displayed trades and remaining choices as a pending order.
function inspect(player,tab,options={}){
  const original=globalThis.document;
  try{
    const root={contains:()=>false,querySelector:()=>null,querySelectorAll:()=>[]};
    const noop=()=>{};
    const ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(4*w*h)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
      createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
    globalThis.document={createElement:()=>({getContext:()=>ctx,toDataURL:()=>''})};
    showPort(root,{player,tab,busy:true,...options})();
    const html=root.innerHTML;
    expect(html).not.toMatch(/undefined|NaN|Infinity/);
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    return html;
  }finally{globalThis.document=original;}
}

test('charter preserves service-only outposts and enables all 14 independent trading desks',()=>{
  for(const world of Object.values(WORLDS)){
    const fresh=newV3(49619);
    const source=world.id==='cinder'?fresh:order(fresh,{type:'transfer',id:world.id});
    expect(inspect(source,'orbit')).not.toContain('port-tab-orbit');
    expect(inspect(source,'market')).not.toContain('value="'+world.id+'East"');
    expect(inspect(source,'outfit')).not.toContain('port-item-pulsar');
    expect(inspect(source,'shipyard')).not.toContain('port-inspect-titan');
    const charted=order(source,{type:'charter'});
    expect(inspect(charted,'market')).toContain('value="'+world.id+'East"');
    expect(inspect(charted,'overview',{to:world.id+'West'})).toContain('Launch to orbit');
    const relay=syntheticDock(source,'orbit');
    expect(inspect(relay,'overview')).toContain('port-charter');
    const connected=order(relay,{type:'charter'});
    const old=inspect(connected,'overview');
    expect(old).not.toContain('port-tab-market');
    expect(old).toContain('port-tab-orbit');
    for (const side of ['West','East']){
      const id=world.id+side;
      expect(old).toContain('value="'+id+'"');
      const p=syntheticDock(connected,id);
      const before=structuredClone(p),target=NETWORK_PORTS[id].partner;
      const view=inspect(p,'overview');
      expect(view).toContain('port-tab-market');
      expect(view).not.toContain('port-charter');
      expect(view).toContain('Trade lane');
      expect(view).toContain('2.5 km');
      expect(view).toContain('6.2 km');
      expect(view).toContain('value="'+target+'" selected');
      expect(view).not.toContain('value="'+id+'"');
      expect(inspect(p,'system')).not.toContain('id="port-transfer"');
      expect(inspect(p,'orbit')).toContain('data-node="orbit"');
      expect(inspect(p,'market')).toContain('port-sell-'+NETWORK_PORTS[id].importGood);
      expect(inspect(p,'outfit')).toContain('port-item-daystar');
      expect(inspect(p,'shipyard')).toContain('port-inspect-titan');
      expect(inspect(p,'intel')).toContain('1 found');
      expect(inspect(p,'log')).toContain('/ 39');
      const blocked=inspect(p,'contracts',{canBookOrbit:false});
      expect(blocked).toContain('Reserve space for delivery and descent');
      expect(inspect(p,'overview',{surfaceOnly:true})).not.toContain('value="'+target+'"');
      const active=order(p,{type:'accept',id:offers(p)[0].id});
      expect(inspect(active,'overview')).toContain('Contract destination');
      expect(inspect(active,'contracts')).toContain('port-abandon');
      expect(p).toEqual(before);
    }
  }
});

test('the first trading run pays only on docking and sale, including one physical lane',()=>{
  let p=newV3(49619);
  const apply=action=>{p=order(p,action);};
  function cross(to,entries){
    const original=structuredClone(p);
    const flight=createGame(p.seed,'career',{player:p,ascension:true,to,density:'peaceful'});
    while(flight.status==='flying'&&flight.tick<25000)step(flight,{throttle:1,boost:true});
    expect(flight.status).toBe('won');
    expect(flight.career.laneEntries).toBe(entries);
    expect(p).toEqual(original);
    apply(flight.career.action);
    expect(p.berth.id).toBe(to);
  }
  apply({type:'charter'});
  apply({type:'buy',good:'machinery',qty:5});
  expect(p.credits).toBe(2500-515);
  cross('cinderWest',0);
  apply({type:'sell',good:'machinery',qty:5});
  expect(p.credits).toBe(1985+2840);
  apply({type:'equip',id:'pulsar'});
  apply({type:'buy',good:'fuel',qty:5});
  apply({type:'accept',id:offers(p)[0].id});
  expect(p.credits).toBe(4825-850-190);
  expect(p.mission.qty).toBe(4);
  cross('cinderEast',1);
  expect(p.credits).toBe(3785+2090);
  expect(p.cargo.fuel).toBe(5);
  apply({type:'sell',good:'fuel',qty:5});
  expect(p.credits).toBe(5875+910);
});

test('orbital selection reads live bids, dealer locations and stored kits without placing any orders',()=>{
  const chartered=order(newV3(49619),{type:'charter'});
  const west=syntheticDock(chartered,'cinderWest');
  const p=order(west,{type:'store',id:'fusion'});
  const before=structuredClone(p);
  const render=(focus,modal={})=>{
    const actions={},moves=[];
    const html=orbitPanel({p,prefs:{focus},to:'pad',button:(id,label,run,reason)=>{
      actions[id]={run,reason};
      return label;
    },select:(id,label,list,selected)=>{
      expect(list.map(([key])=>key)).toEqual(['cinderWest','cinderEast','orbit']);
      expect(selected).toBe(focus);
      return label;
    },selectTab:(...args)=>moves.push(args),metric:(_,v)=>String(v),...modal});
    return {html,actions,moves};
  };
  const local=render('cinderWest');
  expect(local.html).toContain('Stored here');
  expect(local.html).toContain('Pulsar');
  expect(local.html).toContain('Sell '+priceAt(p,p.station,'machinery').sell+' cr');
  const other=render('cinderEast');
  expect(other.html).toContain('Titan Hauler');
  expect(other.html).not.toContain('Stored here');
  other.actions.bearing.run();
  expect(other.moves).toEqual([['overview','cinderEast']]);
  expect(render('orbit',{surfaceOnly:true}).actions.bearing.reason).toContain('capacity');
  expect(p).toEqual(before);
});

test('standard and mixed-device triggers need fresh activation after orbital chart transitions and hotplug',()=>{
  const before=readProfile();
  try{
    for(const mixed of [false,true]){
      const pad={id:'stick',index:0,mapping:mixed?'':'standard',axes:[0,0],
        buttons:Array.from({length:16},()=>({value:0}))};
      const aux={id:'throttle',index:1,mapping:'',buttons:[{value:0}],axes:[]};
      const confirm=mixed?aux.buttons[0]:pad.buttons[0];
      const devices=mixed?[
        {id:pad.id,index:0,axes:[],buttons:[{index:15,flight:'next',menu:'right'}]},
        {id:aux.id,index:1,axes:[],buttons:[{index:0,flight:'fire',menu:'use'}]}
      ]:[];
      applyProfile({version:1,devices});
      const reader=new PilotReader(),pads=mixed?[pad,aux]:[pad];
      reader.sample(pads,'flight');
      confirm.value=1;
      expect(reader.sample(pads,'flight').held.has('fire')).toBe(true);
      const p=order(newV3(49619),{type:'charter'});
      const host={ownerDocument:{querySelector:()=>null},querySelectorAll:()=>[field,bearing]};
      const control=kind=>({matches:q=>q===kind,getClientRects:()=>[{}],closest:()=>null,
        focus(){host.ownerDocument.activeElement=this;},scrollIntoView(){}});
      const bearing=control('button'),field={...control('select'),length:3,selectedIndex:0};
      const moves=[],prefs={focus:'cinderWest'};
      const render=()=>orbitPanel({p,prefs,button:(id,label,run)=>{
        if(id==='bearing')bearing.click=run;
        return label;
      },select:(id,label,list)=>{
        field.dispatchEvent=e=>{
          if(e.type==='change'){prefs.focus=list[field.selectedIndex][0];render();}
        };
        return label;
      },selectTab:(...args)=>moves.push(args),metric:String});
      render();
      const send=(context=host,devices=pads)=>stepMenu(reader.sample(devices,context),host,()=>{});
      bearing.focus();
      send();send();
      expect(moves).toHaveLength(0);
      confirm.value=0;send();
      field.focus();
      pad.buttons[15].value=1;
      send();send();
      expect(prefs.focus).toBe('cinderEast');
      pad.buttons[15].value=0;
      bearing.focus();
      const next={};
      confirm.value=1;send(next);
      send(next,[]);send(next);
      expect(moves).toHaveLength(0);
      confirm.value=0;send(next);
      confirm.value=1;send(next);send(next);
      expect(moves).toEqual([['overview','cinderEast']]);
    }
  }finally{applyProfile(before);}
});
