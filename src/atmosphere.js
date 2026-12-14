// Atmospheric flight is opt-in in recorded inputs. All distances are metres.
// Flight layers use sea level. Only propulsion uses actual terrain clearance.
export const CLOUD_BASE=2300, CLOUD_TOP=3500, UPPER=5200, CEILING=12000;
export const MAX_SPEED=800;
export const HANDLING=Object.freeze(['fv004','classic-v1']);
const heights={surface:null,cloud:2900,upper:7600};

export function airspace(options){
  if(!options||typeof options!=='object'||Array.isArray(options))throw TypeError('Expected atmospheric settings');
  const {handling='fv004',departure='surface'}=options;
  if(!HANDLING.includes(handling)||typeof departure!=='string'||!Object.hasOwn(heights,departure)||
    Object.keys(options).some(k=>k!=='handling'&&k!=='departure'))throw RangeError('Unknown atmospheric setting');
  return Object.freeze({handling,departure});
}
export function setDeparture(g){
  const y=heights[g.atmosphere.departure];
  if(y!==null)g.pos[1]=y;
}

export function band(y){
  return y<CLOUD_BASE?'surface':y<CLOUD_TOP?'cloud':y<UPPER?'above':'upper';
}

// Cubic Hermite interpolation with flat ends avoids a sudden speed change
// across a ridge. The flight controller still applies its per-tick rate limit.
export function classicLimits(agl){
  const t=Math.min(1,Math.max(0,(agl-60)/5440));
  const high=t*t*(3-2*t);
  return {max:400-120*high,boost:MAX_SPEED-290*high};
}

export function limitsAt(g){
  const [x,y,z]=g.pos;
  const limits=g.atmosphere?.handling==='classic-v1'?classicLimits(y-g.terrain.height(x,z)):g.profile;
  // The laboratory reference and historical flight profiles are immutable.
  // Rated ship speeds scale the selected airspace limit, never its altitude.
  if(!g.fit)return limits;
  const max=limits.max*g.fit.cruise,boost=Math.min(MAX_SPEED,limits.boost*g.fit.boost);
  if(!g.orbit||y<=CEILING)return {max,boost};
  // Blend only the governor. Throttle, ignition, braking and fuel stay live.
  const t=Math.min(1,(y-CEILING)/4000),weight=t*t*(3-2*t);
  return {max:max+(Math.min(610,490*g.fit.cruise)-max)*weight,
    boost:boost+(Math.min(MAX_SPEED,740*g.fit.boost)-boost)*weight};
}

// Hiss in the deck, quieter slipstream in thin air. Presentation only.
export function windLevel(y){
  const depth=Math.max(0,Math.min(1,(y-CLOUD_BASE)/(CLOUD_TOP-CLOUD_BASE)));
  const thin=Math.max(0,Math.min(1,(y-CLOUD_TOP)/(UPPER-CLOUD_TOP)));
  return 1+1.6*depth*(1-depth)-.58*thin*thin*(3-2*thin);
}

export function airReport(g){
  if(!g.atmosphere)return null;
  const {max,boost}=limitsAt(g);
  return {...g.atmosphere,band:g.orbit?.domain??band(g.pos[1]),max,boost,ceiling:g.orbit?.ceiling??CEILING};
}

// A continuous line out of the Rift. Horizontal gate normals match the
// original swept crossing test. Gate heights force two deck transitions.
export function cloudbreak(g){
  g.pos=[0,430,3100];
  const path=[
    [0,900,2000,'Release'],[0,1890,520,'Climb'],[130,2760,-880,'Cloud base'],
    [410,3860,-2300,'Breakout'],[820,5320,-4200,'High gate'],[880,6100,-6100,'Zenith'],
    [480,4850,-8200,'Dive'],[-120,3280,-10300,'Re-entry'],[-650,2110,-12100,'Clear air']
  ];
  g.route=path.map(([x,y,z,name],i)=>{
    const [px,,pz]=path[i-1]??g.pos,d=Math.hypot(x-px,z-pz);
    return {id:'cloudbreak:v1/'+i,name,pos:[x,y,z],radius:270,normal:[(x-px)/d,0,(z-pz)/d]};
  });
}
