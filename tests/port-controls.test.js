// SPDX-License-Identifier: Apache-2.0
import {expect, test} from 'bun:test';
import {PilotGamepad, stepMenu} from '../src/port-controls.js';

function pad(...keys) {
  return {
    mapping:'standard', connected:true, id:'simulated', index:2,
    buttons:Array.from({length:16},(_,i)=>({value:keys.includes(i)?1:0})),
    axes:[0,0,0,0],
  };
}

test('Dock controller arms only after neutral, even on reconnect or handover',()=>{
  const c=new PilotGamepad(), neutral=pad(), held=pad(0);
  expect(c.sample([held]).pressed.size).toBe(0);
  c.sample([{...neutral,axes:[0,.4,0,0]}]);
  expect(c.sample([held]).pressed.size).toBe(0);
  c.sample([null,{...held,mapping:''},neutral]);
  expect(c.sample([held]).pressed.has('use')).toBe(true);
  expect(c.sample([held]).pressed.size).toBe(0);
  c.sample([neutral]);
  expect(c.sample([{...held,index:3}]).pressed.size).toBe(0);
  c.sample([]);
  expect(c.sample([held]).pressed.size).toBe(0);
  c.sample([neutral]);
  c.reset();
  expect(c.sample([held]).pressed.size).toBe(0);
  c.sample([{...neutral,connected:false}]);
  expect(c.sample([held]).pressed.size).toBe(0);
});

test('Only vertical navigation repeats. Horizontal and purchase use press edges',()=>{
  const c=new PilotGamepad();
  c.sample([pad()]);
  const down=pad(13);
  expect(c.sample([down],35).nav).toBe(1);
  expect(c.sample([down],434).nav).toBe(0);
  expect(c.sample([down],435).nav).toBe(1);
  expect(c.sample([down],584).nav).toBe(0);
  expect(c.sample([down],585).nav).toBe(1);
  expect(c.sample([{...pad(),axes:[0,-.8]}],600).nav).toBe(-1);
  expect(c.sample([pad(15)],650).horizontal).toBe(1);
  expect(c.sample([pad(15)],1650).horizontal).toBe(0);
  expect(c.sample([pad(14)],1700).horizontal).toBe(-1);
  expect(c.sample([pad(0)],1710).pressed.has('use')).toBe(true);
  expect(c.sample([pad(0)],3000).pressed.has('use')).toBe(false);
});

test('Tabs, selectors, orders and back actions use the same dock controls',()=>{
  let exits=0;
  const c=new PilotGamepad();
  const root={ownerDocument:{activeElement:null},querySelectorAll:()=>[here,next,qty,buy]};
  function item(type,tab=false){
    return {
      clicks:0, updates:0, length:3, selectedIndex:0,
      getClientRects:()=>[{}], closest:()=>null,
      matches(key){return key===type||(key==='[aria-current="page"]'&&this===here);},
      hasAttribute:key=>key==='data-tab'&&tab, scrollIntoView(){},
      focus(){root.ownerDocument.activeElement=this;},
      click(){this.clicks++;},
      dispatchEvent(e){if(e.type==='change'&&e.bubbles)this.updates++;},
    };
  }
  const here=item('button',true), next=item('button',true), qty=item('select'), buy=item('button');
  function input(...keys){stepMenu(c.sample([pad(...keys)]),root,()=>exits++);}
  input(0);input();input(15,0);input(15,0);
  expect(next.clicks).toBe(1);
  expect(here.clicks).toBe(0);
  qty.focus();input();input(14);input(14);
  expect(qty.selectedIndex).toBe(2);
  expect(qty.updates).toBe(1);
  input();input(13,0);input(0);
  expect(root.ownerDocument.activeElement).toBe(buy);
  expect(buy.clicks).toBe(0);
  input();input(0);input(0);input();
  expect(buy.clicks).toBe(1);
  input(1,0);input(1);input();input(9);
  expect(exits).toBe(2);
  expect(buy.clicks).toBe(1);
});
