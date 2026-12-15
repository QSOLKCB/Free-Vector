// SPDX-License-Identifier: Apache-2.0
import {Vector3} from '../vendor/three/three.core.min.js';
import {shortKey} from './controls.js';
import {assay,hexagon,seamTint} from './prospect-chart.js';

const mint='#81ffd2',ice='#90ecff',white='#f3fcff',hot='#ff8975';

export function rigKeys(keys,pad,drone){
  if(pad)return 'R3 + LT BRAKE    ↑ SCAN    → MINE    '+(drone?'AUTO DRONE':'← COLLECT');
  const key=(action,code)=>shortKey(keys?.[action]??code).toUpperCase();
  return key('brake','KeyU')+' BRAKE    '+key('scan','KeyI')+' SCAN    '+key('mine','KeyK')+' MINE    '+
    (drone?'AUTO DRONE':key('collect','KeyO')+' COLLECT');
}

// Keep orbital and surface markers on the same projection as the sight.
// A hexagon identifies the work face. The loose lot is a separate square,
// including when it is the last recoverable material at an exhausted site.
export function prospectHud(g,camera,opts,{x,y,box,text,path,range}){
  const p=g.prospect;
  const site=p.target;
  const pad=globalThis.document?.body?.classList?.contains('pad-active');
  const fragment=p.fragment;
  const marked=g.waypoint?.deposit;
  const location=new Vector3();
  function mark(world,loose,shade){
    location.fromArray(world).project(camera);
    if(location.z < -1||location.z>1)return;
    const u=x*(1+location.x),v=y*(1-location.y);
    if(u<25||u>2*x-25||v<105||v>2*y-78)return;
    if(loose){
      const points=[u-9,v-9,u+9,v-9,u+9,v+9,u-9,v+9,u-9,v-9];
      path(points,'#041422',4);
      path(points,shade,2);
      text('×'+fragment.qty,u+16,v,13,shade);
    }else hexagon(path,u,v,16,shade);
  }
  if(opts.markers!==false){
    if(site&&p.range<5200)mark(site.pos,false,site.scanned?mint:seamTint);
    if(fragment)mark(fragment.pos,true,mint);
  }
  const width=Math.min(482,Math.max(215,2*x-610));
  const left=x-width/2,top=154;
  const active=site||fragment||p.mode||marked;
  const tint=p.free===0||p.heat>85?hot:seamTint;
  const keys=rigKeys(opts.keys,pad,p.rig.drone);
  if(!active){
    const map=pad?'MAP → R3':shortKey(opts.keys?.map??'KeyM')+' → NEXT DEPOSIT';
    box(left,top,width,32);
    text('PROSPECTOR   /   '+map+'     ·     '+p.free+' FREE',x,top+17,13,tint,'center',width-22);
    return;
  }
  box(left,top,width,98);
  const l=left+14,r=left+width-14;
  const label=site?site.name:g.waypoint?.name??'Prospector';
  text(label.toUpperCase(),l,top+16,14,white,'left',width*.44);
  text(site?assay(site):'SURVEY',r,top+16,14,site?.scanned?mint:seamTint,'right',width*.46);
  // A bearing to a mineral face may cross its own parent rock. Give the
  // pilot the correct exposed side before they commit to a close approach.
  const status=site&&p.range>2500*p.rig.scan&&!fragment&&!p.mode?
    (site.domain==='orbit'?'Approach '+(site.normal[0]>0?'east':'west')+' face':'Approach from above')+
      ' · scan '+range(2500*p.rig.scan):p.status;
  text(status.toUpperCase(),l,top+37,13,ice,'left',width*.72);
  if(site)text(range(p.range),r,top+37,13,white,'right',width*.16);
  // The bars measure different things. Completion has its own cool colour
  // even as the cutter approaches thermal shutdown.
  const mid=left+width*.5;
  path([l,top+51,mid-4,top+51],'#355761',4);
  path([mid+4,top+51,r,top+51],'#355761',4);
  if(p.progress>0)path([l,top+51,l+(mid-4-l)*p.progress,top+51],mint,4);
  if(p.heat>0)path([mid+4,top+51,mid+4+(r-mid-4)*p.heat/100,top+51],p.heat>80?hot:seamTint,4);
  text('LOOSE '+(fragment?.qty??0)+'   LOADED '+p.collected+'   FREE '+p.free,l,top+65,13,tint,'left',width*.63);
  text('HEAT '+Math.ceil(p.heat)+'%',r,top+65,13,p.heat>80?hot:white,'right',width*.25);
  text(keys,x,top+85,13,ice,'center',width-22);
}
