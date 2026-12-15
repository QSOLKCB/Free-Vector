import {defaults,labels,shortKey} from './controls.js';
import {devicePanel} from './device-panel.js';

const panels = {
  flight:[
    ['sensitivity','Mouse sensitivity',100,15,250],['inverted','Invert pitch',false],
    ['level','Auto roll levelling',false],['assist','Aim assist',true],
    ['camera','Starting view','chase',['chase','cockpit','cinematic']],
    ['seed','World seed',49619,0,4294967295]
  ],
  display:[
    ['quality','Graphics','high',['retro','classic','high','ultra']],
    ['fov','Vertical field of view',62,48,95],
    ['resolution','Render scale',100,50,100],['exposure','Exposure',100,70,130],
    ['reducedMotion','Reduce motion and flashes',globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false],
    ['motion','Camera motion',true],['shake','Impact shake',true],
    ['feedback','Cockpit indicators',true],['flashes','Bright flashes',true],
    ['effects','Visual effects',true],['lights','Extra lighting',true],['particles','Particles',true],
    ['weather','Weather overlays',true],['detail','Hull details',true],
    ['bloom','Glow and bloom',true],['grade','Colour grading',true],['shadows','Local hull shadows',false],
    ['markers','Objective markers',true],['secondaryHUD','Secondary indicator',true],['fps','Frame counter',false]
  ],
  sound:[
    ['master','Master',72,0,100],['effectsVol','Weapons and effects',80,0,100],['engineVol','Engines',80,0,100],['music','Music',36,0,100],
    ['radioVol','Radio and PA',80,0,100],['environmentVol','Environment',80,0,100],
    ['adaptiveMusic','Adaptive score',true],['spatialAudio','Positional sound',true],['reverb','Room reflections',true]
  ]
};
const storageKey='fv.001.preferences';
function initial() {
  let data;
  try { data=JSON.parse(localStorage.getItem(storageKey)); } catch {}
  const opts={keys:{...defaults}};
  for(const [k,,def,low,hi] of Object.values(panels).flat()) {
    const value=data?.[k]??(['radioVol','environmentVol','engineVol'].includes(k)?data?.effectsVol:undefined);
    const valid=Array.isArray(low)?low.includes(value):typeof def==='boolean'
      ?typeof value==='boolean':Number.isInteger(value)&&value>=low&&value<=hi;
    opts[k]=valid?value:def;
  }
  // Preserve earlier custom keys. New actions use spare keys when an old
  // binding already owns their default, without stealing any old action.
  const used=new Set(), missing=[];
  for(const name of Object.keys(defaults)){
    const code=data?.keys?.[name];
    if(validBinding(code)&&!used.has(code)){
      opts.keys[name]=code;
      used.add(code);
    } else missing.push(name);
  }
  const spare=Object.values(defaults).filter(code=>!used.has(code)&&
    !missing.some(k=>defaults[k]===code));
  for(const name of missing)if(used.has(defaults[name]))opts.keys[name]=spare.shift();
  return opts;
}
function validBinding(code){
  return typeof code==='string' && /^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right)|Comma|Period|Slash|Semicolon|Bracket(Left|Right)|Numpad[0-9])$/.test(code);
}
export const opts=initial();

export function preferences(controls,apply,notify) {
  const fields=document.querySelector('#fields');
  const tabs=document.querySelectorAll('#config .tabs [data-tab]');
  let closeDevices;
  const save=()=>{
    apply();
    try { localStorage.setItem(storageKey,JSON.stringify(opts)); }
    catch { notify('Preferences active for this session'); }
  };
  function render(tab='flight'){
    closeDevices?.();
    closeDevices=null;
    controls.bind(null);
    for(const b of tabs) b.classList.toggle('active',b.dataset.tab===tab);
    fields.replaceChildren();
    if(tab==='controllers'){
      closeDevices=devicePanel(fields);
      return;
    }
    if(tab==='keys'){
      for(const [name,label] of Object.entries(labels)){
        const row=document.createElement('div'), key=document.createElement('button');
        row.className='binding';
        key.textContent=shortKey(opts.keys[name]);
        key.onclick=()=>{
          render('keys');
          fields.children[Object.keys(labels).indexOf(name)].lastChild.textContent='Press key';
          controls.bind(code=>{
            if(validBinding(code)){
              const conflict=Object.keys(opts.keys).find(k=>opts.keys[k]===code);
              if(conflict) opts.keys[conflict]=opts.keys[name];
              opts.keys[name]=code;
              save();
            }else if(code!=='Escape') notify('Choose a letter, number, arrow, Shift or Space');
            render('keys');
          });
        };
        row.append(label,key);
        fields.append(row);
      }
      const reset=document.createElement('button');
      reset.textContent='Restore default keys';
      reset.onclick=()=>{opts.keys={...defaults};save();render('keys');};
      fields.append(reset);
      return;
    }
    for(const [name,label,def,low,hi] of panels[tab]) {
      const row=document.createElement('label');
      const choice=Array.isArray(low);
      const field=document.createElement(choice?'select':'input');
      const out=document.createElement('output');
      field.id='opt-'+name;
      row.append(label,field);
      if(choice){
        for(const v of low) field.add(new Option(v,v));
      } else if(typeof def==='boolean'){
        field.type='checkbox';
        field.checked=opts[name];
      } else {
        field.type=name==='seed'?'number':'range';
        field.min=low;
        field.max=hi;
        if(field.type==='range') row.append(out);
      }
      field.value=opts[name];
      const refresh=()=>{out.textContent=opts[name]+(name==='fov'?'°':'%');};
      refresh();
      field.oninput=()=>{
        if(!choice&&field.type!=='checkbox'&&(!field.value||!field.validity.valid)) return;
        opts[name]=choice?field.value:field.type==='checkbox'?field.checked:Number(field.value);
        refresh();save();
      };
      if(name==='seed') field.onblur=()=>{field.value=opts.seed;};
      fields.append(row);
    }
    if(tab==='display')fields.append('High and Ultra support bloom, grading and optional hull shadows. Reduced motion overrides camera shake and bright flashes.');
    if(tab==='flight')fields.append('Seed and starting view apply on the next new flight.');
  }
  for(const button of tabs) button.onclick=()=>render(button.dataset.tab);
  return render;
}
