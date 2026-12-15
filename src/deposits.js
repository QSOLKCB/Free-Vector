// SPDX-License-Identifier: Apache-2.0
// Fixed geological identity. A survey only reveals a seam. Neither rendering
// nor the pilot's equipment participates in generating its material account.
import {layout} from './atlas.js';
import {networkFor} from './orbital-layout.js';
import {CELL, createWorld} from './terrain.js';
import {WORLDS} from './worlds.js';

const freeze=Object.freeze;
const cache=new Map();
const minerals=['iron','ice','cobalt','crystal'];

// Use centres of the lower triangles on the same 40 m grid as terrain.sweep.
// Prefer exposed land near each district. The final candidate is on the dry
// graded apron, beyond the industrial structures, even for Pelagos.
function seam(terrain,atlas,anchor,roll){
  const {x,z}=atlas.find(s=>s.id===anchor);
  for(let trial=0;trial<=16;trial++){
    const fallback=trial===16;
    const dx=fallback?300:850+roll(370),dz=fallback?0:roll(651)-325;
    const i=Math.floor((x+dx)/CELL),j=Math.floor((z+dz)/CELL);
    const u=(i+1/3)*CELL,v=(j+1/3)*CELL;
    if(!fallback&&atlas.some(s=>Math.abs(s.x-u)<680&&Math.abs(s.z-v)<680))continue;
    const a=terrain.knot(i,j),b=terrain.knot(i+1,j),c=terrain.knot(i,j+1);
    if(Math.min(a,b,c)<4||Math.hypot(a-b,a-c)>CELL*.2)continue;
    const len=Math.hypot(a-b,CELL,a-c);
    return {pos:[u,terrain.height(u,v),v],normal:[(a-b)/len,CELL/len,(a-c)/len]};
  }
  throw RangeError('No exposed face at '+anchor);
}

function generate(world,seed){
  const network=networkFor(world,seed);
  const terrain=createWorld(seed,64000,world),atlas=layout(seed,64000,world);
  const sites=[];
  let state=(seed^WORLDS[world].seed^0x2647e15b)>>>0;
  function roll(n){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return Math.floor(n*state/4294967296);
  }
  function add(id,domain,name,face,mineral){
    const grade=1+roll(3);
    const initial=({iron:24,ice:18,cobalt:12,crystal:6})[mineral]+roll(4*grade);
    sites.push(freeze({id,world,seed,name,domain,mineral,initial,grade,
      pos:freeze(face.pos),normal:freeze(face.normal)}));
  }
  const anchors=world==='cinder'?['pad','mine','magma','ruin']:
    [world+'1-works',world+(world==='pelagos'?'2-works':'2'),world+'3',world+'1'];
  for(const [i,key] of anchors.entries()){
    const name=atlas.find(s=>s.id===key).name+' · seam '+(i+1);
    add('seam:v1/'+world+'/'+seed+'/'+i,'surface',name,seam(terrain,atlas,key,roll),minerals[i]);
  }

  // Face the clear central passage from the widest box in the actual
  // five-box union. The bounding sphere is not an extraction surface.
  const bodies=network.rocks.filter(r=>r.boxes[0].role==='mineral');
  for(const [i,rock] of bodies.entries()){
    const s=Math.sign(network.field.pos[0]-rock.pos[0]);
    const edge=b=>s>0?b.max[0]:b.min[0];
    const ledge=rock.boxes.reduce((a,b)=>s*edge(a)>s*edge(b)?a:b);
    const pos=ledge.min.map((v,k)=>k?(v+ledge.max[k])/2:edge(ledge));
    // The near west lower bank is a dependable starter claim. Deeper
    // strata vary the distribution while retaining all four minerals.
    const mineral=i<8?['iron','ice','iron','cobalt','ice','iron','crystal','cobalt'][roll(8)]:minerals[i-8];
    add(rock.id,'orbit',network.field.name+' · vein '+(i+1),{pos,normal:[s,0,0]},mineral);
  }
  return freeze(sites);
}

// One immutable set per world. No captain, extraction or scan state is cached.
export function depositsFor(world,seed){
  if(!Object.hasOwn(WORLDS,world)||!Number.isSafeInteger(seed)||seed<0||seed>4294967295)
    throw RangeError('Invalid survey patch');
  if(cache.get(world)?.seed!==seed)cache.set(world,{seed,sites:generate(world,seed)});
  return cache.get(world).sites;
}
