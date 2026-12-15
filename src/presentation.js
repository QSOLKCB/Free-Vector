// SPDX-License-Identifier: Apache-2.0
// Only the view, instruments and mixer consume these values.
export const TIERS=Object.freeze(['retro','classic','high','ultra']);
const heights=[320,720,1080,1800];
const scaled=(n,lo,hi)=>Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):100;
export function presentation(o={}){
  const ix=TIERS.indexOf(o.quality),level=ix<0?2:ix;
  const motion=o.motion!==false&&!o.reducedMotion;
  const effects=o.effects!==false;
  const lights=effects&&o.lights!==false;
  const detail=level>0&&o.detail!==false;
  return {
    quality:TIERS[level],level,height:heights[level],size:scaled(o.resolution,50,100)/100,
    exposure:scaled(o.exposure,70,130)/100,
    effects,detail,lights,particles:effects&&o.particles!==false,
    weather:effects&&o.weather!==false&&level>0,
    bloom:effects&&o.bloom!==false&&level>=2,
    grade:level>=2&&o.grade!==false,
    shadows:level>=2&&lights&&!!o.shadows,
    flashes:effects&&o.flashes!==false&&!o.reducedMotion,motion,
    shake:motion&&o.shake!==false,feedback:o.feedback!==false,
    vignette:effects&&o.grade!==false&&level>=2,
    engineGlow:effects&&o.bloom!==false
  };
}

export function viewPreferences(opts){
  const p=presentation(opts);
  return {...opts,motion:p.motion,shake:p.shake,quality:p.quality,
    reducedMotion:!!opts.reducedMotion||!p.motion,flashes:p.flashes,
    particles:p.particles,lights:p.lights,bloom:p.engineGlow};
}

export function displayScale(o,height,pixelRatio){
  const p=presentation(o);
  return Math.min(pixelRatio,p.height/Math.max(1,height))*p.size;
}

// The finishing pass needs a sampleable RGBA8 copy, no floating point target.
// Skip the pass entirely on an unsupported context or an oversized canvas.
export function canFinish(renderer,w,h){
  return !!renderer?.capabilities?.isWebGL2&&typeof renderer.copyFramebufferToTexture==='function'&&
    w>0&&h>0&&Math.max(w,h)<=renderer.capabilities.maxTextureSize&&w*h<=6_500_000;
}
