// SPDX-License-Identifier: Apache-2.0
// Served only by capture_spectacle.py. Both trees execute this byte-identical
// harness and flight plan against their own simulation, renderer and HUD.
import {createShowcase,CAPTURES} from '../src/showcase.js';
import {createView} from '../src/view.js';
import {instruments} from '../src/hud.js';
import {jumpHud} from '../src/jump-hud.js';
import {capitalHud} from '../src/capital-hud.js';
import {campaignDisplay} from '../src/sovereign-view.js';
import {opts as defaults} from '../src/settings.js';
import {HZ} from '../src/sim.js';

const world=document.querySelector('#world'),canvas=document.querySelector('#hud');
const view=createView(world),hud=instruments(canvas);
const opts={...defaults};
const fleet=capitalHud(canvas,opts,()=>{}),jump=jumpHud(canvas,opts,()=>{});
const channel=campaignDisplay(canvas,opts);
const gl=world.getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
export const renderer={
  version:gl.getParameter(gl.VERSION),
  vendor:debug&&gl.getParameter(debug.UNMASKED_VENDOR_WEBGL),
  device:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
};
export const captures=CAPTURES;
let overlay;
export async function enableSpectacle(){
  if(typeof view.stream!=='function')throw Error('Missing tick event bridge');
  overlay=(await import('../src/spectacle-instruments.js')).instruments;
  if(typeof overlay!=='function')throw Error('Missing pilot instruments');
}

function draw(h,cockpit){
  const {state:s,kind,sortie,operation}=h;
  if(sortie){
    const assignment={goal:sortie.goal,hold:sortie.hold,surface:sortie.surface,system:operation.system};
    view.drawFleet({...s,assignment},opts,cockpit);
    channel.draw(sortie,operation,view.camera,true);
    return view.fleetStats();
  }
  if(kind==='fleet'){
    view.drawFleet(s,opts,cockpit);
    fleet.draw(s,view.camera);
    return view.fleetStats();
  }
  if(kind==='jump'){
    view.drawPassage(s,opts,cockpit);
    jump.draw(s,view.camera);
    return view.passageStats();
  }
  view.draw(s,opts,false,s.tick/HZ,cockpit);
  hud.draw(s,view.camera,cockpit,opts,0);
  return view.stats();
}

export function capture({name,quality}){
  const {id,tick}=CAPTURES.find(c=>c.name===name);
  const h=createShowcase(id),s=h.state;
  const cockpit=['mining','aperture','shield'].includes(name);
  const settings={
    quality,fov:62,resolution:100,exposure:100,motion:true,reducedMotion:false,shake:false,
    effects:true,particles:true,detail:true,lights:true,flashes:true,weather:true,feedback:true,
    grade:true,bloom:true,shadows:false,markers:true,secondaryHUD:true,fps:false
  };
  Object.assign(opts,settings);
  view.reset();
  hud.reset();
  const counts={},observations=[];
  while(s.tick<tick&&!h.done){
    h.step();
    if(h.kind!=='surface'){
      const assignment=h.sortie&&{surface:h.sortie.surface,system:h.operation.system};
      view.stream?.(assignment?{...s,assignment}:s,h.kind,opts);
    }
    for(const e of s.events){
      if(h.kind==='surface'){
        view.event(e,s.tick,s,opts);
        hud.event(e,s.tick);
      }
      counts[e.type]=(counts[e.type]??0)+1;
      if(['destroyed','launch','jump','arrive','oreCut','portal'].includes(e.type)
        ||e.type==='hit'&&e.absorb>0&&e.id==='raider0'&&counts[e.type]===1)
        observations.push({tick:s.tick,type:e.type,id:e.id,source:e.source,absorb:e.absorb});
    }
  }
  if(s.status!=='flying'||s.tick!==tick)throw Error('Unreachable exposure '+name);
  const start=performance.now();
  const stats=draw(h,cockpit);
  overlay?.(canvas,s,h.kind,opts,cockpit);
  gl.finish();
  const drawMs=performance.now()-start;
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR||!stats.calls||!stats.triangles)
    throw Error('Invalid WebGL frame '+name);
  const c=view.camera,p=s.player??s;
  const match={
    id,title:h.scene.title,seed:h.seed,tick:s.tick,kind:h.kind,mode:s.mode??s.scenario,phase:s.phase,
    world:s.worldId??s.world??s.terrain?.worldId,system:s.system,operation:h.operation?.id,
    ship:p.hull??s.career?.hull??'kestrel',pos:p.pos,q:p.q,speed:p.speed,status:s.status,
    camera:{cockpit,fov:c.fov,aspect:c.aspect,pos:c.position.toArray(),q:c.quaternion.toArray()},
    settings,counts,observations
  };
  return {match,stats,drawMs,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    heapUsed:performance.memory?.usedJSHeapSize};
}
