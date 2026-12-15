// SPDX-License-Identifier: Apache-2.0
// The board is deliberately a projection. Only its provided transaction and
// flight callbacks may cross the boundary into the log or simulation.
import {expect, test} from 'bun:test';
import {campaignBoard} from '../src/sovereign-board.js';
import {newV3, transact} from '../src/career.js';
import {restoreGalactic} from '../src/galactic-log.js';
import {CHAPTERS, ENDINGS, OPERATIONS} from '../src/sovereign-story.js';

const saved=async name=>restoreGalactic(await Bun.file(
  new URL('../evidence/fv-007/playthroughs/'+name+'.json',import.meta.url)).text());
function panel(p,prefs={},canCampaign=true){
  const buttons={},launches=[],orders=[],tabs=[];
  const before=JSON.stringify(p);
  const html=campaignBoard({
    p,prefs,receipts:[],canCampaign,to:'pad',key:n=>n,text:String,
    button(id,label,fn,why,cls,pressed){
      expect(buttons[id]).toBeUndefined();
      buttons[id]={fn,pressed,why};
      return '<button id="'+id+'">'+label+'</button>';
    },
    selectTab:(...args)=>tabs.push(args),sortie:options=>launches.push(options),
    perform:(...args)=>orders.push(args)
  });
  expect(html).not.toMatch(/undefined|NaN|Infinity|\[object Object\]/);
  expect(JSON.stringify(p)).toBe(before);
  const button=id=>buttons['cs-'+id];
  function click(id){
    expect(button(id).why).toBeFalsy();
    button(id).fn();
    expect(JSON.stringify(p)).toBe(before);
  }
  return {html,buttons,button,click,launches,orders,tabs};
}

test('the case can be ignored and an accepted assignment stays behind the launch boundary',()=>{
  const fresh=newV3(932);
  const offer=panel(fresh);
  offer.click('pass');
  expect(offer.tabs).toEqual([['overview','pad']]);
  expect(offer.orders).toEqual([]);
  expect(panel(fresh,{},false).button('open').why).toContain('capacity');
  const opened=transact(fresh,{type:'campaignStart',rev:fresh.rev}).player;
  const desk=panel(opened);
  desk.click('take');
  expect(desk.orders).toEqual([[{type:'campaignAccept',op:'cs01',rev:1},'campaign','pad']]);
  const accepted=transact(opened,desk.orders[0][0]).player;
  expect(panel(accepted,{},false).button('launch').why).toContain('capacity');
  const prefs={};
  panel(accepted,prefs).click('wing');
  panel(accepted,prefs).click('assist');
  const selected=panel(accepted,prefs);
  selected.click('launch');
  expect(selected.launches).toEqual([{peaceful:true,wing:false,assist:false}]);
  expect(selected.orders).toEqual([]);
  expect(selected.button('take')).toBeUndefined();
  const other=transact(opened,{type:'transfer',id:'iskra'}).player;
  const away=transact(other,{type:'campaignAccept',op:'cs01',rev:other.rev}).player;
  const route=panel(away);
  expect(route.button('launch')).toBeUndefined();
  route.click('route');
  expect(route.tabs).toEqual([['system','pad']]);
});

test('pending disclosure presents all three counteroffers without presuming a choice',async()=>{
  const {player}=await saved('first-decision');
  const hearing=panel(player);
  expect(hearing.html).toContain(CHAPTERS[0].question);
  for(const [i,choice] of OPERATIONS[2].choices.entries()){
    expect(hearing.button('choice-'+i).why).toBeFalsy();
    expect(hearing.html).toContain(choice.summary);
  }
  expect(hearing.button('launch')).toBeUndefined();
  const copy=panel(player,{caseView:{page:'evidence'}});
  expect(copy.html).toContain(OPERATIONS[2].evidence.title);
  expect(copy.button('seal')).toBeDefined();
  expect(copy.orders).toEqual([]);
});

test('the archive can revisit every filed operation without writing a receipt',async()=>{
  for(const ending of ENDINGS){
    const {player}=await saved(ending.id+'-pilot');
    const finish=panel(player);
    expect(finish.html).toContain(ending.title);
    finish.click('sandbox');
    expect(finish.orders).toEqual([]);
    for(const page of ['factions','frontier','log']){
      const view=panel(player,{caseView:{page}});
      expect(view.button('take')).toBeUndefined();
      expect(view.button('launch')).toBeUndefined();
    }
    for(const op of OPERATIONS){
      const chapter=panel(player,{caseView:{page:'chapters',id:op.id,chapter:op.chapter}},false);
      chapter.click('replay');
      expect(chapter.orders).toEqual([]);
      expect(chapter.launches).toEqual([{peaceful:true,assist:true,wing:true,practice:op.id}]);
      const file=panel(player,{caseView:{page:'evidence',id:op.id}});
      expect(file.button('seal')).toBeUndefined();
      expect(file.html).toContain(op.evidence.claim);
      expect(file.html).toContain(player.sovereignty.decisions[op.chapter-1].summary);
    }
  }
});
