// SPDX-License-Identifier: Apache-2.0
// Metres in the pilot's local frame, -Z forward. Neither graphics nor dealer
// data are needed to derive physical coverage and muzzle anchors.
const pair=(x,y,z)=>[[-x,y,z],[x,y,z]];
const ports={
  kestrel:[...pair(1.97,0,-2.96),[0,-.09,-8.35]],
  swift:[...pair(1.97,0,-2.96),...pair(.64,-.51,-4.3),...pair(2.81,-.12,-2.12)],
  atlas:[...pair(1.97,0,-2.96),...pair(2.81,-.12,-2.12),[0,-.09,-8.35]],
  peregrine:[...pair(2.15,-.48,-2.8),[0,-.58,-6.6]],
  nomad:[...pair(1.8,-.48,-3.24),...pair(4.6,-.32,-4.35)],
  vindicator:[...pair(2.75,-.52,-9.05),...pair(5.2,-.36,-2.45),[0,-.86,-4.3]],
  spectre:[...pair(3.4,-.31,-2.61),[0,-.53,-4.3]],
  leviathan:[...pair(3.2,-1.25,-7.5),...pair(6.3,-.49,-2.8)],
  wraith:[...pair(2.1,-.53,-2.4),...pair(6.45,-.25,-6.4)],
  starhawk:[...pair(2.13,-.55,-5.9),...pair(5.17,-.49,-3.1),[0,-.91,-5.48]],
  pathfinder:[...pair(1.96,-.55,-3.18)],
  corsair:[...pair(1.46,-.41,-1.8),[0,-.42,-7.31]],
  titan:[...pair(5.98,-.52,-6.48)],
  sovereign:[...pair(3,-1.18,-7.3),...pair(6.6,-.35,-4.8),...pair(9.2,-.39,-1.1)]
};
for(const sockets of Object.values(ports)){
  sockets.forEach(Object.freeze);
  Object.freeze(sockets);
}
export const hardpoints=(id='kestrel')=>ports[id];

// Body stations [z, half width, top, bottom]. A wing is a succession of
// transverse sections [x, leading z, trailing z, upper y, underside y].
// Pod [x, front, exhaust plane, radius]. Fin [x, front, rear, height, cant].
export const FRAMES={
  peregrine:{
    body:[[-10.2,.09,.08,-.1],[-6.1,.66,.43,-.53],[-2,.98,.69,-.59],[3.9,.88,.54,-.66],[6,.26,.18,-.2]],
    cabin:[-5.8,.7,.62,1.39],
    wings:[
      [[.4,-5.3,-3.2,.14,-.09],[2.9,-3.18,-2.86,.04,-.12]],
      [[.9,-2.3,3.4,.13,-.27],[4.3,2.6,5.8,0,-.25],[6.4,6.1,7.2,-.21,-.39]]],
    engines:[[2.15,-2.8,7,.94]],
    fin:[2.3,1,6.1,2.6,1.46]
  },
  nomad:{
    body:[[-6.65,.8,.47,-.62],[-4.1,1.54,.94,-.94],[2.7,1.5,.97,-1.05],[6.1,.73,.55,-.59]],
    cabin:[-6.21,-.5,1.12,2.12],
    wings:[
      [[.7,-2.5,.4,.3,-.3],[5.6,-4.5,-2,.13,-.34],[8.15,-3.8,-1.53,.12,-.34]],
      [[.9,3.2,4.34,.21,-.26],[6,2.5,4.39,.15,-.3],[8.15,1.5,3.4,.12,-.34]],
      [[7.6,-3.4,3,.1,-.32],[9,-2.3,1.71,.15,-.33]]],
    engines:[[1.8,-3.1,6.25,1.02],[6.65,-4.9,4.9,.52]],
    fin:[6.62,.7,3.5,1.68,.22]
  },
  vindicator:{
    body:[[-5.2,.96,.84,-.9],[-3.2,1.9,1.27,-1.21],[1.4,2.12,1.1,-1.13],[6.2,1.71,.66,-.81],[7.4,.65,.4,-.36]],
    cabin:[-4.45,1.4,.98,2.19],
    wings:[[[.7,-1.9,5.9,.46,-.42],[4,-2.1,5.3,.42,-.48],[7.15,-.4,4.1,.08,-.32],[8.2,1.2,3.2,.06,-.25]]],
    engines:[[2.75,-8.85,7.65,1.34],[5.2,-2.3,5.5,.73]],
    fin:[3,-.12,6,3.1,.85]
  },
  spectre:{
    body:[[-5.1,.12,.16,-.12],[-3.25,.98,.52,-.53],[1.84,1.13,.65,-.62],[3.4,.37,.32,-.22]],
    cabin:[-4.5,.93,.72,1.41],
    wings:[[[.3,-4,1.7,.52,-.38],[3.8,-2.1,1.9,.26,-.34],[7.35,1.1,3.26,.06,-.28],
      [9.8,4.05,5.2,-.14,-.39],[10.12,5.28,5.52,-.15,-.25]]],
    engines:[[1.44,-2.88,3.36,.7]]
  },
  leviathan:{
    body:[[-11,1.13,.6,-.86],[-9,2.1,1.07,-1.23],[-6.5,1.73,1.24,-1.4],[7.2,1.8,1.35,-1.4],[9,1.21,.82,-.77]],
    cabin:[-10.4,-4.5,1.34,2.37],
    wings:[
      [[1,-5.51,6.18,.63,-.71],[5.72,-4.84,7,.45,-.69],[8.6,-1,6.25,.31,-.41]],
      [[6.4,3.3,6,.23,-.44],[9.6,5.9,7.25,.02,-.37]]],
    engines:[[2.25,4.5,10,1.41],[6.3,-2.8,8,1.23]],
    fin:[6.65,2.6,7,3.55,.53],
    // Detachable freight cassettes share a continuous keel.
    crates:[[-7.4,-3.3],[-3.1,1],[1.2,5.3]]
  },
  wraith:{
    body:[[-8.15,.2,.13,-.18],[-4.31,.69,.75,-.67],[1.84,1.3,.98,-.93],[5,1.12,.67,-.78],[7.25,.12,.16,-.16]],
    cabin:[-5.2,.9,.67,1.63],
    wings:[
      [[.75,.22,5.35,.38,-.4],[3.88,-2.32,3.66,.28,-.36],[6.43,-6.35,.18,.17,-.3],[7.4,-7,-4.62,.1,-.25]],
      [[.51,3.82,6.5,.38,-.09],[5.27,4.9,5.19,.27,-.04]]],
    engines:[[2.1,-2,6,.88]],
    fin:[1.72,.95,5.19,2.27,-1.07]
  },
  // Bastion split-delta. Twin foreplanes and a stepped rear edge are
  // separated by a row of armoured stabiliser pods.
  starhawk:{
    body:[[-7.62,.18,.2,-.15],[-5.1,1.03,.7,-.88],[-1.9,1.44,.95,-.96],[3.6,1.14,.81,-.85],[6.53,.63,.45,-.55]],
    cabin:[-5.32,-.09,.92,1.86],
    wings:[
      [[.8,-4.02,-1.2,.34,-.27],[2.1,-5.4,-1.93,.33,-.23],[4.02,-6.01,-5.35,.19,-.18]],
      [[.85,-2.2,4.5,.53,-.39],[3.52,-1.8,5.46,.38,-.31],[5.1,-2.72,4.8,.27,-.29],
        [7.25,.53,5.65,.11,-.14],[8.7,2.62,4.28,-.06,-.23]]],
    engines:[[2.13,-5.72,7.85,1.15],[5.17,-2.96,5.24,.88]],
    fin:[5.23,1.2,4.4,2.77,-1.17]
  },
  // A transverse survey yoke encloses a pair of open sensor bays. The
  // top and bottom of each opening remain free of invisible hull.
  pathfinder:{
    body:[[-8.33,.62,.45,-.64],[-6.36,1.32,.72,-.92],[-2.3,1.52,.96,-1.09],[1.85,1.3,1.09,-.81],[5.4,.91,.69,-.63],[8.2,.49,.44,-.32]],
    cabin:[-7.82,-1.77,1.21,2.1],
    wings:[
      [[.87,-4.77,-3.04,.24,-.25],[3.71,-5.85,-4.18,.2,-.3],[6.35,-5.05,-3.33,.14,-.32],[8.48,-3.07,-1.09,.14,-.33]],
      [[.85,2.7,4.3,.31,-.36],[3.71,3.69,5.41,.27,-.24],[6.35,2.79,4.5,.32,-.26],[8.48,.67,2.56,.2,-.28]],
      [[8.48,-3.07,2.56,.24,-.35],[9.61,-1.56,1.19,.35,-.42],[10.07,-.54,.17,.12,-.31]],
      [[1.15,-.9,.75,.15,-.19],[3.8,-.75,.54,.11,-.15],[6.92,-.28,.07,.04,-.11]]],
    engines:[[1.96,-3,6.7,.93]],
    fin:[8.83,-1.67,1.54,1.27,.49]
  },
  // Short span, long keel and an inward-canted pair of fins. Two
  // staggered, swept tip sections flare out behind the nozzles.
  corsair:{
    body:[[-9.55,.06,.12,-.11],[-6.32,.62,.46,-.42],[-2.72,.89,.56,-.64],[2.6,.82,.52,-.58],[4.7,.49,.4,-.43]],
    cabin:[-5.11,.24,.67,1.41],
    wings:[
      [[.46,-4.3,2.77,.26,-.19],[1.62,-1.35,3.96,.12,-.29],[3.28,1.57,6.1,.29,-.11],[4.56,4.56,7.09,.54,.12]],
      [[1.4,.93,2.75,.21,-.24],[2.71,-1.23,-.61,.12,-.16],[3.37,-3.04,-2.49,.07,-.12]]],
    engines:[[1.46,-1.67,6.61,.91]],
    fin:[1.54,1.85,5.64,3.23,-1.05]
  },
  // Four compact engines flank two long rows of freight cassettes.
  // A command tower overlooks the stern and the cargo loading rails.
  titan:{
    body:[[-11.88,1.05,.65,-.88],[-10.96,1.87,1.04,-1.09],[-7.44,1.86,1.19,-1.16],[-4.1,1.77,1.26,-1.35],
      [.02,1.86,1.3,-1.28],[4.3,1.83,1.28,-1.31],[8.53,1.97,1.01,-1.25],[10.07,1.62,.99,-1.01]],
    cabin:[-11.43,-6.85,1.39,2.44],
    wings:[
      [[1.52,-6.28,-3.09,.71,-.48],[4.86,-5.9,-3.26,.44,-.42],[7.87,-3.1,-1.04,.23,-.35]],
      [[1.32,4.01,8.2,.43,-.63],[5.45,2.15,7.04,.36,-.57],[8.4,1.1,4.57,.22,-.43]]],
    engines:[[5.98,-6.33,9.54,1.17],[8.02,-2.71,6.9,.87]],
    tower:[1.35,7.37],
    crates:[[-8.9,-4.76],[-4.63,-.52],[-.4,3.72],[3.84,7.95]]
  },
  sovereign:{
    body:[[-9.8,.38,.31,-.37],[-6.6,1.76,1.33,-1.31],[-1.92,2.49,1.84,-1.58],[5.94,2.5,1.66,-1.48],[9.13,1.65,1.2,-1.03]],
    cabin:[-8,1.34,1.33,3.02],
    wings:[
      [[1,-5.26,7,.6,-.66],[6.55,-3.94,6.74,.43,-.6],[9.1,.31,5.76,.23,-.54],[11.3,4,7.3,.04,-.43]],
      [[2,-6.18,-3.64,.46,-.44],[5.1,-5.1,-2.2,.28,-.34],[6.6,-4.8,-3.6,.2,-.27]]],
    engines:[[3,-7,9.8,1.58],[6.6,-4.4,7.1,1.13],[9.2,-1,5.48,.81]],
    fin:[3,1.21,8.44,4.2,1.72],
    tower:[1.45,7.13]
  }
};

function seal(values) {
  if(typeof values!=='object')return;
  Object.values(values).forEach(seal);
  Object.freeze(values);
}
seal(FRAMES);

// Derive closed boxes from the same stations as the meshes. Shoulder details
// stay inside each component's envelope. The first three ships retain their old boxes.
function envelope(id,h) {
  const boxes=[];
  function part(x,y,z,X,Y,Z) {
    const min=Object.freeze([x-.01,y-.01,z-.01]),max=Object.freeze([X+.01,Y+.01,Z+.01]);
    boxes.push(Object.freeze({min,max}));
  }
  function bay(x,w,b,t,z,Z){part(x-w,b,z,x+w,t,Z);}
  h.body.slice(1).forEach(([z,w,t,b],i)=>{
    const [Z,W,T,B]=h.body[i];
    bay(0,Math.max(w,W),Math.min(b,B),Math.max(t,T),Z,z);
  });
  const [front,rear,w,roof]=h.cabin;
  bay(0,w+.12,0,roof+.06,front,rear);
  if(h.crates)bay(0,.88,1.1,1.58,-4,6.5);
  if(h.tower)bay(0,1.4,.9,2.64,...h.tower);
  for(const s of [-1,1]){
    for(const wing of h.wings)wing.slice(1).forEach(([x,z,Z,t,b],i)=>{
      const [X,a,A,u,c]=wing[i];
      part(s>0?X:-x,Math.min(b,c),Math.min(z,a),s>0?x:-X,Math.max(t,u)+.048,Math.max(Z,A));
    });
    for(const [x,z,Z,r] of h.engines)bay(s*x,r,-r,1.14*r,z,Z);
    if(h.fin){
      const [x,z,Z,t,c]=h.fin;
      bay(s*(x+.5*c),Math.abs(c)*.5+.12,.28,t,z,Z);
    }
    if(h.crates)for(const [z,Z] of h.crates)bay(3.42*s,1.67,-1.45,1.69,z,Z);
  }
  for(const [x,y,z] of ports[id])bay(x,.18,y-.16,y+.47,z,z+1.54);
  // Bound the entire rotated box by its most distant corner.
  const radius=Math.max(...boxes.map(({min,max})=>
    Math.hypot(...min.map((a,i)=>Math.max(Math.abs(a),Math.abs(max[i]))))));
  return Object.freeze({boxes:Object.freeze(boxes),radius});
}
export const ENVELOPES=Object.freeze(Object.fromEntries(
  Object.entries(FRAMES).map(([id,h])=>[id,envelope(id,h)])));

// Preserve the exact reference camera on all three legacy variants.
export function chaseDistance(id, metres) {
  return metres * Math.max(1,(ENVELOPES[id]?.radius??9.1)/9.1);
}
