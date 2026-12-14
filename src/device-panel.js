// SPDX-License-Identifier: Apache-2.0
// The editor owns a draft. Only Apply changes the flight and menu sampler.
import {
  AXES, FLIGHT, MENU, unipolar, getPads, defaultDevice, blankAxis, normalized,
  readProfile, validateProfile, applyProfile,
} from './pilot-devices.js';

const key = pad => JSON.stringify([pad?.index,pad?.id]);
const options = (node,choices) => node.replaceChildren(...choices.map(([id,label])=>new Option(label,id)));
const raw = n => Number.isFinite(n) ? n.toFixed(3) : '—';
const badge = pad => '#'+pad.index+' · '+(pad.id||'Unnamed device');
const pair = (m,index) => m.find(binding=>binding.index===index);
const size = (values,configured,limit) => Math.min(limit,Math.max(values?.length||0,...configured.map(b=>b.index+1)));

function preset(pad,type){
  const {id,index,axes,buttons}=pad;
  if(type==='standard')return defaultDevice({id,index,axes,buttons,mapping:'standard'});
  const device={id,index,axes:[],buttons:[]};
  // A stick may expose a spare axis at rest. Keep the absolute throttle
  // opt-in so it cannot steal the pilot's separate quadrant.
  const roles={stick:['yaw','pitch','roll'],second:['roll','throttle'],throttle:['lever'],pedals:['yaw'],split:['pedalLeft','pedalRight'],blank:[]};
  roles[type].forEach((role,i)=>{
    if(i<axes.length)device.axes.push({...blankAxis(i),role,invert:['pitch','lever','throttle'].includes(role)});
  });
  const bindings={
    stick:[['fire','use'],['secondary','back'],['boost',''],['map','map'],['port','port'],['pause','pause']],
    second:[['boost',''],['camera','layer'],['next','tabRight'],['prev','tabLeft'],['nextSecondary','clear'],['prevSecondary','']],
  };
  for(const [i,[flight,menu]] of (bindings[type]??[]).entries()){
    if(i<buttons.length)device.buttons.push({index:i,flight,menu});
  }
  return device;
}

export function devicePanel(fields){
  fields.innerHTML=`
    <section id="device-deck" aria-label="Universal Pilot">
      <div class="dc-top">
        <select id="device-slot" aria-label="Device"></select>
        <select id="device-preset" aria-label="Control preset">
          <option value="standard">Standard pad</option><option value="stick">Flight stick</option>
          <option value="second">Second stick</option><option value="throttle">Throttle</option><option value="pedals">Rudder pedals</option><option value="split">Separate L / R pedals</option>
          <option value="blank">Clear bindings</option>
        </select>
        <button id="device-stage">Use preset</button>
      </div>
      <div id="device-help">
        <small>Connect your controls</small>
        <p>Connect a controller and press a button while this window has focus. Your browser must expose the device through the Gamepad API.</p>
        <p>The first standard gamepad works automatically. For a mixed cockpit, add each device to one profile, including the gamepad.</p>
      </div>
      <div id="device-edit">
        <div class="dc-grid">
          <div class="dc-monitor">
            <small>Input monitor <span id="device-state"></span></small>
            <select id="device-source" aria-label="Physical input"></select>
            <div class="dc-readout">
              <span>Raw <b id="device-raw"></b></span><span>Output <b id="device-output"></b></span>
            </div>
            <div id="device-meters"></div>
            <div id="device-held"></div>
            <button id="device-test" aria-pressed="false">Test inputs · 10s</button>
          </div>
          <div id="device-settings">
            <div id="device-axis-panel">
              <small>Axis response</small>
              <div class="dc-line">
                <select id="device-axis" aria-label="Axis action"></select>
                <label>Invert <input type="checkbox" id="device-invert"></label>
              </div>
              <div class="dc-triplet"></div>
              <label>Dead zone <input id="device-dead" type="range" min="0" max=".8" step=".01"><output for="device-dead"></output></label>
              <label>Curve <input id="device-curve" type="range" min=".25" max="4" step=".05"><output for="device-curve"></output></label>
              <p id="device-hint"></p>
            </div>
            <div id="device-button-panel">
              <small>Button assignment</small>
              <label>Flight <select id="device-flight"></select></label>
              <label>Menus <select id="device-menu"></select></label>
              <p>Give one button a job in each context. Release controls before switching screens.</p>
            </div>
          </div>
        </div>
        <div id="device-routing">
          <select id="device-target" aria-label="Assign these controls to another device"></select>
          <button id="device-move">Move</button>
          <button id="device-remove">Remove device</button>
        </div>
      </div>
      <div class="dc-actions">
        <button id="device-save" class="primary">Apply profile</button>
        <button id="device-export">Export JSON</button><button id="device-import">Import JSON</button>
        <button id="device-reset">Reset all</button>
      </div>
      <div role="status" id="device-status"></div>
    </section>`;
  const el=id=>fields.querySelector('#device-'+id);
  const slot=el('slot'),source=el('source'),target=el('target');
  const axisKeys=['min','center','max','dead','curve','invert','axis'];
  const report=text=>{el('status').textContent=text;};
  options(el('axis'),Object.entries(AXES));
  options(el('flight'),Object.entries(FLIGHT));
  options(el('menu'),Object.entries(MENU));
  let draft=readProfile(),devices=[],pads=[],current,pad,entry,axis,index,meters=[];
  let signature='',closed=false,until=0;
  const edited=()=>report('Draft changed · Include every device you use, even a standard pad. Apply before leaving.');
  function guard(fn){
    try{fn();}catch(error){report(error.message);}
  }
  for(const [name,title] of [['min','Low'],['center','Centre'],['max','High']]){
    const group=document.createElement('div'),input=document.createElement('input'),button=document.createElement('button');
    Object.assign(input,{type:'number',min:-1,max:1,step:.01,id:'device-'+name});
    input.setAttribute('aria-label',title+' value');
    button.textContent='Set '+title;
    button.onclick=()=>{
      const value=pad?.axes[index];
      if(!Number.isFinite(value)||value< -1||value>1)return report('Choose an axis within the range −1 to +1.');
      input.value=raw(value);
      change();
    };
    group.append(input,button);
    fields.querySelector('.dc-triplet').append(group);
  }

  function add(){
    if(draft.devices.includes(entry))return;
    if(draft.devices.some(d=>d.index===entry.index))throw Error('Slot occupied. Move or remove its offline bindings first.');
    if(draft.devices.length>=8)throw Error('Eight devices maximum. Remove one before adding another.');
    draft.devices.push(entry);
  }
  function selectSource(){
    const token=source.value;
    axis=token[0]==='a';
    index=Number(token.slice(1));
    el('axis-panel').hidden=!axis;
    el('button-panel').hidden=axis||!token;
    if(axis){
      const a=pair(entry.axes,index)??blankAxis(index);
      for(const name of axisKeys){
        if(name==='invert')el(name).checked=a.invert;
        else el(name).value=a[name==='axis'?'role':name];
      }
      for(const b of fields.querySelectorAll('.dc-triplet button'))b.disabled=!Number.isFinite(pad?.axes[index]);
      hint();
    }else{
      const button=pair(entry.buttons,index);
      el('flight').value=button?.flight||'';
      el('menu').value=button?.menu||'';
    }
    monitor();
  }
  function hint(){
    const lever=unipolar(el('axis').value);
    el('center').disabled=lever;
    el('center').nextElementSibling.disabled=lever||!Number.isFinite(pad?.axes[index]);
    el('dead').nextElementSibling.textContent=Math.round(el('dead').value*100)+'%';
    el('curve').nextElementSibling.textContent=(+el('curve').value).toFixed(2);
    el('hint').textContent=lever
      ?'Set low and high. Invert if full travel gives zero. Centre is automatic.'
      :'Move to each stop and press Set. Capture centre at rest. Curves above 1 soften small inputs.';
  }
  function change(){
    guard(()=>{
      if(!source.value)return;
      add();
      const list=axis?entry.axes:entry.buttons;
      let item=pair(list,index);
      if(!item){item=axis?blankAxis(index):{index};list.push(item);}
      if(axis){
        item.role=el('axis').value;
        for(const name of ['min','center','max','dead','curve'])item[name]=el(name).valueAsNumber;
        if(unipolar(item.role)){
          item.center=(item.min+item.max)/2;
          el('center').value=Number.isFinite(item.center)?item.center:'';
        }
        item.invert=el('invert').checked;
        hint();
      }else Object.assign(item,{flight:el('flight').value,menu:el('menu').value});
      source.selectedOptions[0].textContent=inputLabel(axis,index);
      edited();
      route();
    });
  }
  for(const name of [...axisKeys,'flight','menu'])el(name).oninput=change;
  source.onchange=selectSource;
  function inputLabel(isAxis,i){
    const b=pair(isAxis?entry.axes:entry.buttons,i);
    const action=isAxis?AXES[b?.role]:[b?.flight&&FLIGHT[b.flight],b?.menu&&MENU[b.menu]].filter(Boolean).join(' / ');
    return (isAxis?'Axis ':'Button ')+i+' · '+(action||'Unbound');
  }
  function route(){
    const saved=draft.devices.includes(entry);
    const automatic=!draft.devices.length&&pad===pads.find(p=>p.mapping==='standard');
    el('state').textContent=!pad?'Offline':saved?'Profile':automatic?'Automatic':'Unassigned';
    el('routing').hidden=!saved;
    el('move').disabled=target.length<2||!target.value;
    el('move').textContent=target.value&&draft.devices.some(d=>d!==entry&&d.index===+target.value)?'Swap':'Move';
    target.disabled=target.length<2;
    el('test').disabled=!pad;
  }
  function selectDevice(prefer=''){
    current=devices[+slot.value];
    el('help').hidden=!!current;
    el('edit').hidden=!current;
    el('stage').disabled=el('preset').disabled=true;
    if(!current){testUntil(0);return;}
    pad=pads.find(p=>key(p)===key(current));
    entry=draft.devices.find(d=>key(d)===key(current))??defaultDevice(pad);
    el('stage').disabled=el('preset').disabled=!pad;
    el('preset').value=pad?.mapping==='standard'?'standard':'stick';
    options(target,[['','Move bindings to…'],...pads.filter(p=>key(p)!==key(current)).map(p=>[p.index,badge(p)])]);
    route();
    const axes=size(pad?.axes,entry.axes,32),buttons=size(pad?.buttons,entry.buttons,128);
    const inputs=(count,isAxis)=>Array.from({length:count},(_,i)=>[(isAxis?'a':'b')+i,inputLabel(isAxis,i)]);
    options(source,[...inputs(axes,true),...inputs(buttons,false)]);
    if([...source.options].some(o=>o.value===prefer))source.value=prefer;
    meters=Array.from({length:axes},(_,i)=>{
      const line=document.createElement('div'),bar=document.createElement('meter');
      bar.min=-1;bar.max=1;bar.setAttribute('aria-label','Axis '+i);
      line.append('A'+i,bar);
      return line;
    });
    el('meters').replaceChildren(...meters);
    selectSource();
  }
  slot.onchange=()=>selectDevice();
  function refresh(selected=key(current),prefer=source.value){
    devices=[...pads,...draft.devices.filter(d=>!pads.some(p=>key(p)===key(d)))];
    options(slot,devices.length?devices.map((d,i)=>[i,(i>=pads.length?'Offline · ':'')+badge(d)]):[['','No devices visible']]);
    slot.disabled=!devices.length;
    const match=devices.findIndex(d=>key(d)===selected);
    slot.selectedIndex=Math.max(0,match);
    selectDevice(match<0?'':prefer);
  }
  target.onchange=route;
  el('move').onclick=()=>{
    const p=pads.find(p=>p.index===Number(target.value));
    if(!p||!target.value)return;
    const other=draft.devices.find(d=>d.index===p.index&&d!==entry);
    // An imported pair can appear in reversed browser slots. Preserve both
    // sets of bindings even when neither saved slot is currently matched.
    if(other)Object.assign(other,{index:entry.index,id:pad?.id??other.id});
    Object.assign(entry,{index:p.index,id:p.id});
    refresh(key(p));edited();
  };
  el('stage').onclick=()=>guard(()=>{
    add();
    Object.assign(entry,preset(pad,el('preset').value));
    refresh();edited();
  });
  el('remove').onclick=()=>{
    draft.devices=draft.devices.filter(d=>d!==entry);
    refresh();edited();
  };
  el('reset').onclick=()=>{
    draft={version:1,devices:[]};
    refresh();report('Automatic gamepad defaults staged. Apply to reset all devices.');
  };
  el('save').onclick=()=>guard(()=>{
    const next=validateProfile(draft);
    const stored=applyProfile(next);
    draft=readProfile();
    refresh();
    report(stored?'Profile applied and saved on this device.':'Profile applied for this session. Export to keep it.');
  });
  el('export').onclick=()=>guard(()=>{
    const data=JSON.stringify(validateProfile(draft));
    const file=new Blob([data],{type:'application/json'});
    const link=document.createElement('a');
    link.download='Free-Vector-Controls.json';
    link.href=URL.createObjectURL(file);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  });
  el('import').onclick=event=>{
    if(!event.isTrusted&&navigator.userActivation?.isActive===false)return report('Use a click or keyboard press to open the file picker.');
    const input=document.createElement('input');
    input.type='file';
    input.accept='.json,application/json';
    input.onchange=async()=>{
      const file=input.files[0];
      if(!file||closed)return;
      if(file.size>256*1024)return report('Profile exceeds 256 KiB.');
      try{
        const data=await file.text();
        if(closed)return;
        draft=validateProfile(JSON.parse(data));
        refresh();report('Imported as a draft. Check device slots and apply to activate.');
      }catch(error){if(!closed)report('Import failed · '+error.message);}
    };
    input.click();
  };

  // The shared reader requires a fresh neutral sample after this bounded
  // test window. Stick movement must never navigate while checking travel.
  function testUntil(time){
    until=time;
    el('deck').toggleAttribute('data-testing',!!until);
    el('test').setAttribute('aria-pressed',String(!!until));
    el('test').textContent=until?'Pad navigation paused · 10s':'Test inputs · 10s';
  }
  el('test').onclick=()=>testUntil(until?0:performance.now()+10000);

  function monitor(){
    if(!current)return;
    const button=pad?.buttons[index];
    const value=axis?pad?.axes[index]:button?.value??(button?Number(button.pressed):undefined);
    const a=axis&&pair(entry.axes,index);
    el('raw').textContent=raw(value);
    el('output').textContent=!Number.isFinite(value)?'—':axis?(a?.role?raw(normalized(value,a)):'—'):(value>.5?'Down':'Up');
    meters.forEach((node,i)=>{
      node.lastChild.value=Number.isFinite(pad?.axes[i])?pad.axes[i]:0;
      node.classList.toggle('chosen',axis&&index===i);
    });
    const down=Array.from(pad?.buttons??[]).flatMap((b,i)=>b.pressed||b.value>.5?[i]:[]);
    el('held').textContent=pad?(down.length?'Held · '+down.join(' '):'All buttons released'):'Reconnect or move these bindings.';
  }
  function update(){
    if(!fields.isConnected||fields.closest('[hidden]'))return close();
    if(until){
      const left=Math.ceil((until-performance.now())/1000);
      if(left<=0)testUntil(0);
      else el('test').textContent='Pad navigation paused · '+left+'s';
    }
    pads=getPads();
    const id=JSON.stringify(pads.map(p=>[p.index,p.id,p.mapping,p.axes.length,p.buttons.length]));
    if(id!==signature){signature=id;refresh();}
    else if(current){
      pad=pads.find(p=>key(p)===key(current));
      monitor();
    }
  }
  function close(){closed=true;clearInterval(timer);}
  report('Add each device with Use preset or edit an input. Apply before leaving the tab.');
  const timer=setInterval(update,100);
  update();
  return close;
}
