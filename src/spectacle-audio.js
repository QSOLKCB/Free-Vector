// SPDX-License-Identifier: Apache-2.0
// A presentation-only observer. The old FlightAudio graph and its signal
// receipts are independently replayable. No event writes back to a pilot.
import {FlightAudio,combatClip,combatPosition} from './audio.js';
import {jumpSound} from './jump-sound.js';
import {synthesize} from './spectacle-audio-bank.js';

const unit=x=>Math.max(0,Math.min(1,x));
const smooth=(p,v,ctx,lag=.04)=>p.setTargetAtTime(v,ctx.currentTime,lag);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const own=(object,key)=>Object.hasOwn(object,key);
const background={retro:6,classic:10,high:13,ultra:16};
const batteries={Pulse:'fire',Cannon:'rail',Broadside:'rail',Beam:'beam',Plasma:'plasma',
  Torpedo:'torpedo',Turret:'beam',Flare:'beam'};
const industrial=new Set(['process','collect']);
// Relative shaft note for each family. Larger engines can take several
// seconds to pass the listener, with a slower beat between the two rotors.
const registers={atlas:.84,titan:.79,leviathan:.76,mule:.75,excavator:.81,harvester:.71,
  seeker:1.12,peregrine:1.18,wraith:1.16,shrike:1.09,longhaul:.89,resolute:.94,
  ironclad:.86,vanguard:.79,dreadstar:.68,ark:.62};
const shaft=s=>{
  const hull=s.airframe??s.career?.hull??s.hull;
  return own(registers,hull)?registers[hull]:1;
};
const landed=new Set(['flight','capitalFlight','jumpFlight','campaignFlight']);

// [Redshift, Horizon, pulse, pursuit, Lantern Watch, Drop Hammer]. All
// voices loop on one 144 BPM grid. Only the crossfade targets change.
const score={
  original:[1,0,0,0,0,0], title:[.84,.6,0,0,.37,0],
  exploration:[.28,.83,0,0,.64,0], approach:[.48,.4,.35,0,.22,.26],
  commerce:[.25,.5,.45,0,.78,.08], industry:[.18,.21,.47,0,.24,.85],
  tension:[.53,.23,.78,0,0,.27], combat:[.86,0,.32,.84,.08,.19],
  fleet:[.61,.13,.51,.75,0,.92], tunnel:[.04,.45,0,.09,.13,0],
  chamber:[.24,.1,.28,.46,0,.49], escape:[.38,0,.65,.77,.24,.57],
  gate:[.17,.37,.63,0,.53,.12], transit:[.03,.93,.1,0,.98,0],
  briefing:[.06,.55,0,0,.74,.1], recovery:[.34,.95,0,0,.83,.15]
};

// The pilot is the listener in every flying camera. Local +Z is aft.
// A distant source behind the pressure bulkhead loses a little energy.
// In a tunnel the covered-path attenuation approximates absorption around
// a bend. Neither operation queries terrain, colliders or visibility.
export function projectSound(source,listener,spatial=true,covered=false){
  const {pan,level}=combatPosition(listener,source);
  const [x,y,z,w]=listener.q, p=listener.pos;
  const rear=(2*(x*z+w*y)*(source[0]-p[0])+2*(y*z-w*x)*(source[1]-p[1])+
    (1-2*(x*x+y*y))*(source[2]-p[2]))/Math.max(100,dist(source,p));
  return {pan:spatial?pan:0,level:level*(1-.21*unit(rear))*(covered?.63:1)};
}

export function fleetVoice(e,ship){
  switch(e.type){
    case 'fire':return own(batteries,e.weapon)?batteries[e.weapon]:null;
    case 'hit':return e.absorb>0&&!e.hull?'screen':'plate';
    case 'disabled':return e.system==='reactor'?'reactor':'short';
    case 'destroyed':return ship&&ship.hull!=='fighter'?'breach':'destroy';
    case 'launch':return 'bypass';
    case 'recover':case 'dock':return 'clamp';
    case 'salvage':return 'pickup-guard';
    case 'lost':case 'won':return e.type;
    default:return null;
  }
}

function surfaceScene(game,altitude){
  if(game?.status==='won')return 'recovery';
  if(game?.under?.inside)return null; // use the inherited room selector
  const cue=game?.living?.music;
  if(cue==='combat'||cue==='tension'||cue==='recovery')return cue;
  if(game?.prospect?.mode)return 'industry';
  if(game?.orbit&&game.pos[1]>14500)return 'commerce';
  if(game?.orbit&&game.pos[1]>9200||altitude<125)return 'approach';
  return 'exploration';
}

// Scan the existing channels once per frame. One emitter per side, even
// during carrier operations. Radial velocity is relative to the listener.
export function nearestMotor(list,listener,hostile){
  let best=null,range=1720;
  for(const s of list){
    if(!s||s===listener||s.retired||s.hp<=0||s.hull==='berth'||(s.side==='hostile')!==hostile)continue;
    const d=dist(s.pos,listener.pos);
    if(d<range){range=d;best=s;}
  }
  if(!best)return {level:0,pan:0,rate:1};
  let radial=0;
  for(let i=0;i<3;i++)radial+=(best.pos[i]-listener.pos[i])*((best.vel?.[i]??0)-(listener.vel?.[i]??0));
  const {level,pan}=projectSound(best.pos,listener);
  const fighter=best.hull==='fighter';
  return {pan,level:level*(fighter?.23:.34)*(1-range/1720)**2,
    rate:shaft(best)*(fighter?1.28:.65)*(.8+.48*unit(.5-radial/(Math.max(1,range)*1200)))};
}

export class SpectacleAudio extends FlightAudio {
  adaptive=true;
  spatial=true;
  reverb=true;
  engineLevel=.8;
  backgroundLimit=background.high;
  peakVoices=0;
  drops=0;
  changes=0;
  lastFrame=new WeakMap();

  configure(opts){
    this.adaptive=opts.adaptiveMusic!==false;
    this.spatial=opts.spatialAudio!==false;
    this.reverb=opts.reverb!==false;
    this.engineLevel=unit((opts.engineVol??opts.effectsVol??80)/100);
    this.backgroundLimit=own(background,opts.quality)?background[opts.quality]:background.high;
    if(!this.context)return;
    this.routing();
    this.arrange(this.requested??'original');
    if(this.room){
      if(!this.adaptive)smooth(this.room.stem.gain,0,this.context);
      if(!this.reverb)smooth(this.room.wet.gain,0,this.context);
    }
  }

  routing(){
    for(const bus of [this.fx,this.engineBus,this.ambient]){
      bus.channelCount=this.spatial?2:1;
      bus.channelCountMode='explicit';
    }
    smooth(this.engineBus.gain,this.engineLevel,this.context);
  }

  init(){
    super.init();
    const c=this.context;
    const bus=destination=>{
      const gain=c.createGain();
      gain.gain.value=0;
      gain.connect(destination);
      return gain;
    };
    // Independent engine/wind paths. A soft ceiling sits ahead of the
    // existing master/compressor to bound even coincident sample peaks.
    this.engineBus=bus(this.master);
    const redirect=(node,target)=>{node.disconnect();node.connect(target);};
    redirect(this.engine,this.engineBus);
    redirect(this.wind,this.ambient);
    for(const m of Object.values(this.motors))redirect(m.pan,this.engineBus);
    if(c.createWaveShaper){
      const clamp=c.createWaveShaper();
      clamp.curve=Float32Array.from({length:2049},(_,i)=>.87*Math.tanh((i/1024-1)/.87));
      for(const output of [this.fx,this.radio,this.music,this.ambient,this.engineBus])redirect(output,clamp);
      clamp.connect(this.master);
    }
    this.routing();
    this.bank=synthesize(c);
    const layer=(clip,output)=>{
      const gain=bus(output),node=c.createBufferSource();
      node.loop=true;node.buffer=clip;
      node.connect(gain);
      node.start(this.downbeat,Math.max(0,c.currentTime-this.downbeat)%clip.duration);
      return {node,gain};
    };
    this.stems.push(layer(this.bank.lantern,this.score).gain,layer(this.bank.hammer,this.score).gain);
    this.drive=layer(this.bank.drive,this.engineBus);
    this.requested='original';
    this.addedSamples=Object.values(this.bank).reduce((n,clip)=>n+clip.length,0);
  }

  start(){
    // Silent operation is valid in a disabled or restricted browser.
    if(this.asleep||globalThis.document?.hidden||this.unavailable)return;
    this.portTab=null;
    try{super.start();}
    catch{
      this.unavailable=true;
      this.dispose();
    }
  }

  volume(...levels){
    super.volume(...levels);
    if(this.engineBus)smooth(this.engineBus.gain,this.engineLevel,this.context);
  }

  arrange(name){
    this.requested=own(score,name)?name:'original';
    const scene=this.adaptive?this.requested:'original';
    if(scene===this.scene||!this.stems)return;
    this.scene=scene;
    this.changes++;
    const lag=scene==='combat'||scene==='fleet'?.12:.32;
    score[scene].forEach((v,i)=>smooth(this.stems[i].gain,v,this.context,lag));
  }

  play(name,listener,source,{cap=20,volume=1,pitch=1,inside=false,engine=false,lateral=0}={}){
    if(!this.active||!this.context)return;
    if(this.voices.size>=24||this.voices.size>=cap){this.drops++;return;}
    const clip=own(this.bank,name)?this.bank[name]:own(this.clips,name)?this.clips[name]:null;
    if(!clip)return;
    const c=this.context,voice=c.createBufferSource(),gain=c.createGain();
    const position=source&&listener?projectSound(source,listener,this.spatial,
      inside&&dist(source,listener.pos)>240):{pan:0,level:1};
    const pan=this.spatial&&(listener&&source||lateral)?c.createStereoPanner():null;
    voice.buffer=clip;
    voice.playbackRate.value=pitch;
    gain.gain.value=volume*position.level;
    voice.connect(gain);
    if(pan){pan.pan.value=lateral||position.pan;gain.connect(pan);}
    const tail=pan??gain;
    tail.connect(engine?this.engineBus:this.fx);
    if(this.reverb&&inside&&this.room&&!engine)tail.connect(this.room.send);
    this.voices.add(voice);
    voice.onended=()=>{
      voice.disconnect();gain.disconnect();pan?.disconnect();
      this.voices.delete(voice);
    };
    voice.start();
    this.count();
  }

  count(){this.peakVoices=Math.max(this.peakVoices,this.voices.size);}

  cue(name,event,game){
    if(!this.active)return;
    const inside=!!game?.under?.inside;
    if(event?.pos&&game?.combat&&['destroy','hit','incoming','miss','blast','deflect','fire'].includes(name)){
      const background=event.ally||name==='incoming'&&event.target&&event.target!=='player';
      const cap=name==='destroy'?23:background?this.backgroundLimit:name==='incoming'?22:20;
      this.play(combatClip(name,event),game,event.pos,{cap,inside,volume:background?.58:1});
      if(name==='fire'&&event.weapon===6)this.play('torpedo',null,null,{volume:.61,inside});
      if(name==='hit'&&game.combat.objects?.find(s=>s.id===event.id)?.shield>0)
        this.play('screen',game,event.pos,{cap,inside});
    }else{
      super.cue(name,event,game);
      if(name==='oreCut')this.play('cut',game,game?.prospect?.target?.pos,{inside});
      if(name==='impact')this.play('plate',null,null,{volume:.38,inside});
      if(name==='won')this.arrange('recovery');
    }
    this.count();
  }

  fleet(b){
    if(!this.active||this.lastFrame.get(b)===b.tick)return;
    this.lastFrame.set(b,b.tick);
    for(const e of b.events){
      const target=b.ships.find(s=>s.id===e.id);
      const clip=fleetVoice(e,target);
      if(!clip)continue;
      const heavy=target&&target.hull!=='fighter';
      const pilot=e.id===b.player.id;
      const vital=e.type==='disabled'||e.type==='destroyed'||e.type==='dock';
      const cap=clip==='won'||clip==='lost'?24:vital?23:pilot?20:this.backgroundLimit;
      const pitch=clip==='rail'&&e.weapon==='Broadside'?.68:clip==='beam'&&e.weapon==='Flare'?1.23:
        heavy&&clip==='plate'?.71:1;
      this.play(clip,b.player,e.pos,{cap,pitch,volume:pilot||vital?.94:.56});
    }
  }

  jump(b){
    const previous=this.lastFrame.get(b)??-1;
    if(!this.active||b.tick<=previous)return;
    this.lastFrame.set(b,b.tick);
    jumpSound(this,b);
    // A slow frame can straddle the admission tick. Observe an edge once,
    // and avoid playing an obsolete field swell on the destination side.
    if(b.phase==='transit'&&previous<b.transitTick)this.play('field',null,null,{cap:23});
    if(b.phase==='arrival'&&previous<b.arrivalTick)this.play('screen',null,null,{cap:23,volume:.54});
    this.count();
  }

  // Keep the immutable altitude transition in FlightAudio for ascent. A
  // local orbital Y coordinate is not an altitude over a planet.
  ship(b,mode){
    if(!this.active)return;
    const p=b.player,vacuum=mode!=='surface';
    const jumping=mode==='jump',heavy=jumping?b.heavy:p.hull!=='fighter';
    const nearby=jumping
      ? [b.convoy&&{...b.convoy,side:'union'},b.raider&&{...b.raider,side:'hostile'}]
      : b.ships;
    const threats=nearby.filter(s=>s?.side==='hostile'&&s.hp>0&&!s.retired).length;
    const music=jumping?(b.phase==='transit'?'transit':threats?'combat':b.phase==='departure'?'gate':'commerce'):
      threats&&nearby.length>=7?'fleet':threats?'combat':vacuum?'commerce':'exploration';
    const air=vacuum?23500:p.pos[1];
    super.update(p.speed,p.boosting,air,{orbit:vacuum,pos:[0,air,0],worldId:b.world,living:{music}});
    // Fleet frames can follow a surface sortie with little delay. Do not
    // let the inherited 170 ms atmospheric wind lag carry into vacuum.
    if(vacuum)smooth(this.wind.gain,0,this.context,.024);
    for(const side of ['union','dominion']){
      const motor=this.motors[side];
      const aim=nearestMotor(nearby,p,side==='dominion');
      smooth(motor.source.playbackRate,aim.rate,this.context,.08);
      smooth(motor.pan.pan,this.spatial?aim.pan:0,this.context,.07);
      smooth(motor.level.gain,aim.level,this.context,.08);
    }
    this.power(p,heavy);
  }

  update(speed,boosting,altitude,game,profile,windLevel=1){
    if(!this.active)return;
    const music=surfaceScene(game,altitude);
    const observed=music?{...game,living:{...game?.living,music}}:game;
    const before=this.room;
    super.update(speed,boosting,altitude,observed,profile,windLevel);
    if(this.room){
      // A muted engine cannot re-enter through the effects return.
      if(!before)this.engine.disconnect(this.room.send);
      if(!this.reverb)smooth(this.room.wet.gain,0,this.context);
      if(!this.adaptive)smooth(this.room.stem.gain,0,this.context);
    }
    this.power(game??{speed,boosting},false);
  }

  power(p,heavy){
    const speed=unit((p.speed??0)/(heavy?320:620)),note=shaft(p);
    const boost=!!p.boosting;
    const yaw=p.axes?.[1]??p.omega?.[1]??0;
    if(boost&&!this.boost)this.play('bypass',null,null,{engine:true,pitch:note*(heavy?.71:1)});
    if(Math.abs(yaw)>.22&&!this.turn)this.play('jet',null,null,{
      engine:true,pitch:note*(heavy?.62:1),lateral:-Math.sign(yaw)*.59});
    this.boost=boost;
    this.turn=Math.abs(yaw)>.22;
    const c=this.context;
    const level=(heavy?.22:note<.9?.122:.045)+speed*.07+(boost?.16:0);
    smooth(this.drive.gain.gain,p.systems?.engine?.hp===0?.08:level,c,.09);
    smooth(this.drive.node.playbackRate,note*((heavy?.69:1.28)+speed*.63+(boost?.22:0)),c,.16);
    if(heavy)smooth(this.turbine.playbackRate,note*(.49+speed*.76+(boost?.25:0)),c,.16);
  }

  port(tab,action){
    if(this.asleep||globalThis.document?.hidden)return;
    if(!this.active)this.start();
    if(!this.active)return;
    this.portTab=tab;
    const delivery=landed.has(action);
    this.arrange(delivery?'recovery':tab==='campaign'?'briefing':tab==='industry'?'industry':'commerce');
    smooth(this.layers.iron.level.gain,tab==='industry'?.41:.045,this.context,.17);
    smooth(this.layers.rift.level.gain,tab==='campaign'?.07:.11,this.context,.17);
    if(industrial.has(action))this.play('press');
    if(delivery)this.play('clamp',null,null,{cap:23});
  }

  pause(){
    this.portTab=null;
    if(!this.active)return;
    super.pause();
    this.boost=this.turn=false;
    smooth(this.drive.gain.gain,0,this.context,.006);
  }

  background(){
    this.sleepTab=this.portTab??this.sleepTab;
    this.asleep=true;
    this.pause();
    // Suspended contexts do not deliver delayed onended callbacks. Flush
    // the tracked sources synchronously before suspending the transport.
    for(const v of this.voices){
      v.stop();
      const done=v.onended;
      v.onended=null;
      if(this.voices.has(v))done?.();
    }
    this.context?.suspend?.().catch(()=>{});
  }

  foreground(){
    if(globalThis.document?.hidden)return;
    this.asleep=false;
    const tab=this.sleepTab;
    this.sleepTab=null;
    if(tab)this.port(tab);
    if(this.active&&this.context?.state==='suspended')this.context.resume().catch(()=>{});
  }

  stats(){
    return {active:this.active,state:this.context?.state??'inactive',musicScene:this.scene??null,
      voices:this.voices.size,peakVoices:this.peakVoices,dropped:this.drops,
      loops:this.context?17+(this.room?4:0):0,backgroundLimit:this.backgroundLimit,
      master:this.levels[0],engine:this.engineLevel,adaptive:this.adaptive,spatial:this.spatial,reverb:this.reverb,
      samplesAdded:this.addedSamples??0,changes:this.changes,available:!!globalThis.AudioContext&&!this.unavailable};
  }

  dispose(){
    this.addedSamples=0;
    this.bank=this.engineBus=this.drive=this.portTab=this.sleepTab=this.scene=null;
    this.asleep=this.boost=this.turn=false;
    super.dispose();
  }
}
