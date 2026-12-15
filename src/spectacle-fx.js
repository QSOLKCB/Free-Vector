// SPDX-License-Identifier: Apache-2.0
// A recording of *observations*, owned by one Three scene. Only scalar
// values and copies of vectors survive an event. No particle is a collider.
import * as T from '../vendor/three/three.module.min.js';
import { HULLS } from './capital-hulls.js';
import { presentation } from './presentation.js';

function budget(events,sparks,sprites,rings,fragments,smoke,lights){
  return Object.freeze({events,sparks,sprites,rings,fragments,smoke,lights});
}
export const FX_BUDGETS=Object.freeze([
  budget(4,16,12,4,4,0,0),
  budget(8,72,36,8,16,12,1),
  budget(16,200,84,18,46,32,1),
  budget(24,420,128,32,90,56,2)
]);

// The hot interval drives the burst. The longer tail belongs exclusively
// to cooling fragments and rising smoke. Distances below are artistic.
const recipe=(priority,hot,life,size,tint,streaks,plates,forks,puffs)=>
  ({priority,hot,life,size,tint,streaks,plates,forks,puffs});
const styles={
  contact:   recipe(1, 24,  32,  16,0xffb959,  7, 0,0, 0),
  shield:    recipe(2, 35,  44,  25,0x36d9ff,  5, 0,2, 0),
  extract:   recipe(2, 62, 125,  36,0x61ffc1, 23, 7,0, 3),
  asteroid:  recipe(2, 45, 126,  41,0xffce88, 15,11,0, 0),
  torpedo:   recipe(3,100, 135, 148,0x5ea5ff, 40, 0,3, 1),
  subsystem: recipe(3,120, 172,  62,0xff932f, 26, 7,3, 2),
  fighter:   recipe(4, 92, 342,  58,0xff712f, 40,13,0, 7),
  industrial:recipe(4,155, 450, 128,0xff822d, 51,17,2,13),
  reactor:   recipe(5,162, 255, 146,0x63eeff, 60,10,7, 4),
  capital:   recipe(6,268, 840, 280,0xff733b,105,44,7,16),
};
const maximum=FX_BUDGETS.at(-1);
const sat=x=>Math.max(0,Math.min(1,x));
const up=new T.Vector3(0,1,0);
const tau=2*Math.PI;

// Indexable randomness has no cursor. Dropping an offscreen effect or
// lowering detail cannot change the direction of any surviving shard.
function mix(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}
function noise(seed,i){return mix(seed+Math.imul(i+1,0x9e3779b9))/4294967296;}
function stamp(e,tick,pos,name){
  const key=name+'|'+(e.id??'')+'|'+(e.shot??'')+'|'+(e.system??'');
  let h=mix(tick);
  for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);
  for(let i=0;i<3;i++)h=mix(h^Math.round(pos[i]*32));
  return h;
}

// A miss includes contacts with an inert solid. The observer may check
// the reported contact against a rock face. It never casts another shot.
function rockFace(rocks,p){
  for(const r of rocks){
    if(Math.abs(p[0]-r.pos[0])>r.radius+.01)continue;
    if(r.boxes.some(b=>p.every((x,i)=>x>=b.min[i]-.01&&x<=b.max[i]+.01)))return true;
  }
  return false;
}

function emitter(){
  return {start:-Infinity,seed:0,name:'contact',p:new T.Vector3(),axis:new T.Vector3(),
    att:new T.Quaternion(),v:new T.Vector3(),priority:0,life:0};
}
function record(pool,e,tick,p,name,actor,normal,air,claimed){
  if(!p||p.length!==3||!p.every(Number.isFinite))return;
  const seed=stamp(e,tick,p,name), style=styles[name];
  // Prefer an empty slot. An old contact flash is expendable before an
  // ongoing capital break-up. Never evict for a lower-priority event.
  let use;
  for(const s of pool){
    if(tick===s.start&&s.seed===seed)return;
    if(s.start+s.life<=tick)s.priority=0;
    if(!use||s.priority<use.priority||s.priority===use.priority&&s.start<use.start)use=s;
  }
  if(use.priority>style.priority)return;
  use.start=tick;
  use.seed=seed;
  use.priority=style.priority;
  use.air=air;
  use.name=name;
  use.p.fromArray(p);
  use.att.identity();
  if(actor?.q?.length===4&&actor.q.every(Number.isFinite))use.att.fromArray(actor.q).normalize();
  use.axis.set(0,0,1).applyQuaternion(use.att);
  if(normal)use.axis.fromArray(normal).normalize();
  use.v.set(0,0,0);
  if(actor?.vel?.length===3&&actor.vel.every(Number.isFinite))use.v.fromArray(actor.vel).clampLength(0,240);
  use.size=style.size;
  if(name==='capital')use.size=Math.min(520,Math.max(168,(HULLS[actor.hull]?.radius??150)*1.55));
  if(name==='fighter')use.size=Math.min(105,Math.max(45,(e.radius??15)*3.2));
  // Never invent a second persistent wreck beside physical salvage.
  use.life=claimed?style.hot:style.life;
}

function surfaceEvent(pool,e,tick,g){
  const air=e.pos?.[1]<12000&&g.orbit?.domain!=='orbit'&&g.orbit?.domain!=='near';
  if(e.type==='oreCut'){
    // The event's position is the pilot. The visible cut belongs on the
    // seam itself. The real fragment and its quantity stay with Prospector.
    const face=g.prospect?.target;
    if(face)record(pool,e,tick,face.pos,'extract',null,face.normal,face.domain!=='orbit');
    return;
  }
  if(e.type==='miss'){
    if(g.network?.rocks&&e.pos&&rockFace(g.network.rocks,e.pos))record(pool,e,tick,e.pos,'asteroid',null,null,false);
    if(e.weapon===6)record(pool,e,tick,e.pos,'torpedo',null,null,air);
    return;
  }
  if(!['deflect','hit','destroy','blast','impact','counter'].includes(e.type))return;
  const target=g.combat?.objects?.find(t=>t.id===e.id);
  let name='contact';
  if(e.type==='destroy'||e.type==='blast'){
    if(e.kind==='nova')name='torpedo';
    else if(e.kind==='power'||target?.design==='reactor')name='reactor';
    else if(e.site||['fuel','mine','relay','crystal','radar'].includes(e.kind))name='industrial';
    else name='fighter';
  }else if(e.type==='deflect'||(e.type==='impact'&&g.shield>0)||
    target?.maxShield&&target.hp+e.amount>target.maxHp-target.maxShield)name='shield';
  if(e.type==='hit'&&e.weapon===6)record(pool,e,tick,e.pos,'torpedo',null,null,air);
  const loot=e.type==='destroy'&&(target?.air||g.combat?.pickups?.some(i=>i.wreck==='wreck:'+e.id));
  record(pool,e,tick,e.pos,name,target,null,air,loot);
}

function fleetEvent(pool,e,tick,b,torpedoes){
  if(e.type==='fire'){
    // Preserve the observed round type independently of the active bank
    // at impact. The spent round may already be gone on this tick.
    if(e.weapon==='Torpedo'){
      torpedoes[0]=(torpedoes[0]+1)%16;
      torpedoes[1+torpedoes[0]]=e.shot;
    }
    return;
  }
  if(e.type!=='hit'&&e.type!=='disabled'&&e.type!=='destroyed')return;
  const actor=b.ships.find(s=>s.id===e.id);
  const air=!!b.assignment?.surface;
  if(e.type==='hit'){
    if(e.shot>0&&torpedoes.includes(e.shot,1))record(pool,e,tick,e.pos,'torpedo',null,null,air);
    record(pool,e,tick,e.pos,e.absorb>0?'shield':'contact',null,null,air);
  }else if(e.type==='disabled'){
    record(pool,e,tick,e.pos,e.system==='reactor'?'reactor':'subsystem',actor,null,air);
  }else if(actor){
    const physical=actor.staticDrop||b.wrecks?.some(w=>w.source===e.id);
    record(pool,e,tick,actor.pos,actor.hull==='fighter'?'fighter':'capital',actor,null,air,physical);
  }
}

function jumpEvent(pool,e,tick,b){
  if(e.type==='burst'){
    const cargo=b.convoy?.id===e.id;
    record(pool,e,tick,e.pos,cargo?'capital':'fighter',cargo?b.convoy:b.raider,null,false);
  }else if(e.type==='hit'){
    // The event points at the source. The trace holds its endpoint.
    const trace=b.effects?.findLast(f=>f.type==='hit'&&f.tick===tick);
    if(trace)record(pool,e,tick,trace.to,'contact',null,null,false);
  }else if(e.type==='lost'&&b.reason==='Asteroid impact'){
    record(pool,e,tick,e.pos,'asteroid',null,null,false);
  }
}

// Five draw calls at saturation. The root owns the batches and their
// geometry/material. The radial map remains the view's shared texture.
export function createSpectacleFx(scene,glow){
  const group=new T.Group();
  group.name='Spectacle destruction';
  scene.add(group);
  const pool=Array.from({length:maximum.events},emitter);
  const active=[],torpedoes=new Uint32Array(17);
  const lamps=Array.from({length:maximum.lights},()=>{
    const lamp=new T.PointLight(0xffffff,0,1,2);
    lamp.visible=false;
    group.add(lamp);
    return lamp;
  });
  const batches={};
  const transparent={transparent:true,depthWrite:false};
  const add={...transparent,blending:T.AdditiveBlending};
  function batch(name,geometry,material,order){
    const b=new T.InstancedMesh(geometry,material,maximum[name]);
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);
    b.name=name;
    b.count=0;
    b.visible=b.frustumCulled=false;
    b.renderOrder=order;
    batches[name]=b;
    group.add(b);
  }
  batch('fragments',new T.BoxGeometry(),new T.MeshPhongMaterial({shininess:24}),0);
  batch('smoke',new T.PlaneGeometry(),new T.MeshBasicMaterial({...transparent,map:glow,opacity:.39}),1);
  batch('rings',new T.RingGeometry(.975,1,48),new T.MeshBasicMaterial(add),2);
  batch('sprites',new T.PlaneGeometry(),new T.MeshBasicMaterial({...add,map:glow}),3);
  batch('sparks',new T.CylinderGeometry(.06,.5,1,4,1,true),new T.MeshBasicMaterial(add),4);
  const all=Object.values(batches);
  const item=new T.Object3D(),color=new T.Color();
  const centre=new T.Vector3(),p=new T.Vector3(),dir=new T.Vector3();
  const next=new T.Vector3(),last=new T.Vector3(),line=new T.Vector3();
  let lights=0,disposed=false,limits=maximum;

  function put(name,tint,gain){
    const b=batches[name];
    if(b.count>=limits[name]||gain<.003)return;
    item.updateMatrix();
    b.setMatrixAt(b.count,item.matrix);
    b.setColorAt(b.count,color.setHex(tint).multiplyScalar(gain));
    b.count++;
  }
  function plane(name,camera,pos,size,tint,gain){
    item.position.copy(pos);
    item.scale.setScalar(size);
    item.quaternion.copy(camera.quaternion);
    put(name,tint,gain);
  }
  function vector(seed,i){
    const y=2*noise(seed,2*i)-1,angle=tau*noise(seed,2*i+1);
    const r=Math.sqrt(1-y*y);
    return dir.set(r*Math.sin(angle),y,r*Math.cos(angle));
  }
  function streak(origin,delta,width,tint,gain){
    const length=delta.length();
    if(length<.001)return;
    item.position.copy(origin).addScaledVector(delta,.5);
    item.scale.set(width,length,width);
    item.quaternion.setFromUnitVectors(up,delta.normalize());
    put('sparks',tint,gain);
  }

  // A local flash and a thin shock front. Stagger the capital ignitions
  // along the original hull axis. Normalised age is relative to each vent.
  function burst(s,style,camera,q,age,size,gain){
    const heavy=s.name==='capital',field=s.name==='shield',plasma=s.name==='reactor';
    const pulses=heavy?[1,3,5,7][q.level]:1;
    for(let i=0;i<pulses;i++){
      const t=(age-i*23)/(heavy?130:style.hot);
      if(t<0||t>=1)continue;
      const end=1-t;
      const radius=size*(i?.62:1)*(.15+Math.sqrt(t));
      const tint=heavy&&i===3?0x81f1ff:style.tint;
      p.copy(centre);
      if(i)p.addScaledVector(s.axis,size*(i%2===0?1:-1)*(.17+.18*Math.floor((i-1)/2)));
      const heat=gain*end*end;
      if(q.lights&&q.flashes&&lights<limits.lights&&heat>.05){
        const lamp=lamps[lights++];
        lamp.visible=true;
        lamp.position.copy(p);
        lamp.color.setHex(tint);
        lamp.distance=size*3;
        lamp.intensity=size*size*.57*heat;
      }
      if(!q.particles)continue;
      if(s.name!=='contact'&&s.name!=='extract'){
        plane('rings',camera,p,radius*(field?.83:1.34),tint,heat*.73);
      }
      plane('sprites',camera,p,radius*3.2,tint,heat*(field?.48:1.22));
      if(!field){
        plane('sprites',camera,p,radius*1.1,plasma?0xd8ffff:0xffedb9,heat*1.11);
        const lobes=[0,2,5,8][q.level];
        if(style.priority>=3)for(let j=0;j<lobes;j++){
          vector(s.seed+i,j).multiplyScalar(radius*.48);
          next.copy(p).add(dir);
          plane('sprites',camera,next,radius*(.56+noise(s.seed,j)),j%2?tint:0xffb854,heat*.56);
        }
      }
    }
  }

  function discharge(s,style,q,t,size,gain){
    const fraction=[.08,.35,.72,1][q.level];
    const n=Math.ceil(style.streaks*fraction);
    for(let i=0;i<n&&batches.sparks.count<limits.sparks;i++){
      vector(s.seed+73,i);
      if(s.name==='extract'&&dir.dot(s.axis)<0)dir.negate();
      const r=size*(.45+noise(s.seed+251,i)*1.66);
      p.copy(centre).addScaledVector(dir,r*(.04+t));
      streak(p,line.copy(dir).multiplyScalar(r*(.14-.10*t)),size*.017,
        i%4?style.tint:0xfff6c8,gain*(1-t));
    }
    // Broken electrical paths stay anchored at the centre. The branches
    // undulate continuously instead of flickering with render cadence.
    const m=q.level&&Math.ceil(style.forks*fraction);
    for(let i=0;i<m&&batches.sparks.count<limits.sparks;i++){
      vector(s.seed+128,i);
      last.copy(centre);
      for(let j=1;j<=7;j++){
        const phase=noise(s.seed+i,j)*tau+(q.motion?18*t:0);
        next.copy(centre).addScaledVector(dir,j*size*.115);
        next.x+=size*.085*Math.cos(phase);
        next.y+=size*.085*Math.sin(phase);
        streak(last,line.subVectors(next,last),size*.022,0x99eaff,gain*(1-t));
        last.copy(next);
      }
    }
  }

  function debris(s,style,q,t,size,camera){
    const fraction=[.08,.32,.69,1][q.level];
    const n=Math.ceil(style.plates*fraction);
    for(let i=0;i<n&&batches.fragments.count<limits.fragments;i++){
      vector(s.seed+707,i);
      if(s.name==='extract'&&dir.dot(s.axis)<0)dir.negate();
      const spin=t*(q.motion?9:.4)+i;
      const width=size*(.015+.065*noise(s.seed+529,i))*sat((1-t)*4);
      item.position.copy(centre).addScaledVector(dir,size*(.08+t*(.7+noise(s.seed+32,i)*2)));
      if(s.air)item.position.y-=size*t*t;
      item.rotation.set(spin,i*.81,spin*1.43);
      item.scale.set(width,width*.3,width*(.8+noise(s.seed,i)*1.8));
      const stone=s.name==='asteroid'||s.name==='extract';
      put('fragments',stone?0x958474:t<.21?0xff6635:0x85899b,1);
    }
    if(!s.air)return;
    const m=Math.ceil(style.puffs*fraction);
    for(let i=0;i<m&&batches.smoke.count<limits.smoke;i++){
      vector(s.seed+33,i);
      p.copy(centre).addScaledVector(dir,size*(.12+.55*t));
      p.y+=size*(.2+noise(s.seed,i))*t;
      const swell=size*(.35+1.4*t)*sat(t*10)*sat((1-t)*4);
      plane('smoke',camera,p,swell,s.name==='extract'?0xc59a6a:0x393843,1);
    }
  }

  function clear(){
    for(const b of all){
      b.visible=false;
      b.count=0;
    }
    for(const lamp of lamps){
      lamp.visible=false;
      lamp.intensity=0;
    }
    lights=0;
    active.length=0;
  }
  function reset(){
    clear();
    for(const s of pool){
      s.start=-Infinity;
      s.priority=0;
    }
    torpedoes.fill(0);
  }
  function event(e,tick,g,kind,opts){
    if(disposed)return;
    if(e.type==='jump'||e.type==='arrive'){
      reset();
      return;
    }
    if(!presentation(opts).effects)return;
    if(kind==='fleet')fleetEvent(pool,e,tick,g,torpedoes);
    else if(kind==='jump')jumpEvent(pool,e,tick,g);
    else surfaceEvent(pool,e,tick,g);
  }

  function draw(g,camera,opts){
    if(disposed)return;
    clear();
    const q=presentation(opts);
    if(!q.effects)return;
    limits=FX_BUDGETS[q.level];
    for(const s of pool)if(s.start<=g.tick&&g.tick<s.start+s.life)active.push(s);
    active.sort((a,b)=>b.priority-a.priority||b.start-a.start);
    if(active.length>limits.events)active.length=limits.events;
    for(const s of active){
      const style=styles[s.name],age=g.tick-s.start;
      const size=s.size*(q.motion?1:.49);
      centre.copy(s.p).addScaledVector(s.v,age/120);
      // A cockpit co-located with an impact must remain readable.
      const near=sat(centre.distanceTo(camera.position)/(size*1.6));
      const gain=near*(q.flashes?1:.13);
      if(age<style.hot){
        burst(s,style,camera,q,age,size,gain);
        if(q.particles)discharge(s,style,q,age/style.hot,size,gain);
      }
      if(q.particles)debris(s,style,q,age/s.life,size,camera);
    }
    for(const b of all)if(b.count){
      b.visible=true;
      b.instanceMatrix.needsUpdate=true;
      b.instanceColor.needsUpdate=true;
    }
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    reset();
    group.removeFromParent();
    for(const b of all){
      b.dispose();
      b.geometry.dispose();
      b.material.dispose();
    }
    group.clear();
  }
  function stats(){
    const kinds={};
    for(const s of active)kinds[s.name]=(kinds[s.name]??0)+1;
    const {sparks,sprites,rings,fragments,smoke}=batches;
    return {events:active.length,kinds,lights,disposed,
      batches:all.filter(b=>b.visible).length,fragments:fragments.count,
      sparks:sparks.count,sprites:sprites.count,rings:rings.count,smoke:smoke.count,
      particles:sparks.count+sprites.count+rings.count+smoke.count};
  }
  return {event,draw,reset,dispose,stats};
}
