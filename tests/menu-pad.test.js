// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {stepMenu,portControls} from '../src/port-controls.js';
import {confirmOrder} from '../src/confirm.js';

// Keep menu operation independent of the driver and its neutral/edge filter.
function fixture() {
  const doc={activeElement:null,querySelector:()=>null},items=[];
  const root={ownerDocument:doc,querySelectorAll:()=>items,firstElementChild:{}};
  const item=(type,tab=false)=>{
    const element={
      type,events:[],clicks:0,value:1,isConnected:true,
      stepUp(){this.value=Math.min(2,this.value+1);},stepDown(){this.value=Math.max(0,this.value-1);},
      getClientRects:()=>[{}],closest:()=>null,scrollIntoView(){},hasAttribute:n=>tab&&n==='data-tab',
      matches(name){return this.type===name||(this.active&&name==='.active');},
      click(){this.clicks++;if(type==='checkbox')this.checked=!this.checked;},
      focus(){doc.activeElement=this;},dispatchEvent(e){this.events.push(e.type);},
    };
    items.push(element);
    return element;
  };
  const send=(keys=[],nav=0,horizontal=0)=>stepMenu({nav,horizontal,pressed:new Set(keys)},root,()=>{root.exit=true;});
  return {doc,root,item,send};
}

test('station orders require a focused, unobstructed control and a single activation',()=>{
  const {item,root,doc,send}=fixture();
  const order=item('button');
  send(['use']); // regain focus only
  send(['use','tabRight']);
  send(['use','pause']);
  expect(root.exit).toBe(true);
  send(['use','other']);
  root.inert=true;
  send(['use']);
  root.inert=false;
  doc.querySelector=()=>({open:true});
  send(['use']);
  expect(order.clicks).toBe(0);
  doc.querySelector=()=>null;
  send(['use']);
  expect(order.clicks).toBe(1);
});

test('pad adjustments skip disabled options, respect input bounds and use native form events',()=>{
  const {item,doc,send}=fixture();
  const t1=item('button',true), t2=item('button',true);
  t2.active=true;
  const route=item('select');
  route.options=[false,true,false].map(disabled=>({matches:()=>disabled}));
  route.length=3;
  route.selectedIndex=0;
  route.focus();
  send([],0,1);
  expect(route.selectedIndex).toBe(2);
  expect(route.events).toEqual(['input','change']);
  send(['tabLeft']);
  expect(doc.activeElement).toBe(t1);
  expect(t1.clicks).toBe(1);
  expect(route.selectedIndex).toBe(2);
  for (const kind of ['number','range']){
    const field=item(kind);
    field.focus();
    send([],0,1);send([],0,1);
    expect(field.value).toBe(2);
    expect(field.events).toEqual(['input','change']);
    send([],0,-1);
    expect(field.value).toBe(1);
  }
  const check=item('checkbox');
  check.focus();
  send([],0,1);send([],0,1);
  expect(check.clicks).toBe(1);
  send(['use']);
  expect(check.checked).toBe(false);
});

test('a port confirmation defaults to cancellation and belongs to one page only',()=>{
  const {item,doc,root}=fixture();
  const saved=globalThis.document;
  let dialog,accepted=0;
  try {
    globalThis.document=doc;
    doc.createElement=()=>{
      const cancel=item('button'),accept=item('button');
      const elements={'#pilot-cancel':cancel,'#pilot-accept':accept,'h2':{},p:{}};
      return {open:false,cancel,accept,setAttribute(){},addEventListener(){},showModal(){this.open=true;},
        close(){this.open=false;}, querySelector:key=>elements[key]};
    };
    doc.body={append:node=>{dialog=node;}};
    const ask=()=>confirmOrder(root,'Reset?','Keep a copy.','Reset',()=>accepted++);
    ask();
    expect(doc.activeElement).toBe(dialog.cancel);
    dialog.cancel.onclick();
    dialog.accept.onclick();
    ask();
    root.firstElementChild={};
    dialog.accept.onclick();
    expect(accepted).toBe(0);
    ask();
    dialog.accept.onclick();dialog.accept.onclick();
    expect(accepted).toBe(1);
  } finally {globalThis.document=saved;}
});

test('port keyboard repeats and Space released after a panel change cannot place an order',()=>{
  const original=[globalThis.document,globalThis.window];
  try{
    const doc=globalThis.document=new EventTarget();
    globalThis.window=new EventTarget();
    doc.querySelector=()=>null;
    doc.matches=key=>key==='button';
    const start=()=>portControls({contains:()=>true},()=>{});
    const key=(type,key,repeat=false)=>doc.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{key,repeat}));
    let stop=start();
    expect(key('keydown','Enter',true)).toBe(false);
    expect(key('keydown',' ',true)).toBe(false);
    expect(key('keydown',' ')).toBe(true);
    stop();
    stop=start();
    expect(key('keyup',' ')).toBe(false);
    expect(key('keydown',' ')).toBe(true);
    expect(key('keyup',' ')).toBe(true);
    stop();
    expect(key('keydown','Enter',true)).toBe(true);
  }finally{[globalThis.document,globalThis.window]=original;}
});
