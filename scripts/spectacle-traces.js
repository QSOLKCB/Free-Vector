// SPDX-License-Identifier: Apache-2.0
// Differential 120 Hz replay. Baseline has no observers. The other copies
// expose live state to the production observers before each comparison.
import assert from 'node:assert/strict';
import {DirectionalLight,HemisphereLight,PerspectiveCamera,Quaternion,Scene,Texture,Vector3} from '../vendor/three/three.module.min.js';
import {createClassic,createGame,step,HZ} from '../src/sim.js';
import {createBattle,battleTick} from '../src/capital.js';
import {createPassage,passageTick} from '../src/jump-flight.js';
import {SYSTEMS} from '../src/stellar.js';
import {newV3,transact} from '../src/career.js';
import {createSortie,sortieTick,sortieProof} from '../src/sovereign-flight.js';
import {OPERATIONS} from '../src/sovereign-story.js';
import {campaignDisplay} from '../src/sovereign-view.js';
import {presentation,TIERS} from '../src/presentation.js';
import {spectacleLayer} from '../src/spectacle-layer.js';
import {instruments} from '../src/spectacle-instruments.js';
import {SpectacleAudio} from '../src/spectacle-audio.js';
import {AudioProbe} from '../tests/spectacle-audio-context.js';

const gates=Object.values(SYSTEMS).flatMap(s=>s.gates);
const heavy=['shrike','longhaul','resolute'];
const arms=['reference',...TIERS,'muted','noParticles','switching'];
const scenarios=['training','carrier','slip','broadside','launch','wreck','assault','jump','campaign','mining'];
const count=(o,k)=>{o[k]=(o[k]??0)+1;};
const sha=()=>new Bun.CryptoHasher('sha256');
const digest=data=>sha().update(data).digest('hex');

// Preserve reference topology (e.g. player within ships), undefined,
// non-finite values and signed zero. Abort on unhandled field types.
// The NUL prefix is reserved for unambiguous scalar and reference tags.
export function stateHash(value,fixed){
  const ids=new WeakMap();
  let n=0;
  return digest(JSON.stringify(value,(_,x)=>{
    if(x===undefined)return '\0undefined';
    if(typeof x==='number'){
      if(Object.is(x,-0))return '\0-0';
      return Number.isFinite(x)?x:'\0'+x;
    }
    if(x===null||typeof x==='boolean')return x;
    if(typeof x==='string')return x.startsWith('\0')?'\0'+x:x;
    if(typeof x!=='object')throw Error('Unhandled state field '+typeof x);
    if(fixed?.has(x))return '\0@'+fixed.get(x);
    const prior=ids.get(x);
    if(prior!==undefined)return '\0#'+prior;
    ids.set(x,n++);
    if(!Array.isArray(x)&&Object.getPrototypeOf(x)!==Object.prototype&&Object.getPrototypeOf(x)!==null)
      throw Error('Unhandled state object '+x.constructor.name);
    return x;
  }));
}
function order(p,action){
  const result=transact(p,action);
  assert.ok(result.ok,action.type+' failed');
  return result.player;
}
const rig=t=>({brake:true,scan:t<144,mine:t>=144&&t<384,collect:t>=384});

function fixture(index){
  const lane=index%scenarios.length,round=Math.floor(index/scenarios.length);
  const name=scenarios[lane]==='mining'&&round%5>1?'training':scenarios[lane];
  const seed=(49619+Math.imul(index,0x9e3779b9))>>>0;
  let word=seed;
  function noise(){
    word=(Math.imul(word,1664525)+1013904223)>>>0;
    return word/2147483648-1;
  }
  const fixture={name,seed,kind:'fleet',advance:battleTick,length:14};
  let g;
  let command=()=>({dx:noise()*.001,dy:noise()*.001});
  if(name==='jump'){
    const gate=gates[round%gates.length];
    const p=newV3(seed);
    p.network={version:1};
    p.jump={version:1,system:gate.from,discoveries:[],transit:[]};
    g=createPassage(p,{to:gate.to,site:null,assist:true});
    // Actual station departure and guidance. Keep the entire crossing,
    // displacement and emergence, including all 180 transit ticks.
    for(let t=0;t<1928;t++)passageTick(g);
    assert.equal(g.phase,'departure');
    Object.assign(fixture,{kind:'jump',advance:passageTick,length:g.transitDuration+18,route:gate.id});
  }else if(name==='campaign'){
    const op=OPERATIONS[round%OPERATIONS.length],settle=op.id==='cs01';
    let player=newV3(seed);
    if(settle){
      player=order(player,{type:'campaignStart',rev:player.rev});
      player=order(player,{type:'campaignAccept',op:op.id,rev:player.rev});
    }
    const launch=()=>createSortie(player,op,{assist:true,wing:true,peaceful:true,practice:!settle});
    const trial=launch();
    while(trial.status==='flying'&&(settle||trial.stage===0))sortieTick(trial);
    assert.ok(settle?trial.status==='won':trial.stage===1);
    g=launch();
    while(g.tick<trial.tick-10)sortieTick(g);
    g.captain=player;
    Object.assign(fixture,{op,advance:(s,input)=>{
      sortieTick(s,input);
      if(settle&&s.status==='won'){
        const p=s.captain;
        s.captain=order(p,{type:'campaignFlight',rev:p.rev,op:s.op,proof:sortieProof(s)});
        assert.equal(s.captain.credits-p.credits,180);
        const c=s.captain.sovereignty;
        assert.equal(c.paid+c.fund,12000);
      }
    }});
  }else if(name==='training'){
    // Swept projectile admission and destruction of one live training drone.
    g=createClassic(seed);
    Object.assign(g.targets[0],{pos:[noise()*9,215,3000+noise()*16],hp:1});
    command=()=>({fire:true,boost:true,roll:noise(),yaw:noise()*.06});
    Object.assign(fixture,{kind:'surface',advance:step});
  }else if(name==='mining'){
    let p=newV3(seed);
    for(const action of [{type:'charter'},{type:'industry'},{type:'equip',id:'cutter'}])p=order(p,action);
    g=createGame(seed,'career',{player:p,to:'cinderEast',ascension:true,density:'peaceful'});
    const site=g.prospect.sites[12+round%4];
    g.waypoint={pos:site.pos.slice(),deposit:site.id,name:site.name};
    g.pos=site.pos.map((x,i)=>x+site.normal[i]*(490+noise()*12));
    g.q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3(...site.normal).negate()).toArray();
    g.speed=0;
    const start=round%2?448:376;
    for(let t=0;t<start;t++)step(g,rig(t));
    assert.equal(g.status,'flying');
    command=t=>rig(start+t);
    Object.assign(fixture,{kind:'surface',advance:step,length:10});
  }else if(name==='slip'||name==='carrier'){
    const hull=name==='slip'?heavy[round%heavy.length]:'fighter';
    g=createBattle({seed,hull,scenario:'recovery',difficulty:'peaceful'});
    // Qualified final approach fixture. No dock call, receipt or reward
    // injection. It must sweep the actual aperture at admitted velocity.
    g.tick=200;
    g.cleared=true;
    const pos=g.gate.slice(),speed=110+noise()*19;
    pos[0]+=noise()*12;
    pos[2]-=9+noise();
    Object.assign(g.player,{pos,q:[0,1,0,0],speed,vel:[0,0,speed]});
  }else{
    const assault=name==='assault';
    g=createBattle({seed,scenario:assault?'assault':'battle',
      hull:assault?heavy[round%heavy.length]:'resolute'});
    command=()=>({fire:true,secondary:true,yaw:.02*noise(),roll:.09*noise()});
    const start={broadside:55,launch:85,wreck:134,assault:0}[name];
    if(!assault)fixture.length=10;
    for(let t=0;t<start;t++)battleTick(g,{fire:true,secondary:true});
  }
  assert.equal(g.status,'flying');
  const tape=Array.from({length:fixture.length},(_,i)=>Object.freeze(command(i)));
  return {...fixture,g,tape};
}

// The map can exceed 2 MB. Hash every static field once and identify its
// objects by traversal index. Freeze those exact objects before reusing them
// across replays. Replacing a reference, even with a fresh copy, changes
// the per-tick digest. Never elide mutable actors, pickups, hazards or reserves.
export function snapshot(g){
  if(!g.terrain)return {copy:()=>structuredClone(g),read:stateHash};
  const template=structuredClone({...g,terrain:null});
  const terrain={...g.terrain};
  const {boxes,sites,network,under}=template;
  // installMachinery freezes the container but these same leaves translate each tick.
  const fixedBoxes=boxes?.filter(b=>!under.hazards.includes(b));
  const constants={boxes:fixedBoxes,sites,network,facilities:under?.facilities};
  const mapData=Object.fromEntries(Object.entries(terrain).filter(([,v])=>typeof v!=='function'));
  const mapHash=stateHash([constants,mapData]);
  const fixed=new WeakMap();
  let id=0;
  function pin(x){
    if(!x||typeof x!=='object'||fixed.has(x))return;
    fixed.set(x,id++);
    Object.freeze(x);
    for(const child of Object.values(x))pin(child);
  }
  pin(constants);
  pin(terrain);
  template.terrain=terrain;
  function copy(){
    const seen=new WeakMap();
    function clone(x){
      if(!x||typeof x!=='object'||fixed.has(x))return x;
      if(seen.has(x))return seen.get(x);
      const y=Array.isArray(x)?[]:Object.create(Object.getPrototypeOf(x));
      seen.set(x,y);
      for(const k of Object.keys(x))y[k]=clone(x[k]);
      return y;
    }
    return clone(template);
  }
  return {copy,read:g=>stateHash([mapHash,g],fixed)};
}

function settings(arm,tick){
  const cycle=arm==='switching';
  const quality=cycle?TIERS[tick%TIERS.length]:TIERS.includes(arm)?arm:'high';
  return {quality,effects:true,lights:true,particles:arm!=='noParticles',bloom:true,
    shadows:true,flashes:true,reducedMotion:cycle&&tick%3===0,
    spatialAudio:true,reverb:true,adaptiveMusic:true,engineVol:80};
}

// Real Three data paths and production sound, with an in-memory Web Audio
// clock. Native GL drawing and native audio are separate browser checks.
function observers(){
  const glow=new Texture(),eye=new PerspectiveCamera(65,16/9,.1,60000),offset=new Vector3();
  const renderer={shadowMap:{},info:{render:{calls:0,triangles:0}},
    render(scene){scene.updateMatrixWorld();}};
  // Require both instrument rails to emit a label on each cockpit draw.
  let labels=0;
  const ink={save(){},restore(){},setTransform(){},translate(){},rotate(){},
    createLinearGradient(){return {addColorStop(){}};},beginPath(){},moveTo(){},
    lineTo(){},closePath(){},fill(){},stroke(){},fillRect(){},fillText(){labels++;}};
  const canvas={width:960,height:540,getContext:()=>ink};
  const channel=campaignDisplay(canvas,{});
  const layers={};
  for(const kind of ['surface','fleet','jump']){
    const scene=new Scene();
    layers[kind]={scene,deck:spectacleLayer(scene,renderer,glow,kind,new DirectionalLight(),new HemisphereLight())};
  }
  const audio=new SpectacleAudio();
  let previous,sound;
  function reset(arm){
    previous=null;
    for(const {deck} of Object.values(layers))deck.reset();
    audio.pause();
    audio.context?.advance(4);
    sound=arm!=='muted';
    if(sound){
      audio.start();
      assert.ok(audio.active&&audio.context instanceof AudioProbe);
      audio.volume(.72,.8,.36,.8,.8);
    }
  }
  function observe(f,state,arm,tick,out){
    const g=state.battle??state;
    const b=f.op?{...g,assignment:{goal:state.goal,hold:state.hold,surface:state.surface,system:f.op.system}}:g;
    const opts=settings(arm,tick),q=presentation(opts),kind=f.kind;
    if(previous!==q.quality){
      if(previous)out.switches++;
      if(sound)audio.configure(opts);
      previous=q.quality;
    }
    const {deck}=layers[kind];
    for(const e of b.events)deck.event(e,b.tick,b,opts);
    const p=b.player??b;
    if(sound){
      audio.context.advance(1/HZ);
      if(f.op)channel.sound(audio,state,f.op);
      else if(kind==='fleet')audio.fleet(b);
      else if(kind==='jump')audio.jump(b);
      else for(const e of b.events)audio.cue(e.type,e,b);
      out.audioTicks++;
      if(kind==='surface')audio.update(b.speed,b.boosting,b.pos[1]-b.terrain.height(b.pos[0],b.pos[2]),b,b.profile);
      else audio.ship(g,b.assignment?.surface?'surface':kind);
      out.voices=Math.max(audio.stats().voices,out.voices);
    }
    function draw(){
      eye.quaternion.fromArray(p.q);
      eye.position.fromArray(p.pos).add(offset.set(0,20,86).applyQuaternion(eye.quaternion));
      eye.updateMatrixWorld();
      deck.draw(b,eye,opts,b.tick/HZ);
      labels=0;
      instruments(canvas,g,kind,opts,true);
      assert.equal(labels,2);
      const {fx:stats,ships:detail,environment:sky}=deck.stats().presentation;
      out.particles=Math.max(out.particles,stats.particles+sky.particles);
      out.fragments=Math.max(out.fragments,stats.fragments);
      out.plates=Math.max(out.plates,detail.plates);
      out.draws++;
      count(out.tiers,q.quality);
      if(!q.particles)assert.equal(stats.particles+stats.fragments+sky.particles,0);
    }
    draw();
    return draw;
  }
  function dispose(){
    audio.dispose();
    for(const {deck,scene} of Object.values(layers)){
      deck.dispose();
      assert.equal(scene.children.length,0);
    }
    glow.dispose();
  }
  return {reset,observe,dispose};
}

function compare(f,base,observer,arm,out,reference){
  const s=base.copy(),hashes=[base.read(s)];
  const view=arm!=='reference';
  if(view)observer.reset(arm);
  const events={};
  const same=(index,hash)=>{
    if(view)assert.equal(hash,reference[index],f.name+' seed '+f.seed+' '+arm+' offset '+index);
  };
  same(0,hashes[0]);
  for(const [i,input] of f.tape.entries()){
    if(s.status!=='flying')break;
    const previous=s.tick;
    f.advance(s,input);
    assert.equal(s.tick,previous+1);
    if(!view)for(const e of (s.battle??s).events)count(events,e.type);
    const redraw=view&&observer.observe(f,s,arm,i,out);
    const hash=base.read(s);
    same(i+1,hash);
    hashes.push(hash);
    if(view&&i===4){
      redraw();
      same(i+1,base.read(s));
      out.redraws++;
    }
  }
  if(view)assert.equal(hashes.length,reference.length);
  if(!view){
    const required={training:['destroy'],carrier:['dock'],slip:['dock'],broadside:['fire'],
      launch:['launch','hit'],wreck:['destroyed','wreck'],assault:['fire'],jump:['jump','arrive'],
      mining:[f.g.tick===376?'oreCut':'oreCollect']};
    for(const id of required[f.name]??[])assert.ok(events[id]>0,f.name+' needs '+id);
    if(f.name==='jump')assert.ok(s.arrivalTick&&s.arrivalTick-s.transitTick===s.transitDuration);
    if(f.name==='carrier'||f.name==='slip')assert.equal(s.status,'won');
    if(f.op){
      if(f.op.id==='cs01'){
        assert.equal(events.dock,1);
        assert.equal(s.captain.sovereignty.receipts.length,1);
      }else{
        assert.equal(s.stage,1);
        assert.equal(s.events[0].id,f.op.id+'/field/1');
      }
    }
    if(f.name==='mining')assert.equal((s.prospect.fragment?.qty??0)+s.prospect.collected,3);
  }
  const trace=digest(hashes.join(''));
  out.chain.update(trace);
  return {hashes,trace,events};
}

export function runHistories(histories=1000){
  const audio=globalThis.AudioContext;
  globalThis.AudioContext=AudioProbe;
  let observer;
  try{
    observer=observers();
    const report={schema:'FV-008-traces/1',histories,hz:HZ,ticks:0,comparisons:0,
      arms:{},coverage:{},events:{},operations:{},routes:{},windows:[]};
    const unique=new Set();
    for(const arm of arms)report.arms[arm]={chain:sha(),tiers:{},audioTicks:0,switches:0,draws:0,
      redraws:0,particles:0,fragments:0,plates:0,voices:0};
    for(let i=0;i<histories;i++){
      const f=fixture(i),base=snapshot(f.g);
      const {hashes,trace,events}=compare(f,base,observer,'reference',report.arms.reference);
      unique.add(trace);
      const ticks=hashes.length-1;
      for(const arm of arms.slice(1))compare(f,base,observer,arm,report.arms[arm],hashes);
      report.ticks+=ticks;
      count(report.coverage,f.name);
      if(f.op)count(report.operations,f.op.id);
      if(f.route)count(report.routes,f.route);
      for(const [name,n] of Object.entries(events))report.events[name]=(report.events[name]??0)+n;
      report.windows.push({seed:f.seed,scenario:f.name,start:f.g.tick,ticks,op:f.op?.id,route:f.route,
        inputs:stateHash(f.tape.slice(0,ticks)),initial:hashes[0],trace,events});
    }
    report.unique=unique.size;
    assert.equal(report.unique,histories);
    report.comparisons=report.ticks*(arms.length-1);
    for(const [name,a] of Object.entries(report.arms)){
      a.digest=a.chain.digest('hex');
      delete a.chain;
      if(name==='reference')report.digest=a.digest;
      else{
        assert.equal(a.digest,report.digest);
        assert.equal(a.redraws,histories);
        assert.equal(a.draws,report.ticks+histories);
        assert.equal(a.audioTicks,name==='muted'?0:report.ticks);
        if(name==='switching')assert.equal(a.switches,report.ticks-histories);
      }
    }
    if(histories>=1000){
      for(const id of scenarios)assert.ok(report.coverage[id]>=(id==='mining'?40:100),id);
      for(const op of OPERATIONS)assert.ok(report.operations[op.id]>0,op.id);
      for(const gate of gates)assert.ok(report.routes[gate.id]>0,gate.id);
      for(const id of ['fire','hit','destroy','launch','destroyed','wreck','dock','jump','arrive','oreCut','oreCollect'])
        assert.ok(report.events[id]>0,id);
      const {high,muted,noParticles}=report.arms;
      assert.ok(high.voices>0&&high.particles>0&&high.plates>0);
      assert.equal(muted.voices,0);
      assert.equal(noParticles.particles,0);
    }
    return report;
  }finally{
    try{observer?.dispose();}
    finally{
      if(audio===undefined)delete globalThis.AudioContext;
      else globalThis.AudioContext=audio;
    }
  }
}
if(import.meta.main)console.log(JSON.stringify(runHistories()));
