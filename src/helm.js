// SPDX-License-Identifier: Apache-2.0
// Manual external-slip pilots only. Mouse deltas are angles, while keys
// and sticks are rates. Keep the pending angles on the simulation so
// replaying the same 120 Hz commands needs no DOM or frame clock.
import {HZ} from './sim.js';

const clamp=(value,max)=>Math.min(max,Math.max(-max,value));
const finite=value=>Number.isFinite(value)?value:0;
const precisionSpeed=100;
const carryTicks=29; // one maximum 30-tick catch-up frame, including this tick

function clearMouse(p){
  p.pendingYaw=p.pendingPitch=0;
  p.lastYaw=p.lastPitch=null;
}

export function resetHelm(p){
  p.axes.fill(0);
  clearMouse(p);
  p.precision=false;
}

// Predict the exact level sim.steer() will integrate on this tick. Its
// ramp and native rotation are applied only once, by the common integrator.
function level(previous,command,ramp){
  const target=clamp(finite(command),1);
  return previous+clamp(target-previous,(target?ramp:2*ramp)/HZ);
}

function mouse(p,key,packet,angle,axis,turn,rate,tick){
  // Minor stick corrections (and calibrated centre noise) still share
  // the angular budget without dropping inter-frame mouse deltas.
  const held=Math.abs(finite(axis))>.25;
  // Never pay out an old mouse turn after a reversal or held-stick turn.
  const dx=finite(angle),pending=p[key]??0;
  const requested=held||pending*dx<0?dx:pending+dx;
  const step=rate/HZ;
  const applied=clamp(turn+requested,step)-turn;
  let cap=carryTicks;
  if(held)p[packet]=null;
  else if(dx){
    // Two consecutive over-rate packets in the same direction signal a
    // sustained sweep. Carry only to the next expected packet, avoiding
    // a quarter-second of coasting on a high-refresh display.
    const last=p[packet];
    if(last&&last.angle*dx>0){
      const period=tick-last.tick;
      if(period>0&&period<=carryTicks&&Math.min(Math.abs(dx),Math.abs(last.angle))>=period*step)
        cap=period-1;
    }
    p[packet]={tick,angle:dx};
  }
  p[key]=held?0:clamp(requested-applied,step*cap);
  return applied;
}

export function manualHelm(p,input,tick){
  const h=p.profile;
  const precision=!!input.brake;
  if(precision!==!!p.precision)clearMouse(p);
  p.precision=precision;
  const rate=precision?h.yawRate:h.helmRate;
  const yaw=level(p.axes[1],input.yaw,h.yawRamp);
  const pitch=level(p.axes[0],input.pitch,h.pitchRamp);
  // Preserve the centre quarter of the stick for fine course changes.
  // Manoeuvring thrust rises with the actual ramped axis, never a key edge.
  const thrust=Math.sign(yaw)*Math.max(0,(Math.abs(yaw)-.25)/.75)*(rate-h.yawRate)/HZ;
  const dx=thrust+mouse(p,'pendingYaw','lastYaw',input.dx,input.yaw,yaw*h.yawRate/HZ+thrust,rate,tick);
  const dy=mouse(p,'pendingPitch','lastPitch',input.dy,input.pitch,pitch*h.pitchRate/HZ,h.pitchRate,tick);
  const command={...input,dx,dy};
  if(precision){
    // Limit the commanded throttle, not the velocity. Braking distance
    // still belongs to the hull. Releasing the limiter retains this setting.
    const max=precisionSpeed/h.max;
    p.throttle=Math.min(p.throttle,max);
    command.throttle=Math.min(finite(input.throttle),(max-p.throttle)*HZ/.8);
    command.boost=false;
  }
  return command;
}
