// SPDX-License-Identifier: Apache-2.0
// Browser device identity and calibration end at this boundary. Neither a
// gamepad index nor a raw hardware value belongs in a captain or a replay.
export const AXES = {
  '':'Unassigned',pitch:'Pitch · + nose up',yaw:'Yaw · + right',roll:'Roll · + right',
  throttle:'Throttle rate · centred',lever:'Throttle lever · absolute',
  pedalLeft:'Left pedal · absolute',pedalRight:'Right pedal · absolute',menuX:'Menu horizontal',menuY:'Menu vertical'
};
// Joined to both binding editors. These actions have no effect in a
// historical flight or a menu, even on a mixed-device profile.
export const FLEET_ACTIONS = Object.freeze({
  target:'Fleet · Next hostile',subsystem:'Fleet · Subsystem',turret:'Fleet · Turret orders',
  wing:'Fleet · Wing command',shield:'Fleet · Shield allocation',battery:'Fleet · Battery',
  dock:'Fleet · Docking assist',assistFleet:'Fleet · Approach target',salvage:'Fleet · Collect salvage'
});
export const INDUSTRIAL_ACTIONS = Object.freeze({
  scan:'Prospecting · Scan',mine:'Prospecting · Extract',collect:'Prospecting · Collect',
  brake:'Hold position / Heavy precision'
});
export const FLIGHT = {
  '':'Unassigned',fire:'Primary fire',secondary:'Secondary fire',boost:'Afterburner',
  camera:'Camera',map:'Tactical map',port:'Next service gate',pause:'Pause',photo:'Photo mode',hud:'Show / hide HUD',
  next:'Next primary',prev:'Previous primary',nextSecondary:'Next secondary',prevSecondary:'Previous secondary',
  up:'Pitch up',down:'Pitch down',left:'Yaw left',right:'Yaw right',bankLeft:'Roll left',bankRight:'Roll right',
  faster:'Throttle up',slower:'Throttle down',...FLEET_ACTIONS,...INDUSTRIAL_ACTIONS,
  ...Object.fromEntries(Array.from({length:13},(_,n)=>['slot'+(n+1),'Primary slot '+(n+1)])),
  ...Object.fromEntries(Array.from({length:13},(_,n)=>['secondary'+(n+1),'Secondary slot '+(n+1)]))
};
export const MENU = {
  '':'Unassigned',use:'Confirm / mark',back:'Back',pause:'Pause / resume',map:'Close map',
  up:'Up',down:'Down',left:'Left',right:'Right',tabLeft:'Previous tab / zoom out',
  tabRight:'Next tab / zoom in',port:'Next gate',clear:'Clear marker',layer:'Chart layer',deposit:'Cycle mineral site'
};
export const unipolar=role=>['lever','pedalLeft','pedalRight'].includes(role);
export const blankAxis=index=>({index,role:'',min:-1,center:0,max:1,dead:.15,curve:1,invert:false});
const standardAxes=['yaw','pitch','roll','throttle'];
const standardButtons=['fire','boost','secondary','camera','bankLeft','bankRight','boost','fire','map','pause',
  'port','photo','nextSecondary','prevSecondary','prev','next'];
const standardMenu=['use','back','clear','layer','tabLeft','tabRight','','','map','pause','port','deposit','up','down','left','right'];

export function defaultDevice(pad){
  const device={id:pad.id??'',index:pad.index??0,axes:[],buttons:[]};
  if(pad.mapping==='standard'){
    device.axes=standardAxes.slice(0,pad.axes.length).map((role,index)=>
      ({...blankAxis(index),role,invert:index===1||index===3}));
    device.buttons=standardButtons.slice(0,pad.buttons.length).map((flight,index)=>
      ({index,flight,menu:standardMenu[index]}));
  }
  return device;
}

const check=(ok,message)=>{if(!ok)throw new TypeError(message);};
const fields=(value,names)=>check(value && Object.getPrototypeOf(value)===Object.prototype &&
  Object.keys(value).length===names.length && names.every(n=>Object.hasOwn(value,n)),'Unexpected profile fields');
function indexed(items,max,count,label,checkItem){
  check(Array.isArray(items)&&items.length<=count,'Too many or missing '+label+' entries');
  const seen=new Set();
  return [...items].map(item=>{
    const index=item?.index;
    check(Number.isInteger(index)&&index>=0&&index<max&&!seen.has(index),'Invalid or repeated '+label+' index');
    seen.add(index);
    return checkItem(item);
  }).sort((a,b)=>a.index-b.index);
}
const inRange=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
const valid=(dict,n)=>typeof n==='string'&&Object.hasOwn(dict,n);
function axisEntry(axis){
  fields(axis,Object.keys(blankAxis(0)));
  const {role,min,center,max,dead,curve,invert}=axis;
  check(valid(AXES,role)&&typeof invert==='boolean','Unknown axis setting');
  check([min,center,max].every(n=>inRange(n,-1,1))&&center-min>=.009999999&&max-center>=.009999999,
    'Use a low, centre and high at least 0.01 apart');
  check(inRange(dead,0,.8)&&inRange(curve,.25,4),'Invalid dead zone or response curve');
  return {...axis};
}
function buttonEntry(button){
  fields(button,['index','flight','menu']);
  check(valid(FLIGHT,button.flight)&&valid(MENU,button.menu),'Unknown button action');
  return {...button};
}
export function validateProfile(p){
  fields(p,['version','devices']);
  check(p.version===1,'Unsupported controls profile version');
  const devices=indexed(p.devices,64,8,'device',d=>{
    fields(d,['index','id','axes','buttons']);
    check(typeof d.id==='string'&&d.id.length<=512,'Invalid controller name');
    return {id:d.id,index:d.index,axes:indexed(d.axes,32,32,'axis',axisEntry),
      buttons:indexed(d.buttons,128,128,'button',buttonEntry)};
  });
  return {version:1,devices};
}
const storageKey='fv.005c.controls.v1';
let current={version:1,devices:[]};
try {
  const raw=globalThis.localStorage?.getItem(storageKey);
  if(raw && raw.length<=262144)current=validateProfile(JSON.parse(raw));
} catch { /* A damaged local profile never blocks keyboard access. */ }
export const readProfile=()=>structuredClone(current);
export function applyProfile(p){
  current=validateProfile(p);
  try{
    globalThis.localStorage.setItem(storageKey,JSON.stringify(current));
    return true;
  }catch{return false;}
}
export function getPads(){
  try{
    return Array.from(navigator.getGamepads?.()??[]).filter(p=>p&&p.connected!==false&&p.axes&&p.buttons)
      .sort((a,b)=>(a.index??0)-(b.index??0));
  }catch{return [];}
}

// Signed axes independently calibrate both halves. A lever has no return
// spring. It uses the full travel with an idle detent at the low end.
export function normalized(value,a){
  if(!Number.isFinite(value))return 0;
  const {min,center,max,dead,curve,invert}=a;
  const v=Math.max(min,Math.min(max,value));
  if(unipolar(a.role)){
    const unit=(invert?max-v:v-min)/(max-min);
    return Math.max(0,(unit-dead)/(1-dead))**curve;
  }
  const x=(v-center)/(v>=center?max-center:center-min);
  const amount=Math.max(0,(Math.abs(x)-dead)/(1-dead))**curve;
  return amount?(invert?-1:1)*Math.sign(x)*amount:0;
}

function selected(pads){
  if(!current.devices.length){
    const p=pads.filter(p=>p.mapping==='standard').sort((a,b)=>a.index-b.index)[0];
    return p?[[p,defaultDevice(p)]]:[];
  }
  const pairs=[];
  for(const d of current.devices){
    const pad=pads.find(p=>p.index===d.index&&p.id===d.id);
    if(pad)pairs.push([pad,d]);
  }
  return pairs;
}
const pressedValue=b=>b?.pressed?1:Number.isFinite(b?.value)?b.value:0;
const difference=(set,a,b)=>Number(set.has(a))-Number(set.has(b));
const idle=()=>({held:new Set(),pressed:new Set(),nav:0,horizontal:0,axes:{},armed:false});

// One reader for every screen. Context is a DOM node or a flight token.
// A reconnect, same-screen DOM replacement or new profile requires a fresh
// neutral sample. Never learn a held flight trigger as a fresh purchase.
export class PilotReader {
  constructor(){this.reset();}
  reset(){
    this.armed=false;
    this.previous=new Set();
    this.repeating=0;
    this.repeatAt=0;
  }
  sample(pads,context,now=0){
    const result=idle(),flight=context==='flight';
    const pairs=selected(pads.filter(p=>p&&p.connected!==false&&p.axes&&p.buttons));
    const identity=JSON.stringify(pairs.map(([p])=>[p.index,p.id,p.mapping,p.axes.length,p.buttons.length]));
    if(!pairs.length||context!==this.context||identity!==this.identity||this.profile!==current){
      this.context=context;
      this.identity=identity;
      this.profile=current;
      this.reset();
    }
    if(!pairs.length)return result;
    let neutral=true,vertical=0,horizontal=0;
    const {held,axes}=result;
    for(const [pad,device] of pairs){
      // Non-centred analogue levers are never interpreted as menu directions.
      const local={};
      for(const a of device.axes){
        if(!a.role||!Number.isFinite(pad.axes[a.index]))continue;
        const value=normalized(pad.axes[a.index],a);
        if(unipolar(a.role)){
          axes[a.role]??=value;
          continue;
        }
        // Ordered slots and indices break exact magnitude ties.
        if(Math.abs(value)>Math.abs(axes[a.role]??0))axes[a.role]=value;
        if(!(a.role in local)||Math.abs(value)>Math.abs(local[a.role]))local[a.role]=value;
        // Centre capture rounds to thousandths. Allow that quantisation
        // during arming only, even with a deliberately zero dead zone.
        const displaced=value&&Math.abs(pad.axes[a.index]-a.center)>.0005;
        if(flight&&displaced&&a.role!=='menuX'&&a.role!=='menuY')neutral=false;
      }
      if(!flight){
        const x=local.menuX??local.yaw??0,y=local.menuY??-(local.pitch??0);
        if(Math.abs(x)>.1||Math.abs(y)>.1)neutral=false;
        if(Math.abs(x)>Math.abs(horizontal))horizontal=x;
        if(Math.abs(y)>Math.abs(vertical))vertical=y;
      }
      for(const b of device.buttons){
        if(!b.flight&&!b.menu)continue;
        const v=pressedValue(pad.buttons[b.index]);
        if(v>.1)neutral=false;
        const role=flight?b.flight:b.menu;
        if(role&&v>.5)held.add(role);
      }
    }
    if(!this.armed){
      this.armed=neutral;
      return idle();
    }
    result.armed=true;
    if(flight){
      const rudder=(axes.pedalRight??0)-(axes.pedalLeft??0);
      if(Math.abs(rudder)>Math.abs(axes.yaw??0))axes.yaw=rudder;
      for(const [name,positive,negative] of [['pitch','up','down'],['yaw','right','left'],
        ['roll','bankRight','bankLeft'],['throttle','faster','slower']]){
        axes[name] ||= difference(held,positive,negative);
      }
    } else {
      if(Math.abs(vertical)>.5)held.add(vertical>0?'down':'up');
      if(Math.abs(horizontal)>.5)held.add(horizontal>0?'right':'left');
    }
    for(const k of held)if(!this.previous.has(k))result.pressed.add(k);
    this.previous=held;
    if(!flight){
      const nav=difference(held,'down','up');
      if(nav&&(nav!==this.repeating||now>=this.repeatAt)){
        result.nav=nav;
        this.repeatAt=now+(nav===this.repeating?150:400);
      }
      this.repeating=nav;
      result.horizontal=difference(result.pressed,'right','left');
      if(held.size>1)result.pressed.delete('use');
    }
    return result;
  }
}
