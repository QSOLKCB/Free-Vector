// SPDX-License-Identifier: Apache-2.0
// Generated ledger fixtures vary the officer, hull, amount, lot
// size and terminal branch. Flight timing belongs to the separate voyage.
import assert from 'node:assert/strict';
import {transact} from '../src/career.js';
import {checkpoint} from './enterprise-voyage.js';
import {duty,shop} from './command-voyage.js';
import voyage from '../evidence/fv-012/enterprise-voyage.json';
export const returnLeg=voyage.rows.at(-4).entry.action;
export function treasury(p){
  const a=p.enterprise.agreement;
  return p.credits+p.enterprise.funds+Object.values(p.markets).reduce((n,m)=>n+m.credits,0)+
    [...p.merchant.transit,...p.merchant.feeds].reduce((n,t)=>n+t.value,0)+
    (a?a.fee+a.value:0)+(p.command?.roster??[]).reduce((n,r)=>n+r.balance,0);
}
export function history(player){
  let p=player;
  const send=(action,ok=true)=>{
    const result=transact(p,action);
    assert.equal(result.ok,ok,action.type+' · '+result.text);
    if(!ok)assert.equal(result.player,p);
    p=result.player;
    return p;
  };
  return {send,p:()=>p};
}
export async function study(){
  const base=JSON.parse(await checkpoint(398)).player;
  const outcomes={cancel:0,recall:0,lost:0,paid:0};
  const serial=base.vessel,heavy=base.capital.ships[0].id;
  for(let seed=1;seed<=1000;seed++){
    const offset=Math.imul(seed,2654435761)>>>0,qty=1+(offset>>>16)%2;
    const captain=offset%3?'lina':'kim',wage=captain==='lina'?12:10,fund=120+offset%10000;
    const {p,send}=history(base);
    const cash=treasury(p());
    send({type:'buyShip',id:offset%5?'pathfinder':'mule'});
    const id=p().vessel;
    send({type:'switch',id:serial});
    send({type:'commission'});
    send({type:'hire',captain});
    send({type:'assign',captain,serial:heavy},false);
    send({type:'assign',captain,serial:id});
    send({type:'assign',captain,serial:id},false);
    send({type:'switch',id},false);
    send(duty(id,'sale',shop,'truss',qty));
    assert.equal(p().command.roster[0].order.phase,'queued');
    send({type:'provision',serial:id,amount:fund});
    send({type:'bunker',serial:id});
    const a=p().enterprise.agreement;
    assert.equal(a.operator,id);
    assert.equal(p().command.roster[0].balance,fund-24-wage-5);
    assert.equal(p().enterprise.facilities[shop].stock.truss??0,2-qty);
    assert.equal(treasury(p()),cash);
    const branch=offset%4;
    if(branch===0)send({type:'recall',serial:id});
    else{
      send(returnLeg);
      const packet=p().merchant.transit.find(s=>s.operator===id);
      assert.equal(packet.qty,qty);
      assert.equal(packet.carrier,id);
      if(branch===1)send({type:'recall',serial:id});
      else{
        if(branch===3){
          send({type:'hire',captain:'oru'});
          send({type:'assign',captain:'oru',serial:heavy});
          send({type:'provision',serial:heavy,amount:120});
          send({type:'bunker',serial:heavy});
          send(duty(heavy,'escort'));
        }
        send(returnLeg);
      }
    }
    const r=p().command.recent.find(x=>x.serial===id),paid=branch===3;
    assert.equal(r.result,['recalled','recalled','incident','complete'][branch]);
    assert.equal(p().hangar[0].station,paid?'cinderWest':'cinderEast');
    assert.equal(p().enterprise.funds,base.enterprise.funds-(branch?45+qty*15:0)+(paid?a.value:0));
    assert.equal(p().industry.lost.truss??0,Number(branch===2));
    assert.equal(p().merchant.salvage.filter(s=>s.industrial).length,Number(branch===2&&qty===2));
    assert.equal(treasury(p()),cash);
    send({type:'recall',serial:id},false);
    send({type:'standDown',serial:id});
    send({type:'dismiss',captain});
    assert.equal(treasury(p()),cash);
    outcomes[['cancel','recall','lost','paid'][branch]]++;
  }
  return {fixtures:'synthetic from FV-012 rev 398',ownership:1000,command:1000,custody:1000,settlement:1000,outcomes};
}
if(import.meta.main)console.log(JSON.stringify(await study()));
