// SPDX-License-Identifier: Apache-2.0
// A local drop zone, never a shortcut between berths. The fleet simulation
// owns motion, collisions, shield sectors, hangars and swept recovery. Only
// the input tape crosses the boundary into the captain's transaction log.
import {createBattle, battleTick} from './capital.js';
import {HULLS} from './capital-hulls.js';
import {CAPTAIN_HULLS, fitStats} from './fleet.js';
import {arm} from './capital-combat.js';
import {checkComplement, unrotate} from './carrier.js';
import {CAPTAIN_ENVELOPES} from './fleet-geometry.js';

export const MAX_TICKS=21600; // Three minutes at 120 Hz.
const clamp=(v,n=1)=>Math.max(-n,Math.min(n,v));
const diff=(a,b)=>a.map((x,i)=>x-b[i]);
const range=(a,b)=>Math.hypot(...diff(a,b));
const mm=v=>v.map(x=>Math.round(x*1000));
const assert=(ok,why)=>{if(!ok)throw RangeError(why);};
const heavyShips=['shrike','resolute','longhaul'];
const convoys=['industry','escort','convoy'];
const kinds={
  courier:['cargo','relay'], survey:['scan','beacon'], salvage:['wreck','cargo'],
  prospect:['deposit','scan'], extraction:['deposit','cargo'], industry:['escort','factory'],
  distress:['beacon','scan'], recovery:['wreck','cargo'], escort:['escort','beacon'],
  inspection:['scan','cargo'], negotiation:['relay','relay'], blockade:['intercept','wreck'],
  convoy:['escort','beacon'], subsystem:['subsystem','wreck'], wreck:['beacon','wreck'],
  relay:['relay','scan'], witness:['cargo','relay'], ledger:['beacon','scan','relay']
};
// Metres relative to the recovery field. All approach sectors start beyond
// the carrier mouth. The low passes stay above the two surface aprons.
const courses={
  courier:[[95,0,-1320],[650,80,-2340]],
  survey:[[-290,290,-1640],[480,570,-3060]],
  salvage:[[270,-150,-1440],[-420,-340,-2350]],
  prospect:[[-200,-210,-1290],[440,-340,-2950]],
  extraction:[[-305,240,-1600],[-1060,-270,-2440]],
  distress:[[440,-380,-1620],[1080,330,-2710]],
  recovery:[[-440,-140,-1780],[480,-600,-3110]],
  inspection:[[0,0,-1470],[-1290,130,-2330]],
  negotiation:[[350,0,-1950],[1280,290,-3100]],
  blockade:[[-110,200,-1180],[580,-170,-2280]],
  subsystem:[[275,120,-1320],[-290,-160,-2250]],
  wreck:[[-140,-260,-1300],[440,-690,-2980]],
  relay:[[295,400,-1840],[-980,855,-3140]],
  witness:[[-420,60,-1710],[900,-90,-2480]],
  ledger:[[140,-85,-1250],[-630,400,-2260],[780,190,-3320]]
};
const scans={
  beacon:[225,190,70,'Acquire carrier signal'], scan:[180,155,105,'Hold the reader steady'],
  deposit:[160,120,155,'Record the mineral spectrum'], wreck:[150,105,125,'Tractor the record case'],
  cargo:[165,125,106,'Transfer the sealed case'], relay:[170,115,135,'Synchronise the two copies']
};

function airframe(player,practice){
  if(practice)return {id:'archive',hull:'kestrel',equipment:[],hp:CAPTAIN_HULLS.kestrel.hp,heavy:false};
  const serial=player.capital?.active;
  const ship=serial?player.capital.ships.find(s=>s.id===serial):null;
  if(serial){
    const system=player.jump?.system??'reach';
    assert(ship&&heavyShips.includes(ship.hull)&&
      (system==='reach'&&ship.station===player.station||system==='lyra'&&ship.station==='lyraSpindle'),
      'Select a local heavy vessel or return to the regular ship.');
    return {id:serial,system,station:ship.station,hull:ship.hull,equipment:ship.upgrades.slice(),hp:ship.hp,heavy:true};
  }
  assert(Object.hasOwn(CAPTAIN_HULLS,player.hull)&&player.vessel,'Choose an eligible airframe.');
  return {id:player.vessel,hull:player.hull,equipment:player.equipment.slice(),hp:player.hp,heavy:false};
}

// The same tactical plan always places its contacts at the same offsets.
// The full captain is deliberately not passed to createBattle. This is a
// local, mission-supplied launch, outside the paid fleet duty contract.
function field(op,craft,peaceful,surface){
  const scenario=convoys.includes(op.kind)?'escort':
    op.kind==='subsystem'?'assault':op.kind==='blockade'?'intercept':'recovery';
  const b=createBattle({scenario,difficulty:peaceful?'peaceful':'cadet',
    hull:craft.heavy?craft.hull:'fighter',seed:49619});
  if(craft.heavy){
    b.station=craft.station;
    b.berth.id='slip/'+b.station;
    b.log[0].source=b.berth.id;
  }
  if(b.convoy){
    const routes={industry:[1070,-110,-2550],escort:[785,230,-3290],convoy:[880,-150,-2880]};
    b.convoy.end=routes[op.kind].map((x,i)=>b.origin[i]+x);
  }
  const p=b.player;
  if(craft.heavy)p.upgrades=craft.equipment;
  else{
    p.airframe=craft.hull;
    p.fit=fitStats(craft);
  }
  p.hp=craft.hp;
  arm(p,p.upgrades);
  if(surface){
    // Translate every anchor, including the launch transcript, together.
    const shift=v=>diff(v,[b.origin[0],b.origin[1]-550,b.origin[2]]);
    for(const ship of b.ships)ship.previous=ship.pos=shift(ship.pos);
    b.gate=shift(b.gate);
    b.launchGate=shift(b.launchGate);
    b.log[0].pos=shift(b.log[0].pos);
    b.origin=[0,550,0];
  }
  return b;
}

function objectives(b,op,peaceful){
  const steps=kinds[op.kind].map((kind,i)=>{
    const name=op.targets?.[i]??kind;
    const id=op.id+'/field/'+(i+1);
    if(b.convoy){
      return {id,kind,name,pos:i?b.convoy.end:b.convoy.pos,radius:i?825:610,
        maxSpeed:null,hold:i?1:240,task:i?'Stay with the hauler through its crossing':'Form up beside the hauler'};
    }
    if(['intercept','assault'].includes(b.scenario)&&!peaceful){
      return {id,kind,name,pos:b.ships.find(x=>x.side==='hostile').pos,radius:i?92:190,
        maxSpeed:null,hold:1,task:i?'Collect the dropped recorder':
          kind==='subsystem'?'Disable the Shrike drive · R selects engine':'Intercept both pickets'};
    }
    if(kind==='subsystem'||kind==='intercept')kind='scan';
    const [radius,maxSpeed,hold,task]=scans[kind];
    const pos=courses[op.kind][i].map((n,j)=>b.origin[j]+n);
    return {id,kind,name,pos,radius,maxSpeed,hold,task};
  });
  steps.push({id:op.id+'/extract',kind:'extract',name:b.home===b.carrier?'Dawn Ark':'External slip',
    pos:b.gate,radius:b.home.bay.radius,maxSpeed:200,hold:1,task:'Recover through the aperture'});
  return steps;
}

function launch(op,craft,options,rev){
  const {peaceful,wing,assist,practice}=options;
  assert(Object.hasOwn(kinds,op.kind),'Unknown operation.');
  const surface=op.kind==='courier'||op.kind==='prospect';
  assert(!surface||!craft.heavy,'Heavy vessels cannot use surface aprons.');
  if(craft.heavy)assert(craft.system===(op.system??'reach')&&
    (craft.station==='cinderEast'||craft.station==='lyraSpindle'),'No compatible mooring.');
  const battle=field(op,craft,peaceful,surface);
  const steps=objectives(battle,op,peaceful);
  const s={op:op.id,rev,vessel:craft.id,peaceful,wing,assist,guide:assist,practice,
    battle,surface,steps,stage:0,goal:steps[0],status:'flying',tick:0,reason:'',hold:0,
    dwell:0,previousMask:0,dragX:0,dragY:0,lever:null,tape:'',events:[],
    escort:false,recovered:false,disabled:false,shielded:false};
  inform(s);
  return s;
}

export function createSortie(player,operation,options={}){
  const {peaceful=true,wing=false,assist=true,practice=false}=options;
  assert([peaceful,wing,assist].every(x=>typeof x==='boolean'),'Invalid sortie settings.');
  return launch(operation,airframe(player,practice),{peaceful,wing,assist,practice:!!practice},player.rev);
}

// Every input is quantised before the simulation sees it. Each constant
// command occupies 14 ASCII bytes regardless of its duration. Maximum tape
// size 302,400 bytes even if a stick changes on every single simulation tick.
const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const keys=['guide','dock','shield','target','subsystem','battery','turret','wing','fire','secondary','boost','brake'];
const buttons=keys.slice(0,8);
const axes=['pitch','yaw','roll','throttle'];
const digit=x=>alphabet[x&63];
const pair=x=>digit(x>>6)+digit(x);
const duration=n=>digit(n>>12)+pair(n);
const finite=x=>Number.isFinite(x)?x:0;
function code(input){
  let mask=0;
  for(let i=0;i<keys.length;i++){
    const key=keys[i];
    if(input[key]||input.fleet?.includes(key==='guide'?'assistFleet':key))mask|=1<<i;
  }
  let value=digit((input.helmReset?1:0)|(input.level?2:0))+pair(mask);
  for(const key of axes)value+=digit(31+Math.round(clamp(finite(input[key]))*31));
  for(const key of ['dx','dy'])value+=pair(2047+clamp(Math.round(finite(input[key])*2048),2047));
  return value+digit(Number.isFinite(input.lever)?1+Math.round(Math.max(0,clamp(input.lever))*62):0);
}
const neutral=code({});
function decode(str){
  const extra=alphabet.indexOf(str[0]);
  const n=Array.from(str.slice(1),c=>alphabet.indexOf(c));
  assert(n.length===11&&!n.includes(-1),'Unknown flight command.');
  const mask=n[0]*64+n[1];
  const input={mask,helmReset:!!(extra&1),level:!!(extra&2)};
  for(let i=0;i<keys.length;i++)input[keys[i]]=!!(mask&(1<<i));
  for(let i=0;i<4;i++)input[axes[i]]=(n[i+2]-31)/31;
  input.dx=(n[6]*64+n[7]-2047)/2048;
  input.dy=(n[8]*64+n[9]-2047)/2048;
  input.lever=n[10]?(n[10]-1)/62:null;
  assert(code(input)===str,'Non-canonical flight command.');
  return input;
}
const idle=decode(neutral);
function record(s,str){
  if(str!==s.lastCode){
    s.lastCode=str;
    s.duration=1;
    s.current=str===neutral?idle:decode(str);
    s.prefix=s.tape;
  }else s.duration++;
  // Three spare bits of the duration word encode held auxiliary inputs.
  s.tape=s.prefix+duration(s.duration+32768*alphabet.indexOf(str[0]))+str.slice(1);
  return s.current;
}

function inform(s){
  const g=s.goal;
  const limit=g.maxSpeed?' · ≤ '+g.maxSpeed+' m/s':'';
  s.objective=g.task+' · '+g.name+limit;
  if(g.kind!=='extract'&&s.deniedUntil>s.tick)s.objective='Recovery locked · '+s.objective;
  if(g.kind==='extract'&&s.battle.notice?.until>s.tick&&s.battle.notice.reason!=='cancel')
    s.objective=s.battle.objective+' · '+s.objective;
}
function end(s,status,reason){
  s.status=status;
  s.reason=s.objective=reason;
}

function admit(s,details={}){
  const b=s.battle,p=b.player,g=s.goal;
  s.events.push({id:g.id,kind:g.kind,name:g.name,tick:b.tick,pos:mm(p.pos),
    velocity:mm(p.vel),target:mm(g.pos),duration:s.dwell,...details});
  s.hold=s.dwell=0;
  if(s.stage+1<s.steps.length){
    s.goal=s.steps[++s.stage];
    inform(s);
  }
}

// The pilot can resume at any time. Neutral controller noise or small
// tracking movements must not cancel approach. Thresholds follow Helmsman.
function control(s,input){
  const b=s.battle;
  const press=input.mask&~s.previousMask;
  s.previousMask=input.mask;
  const toggle=(press&1)||((press&2)&&s.goal.kind==='extract');
  if((press&2)&&s.goal.kind!=='extract')s.deniedUntil=b.tick+180;
  if(toggle){
    s.guide=!s.guide;
    s.dragX=s.dragY=0;
    s.lever=null;
  }
  if(s.guide){
    s.dragX=.94*s.dragX+input.dx;
    s.dragY=.94*s.dragY+input.dy;
    s.lever??=input.lever;
    if(input.boost||input.brake||Math.hypot(input.dx,input.dy)>=.08||
      Math.hypot(s.dragX,s.dragY)>=.12||input.lever!==null&&Math.abs(s.lever-input.lever)>.1||
      [input.pitch,input.yaw,input.roll,input.lever===null?input.throttle:0].some(x=>Math.abs(x)>.25))
      s.guide=false;
  }
  const fleet=[];
  if(!s.tick&&s.wing)fleet.push(b.convoy?'wing:protect convoy':'wing:follow');
  for(let i=2;i<buttons.length;i++){
    if((press&(1<<i))&&(i!==7||s.wing))fleet.push(buttons[i]);
  }
  if(!s.guide){
    b.assist=null;
    return {...input,fleet};
  }
  const cmd={fleet};
  if(s.goal.kind==='extract'){
    // A turn back to the deck can otherwise bring a close formation
    // through the pilot's own glidepath. Leave the wing on cover.
    if(b.wing==='follow'&&b.player.hull==='fighter')fleet.push('wing:hold');
    if(b.assist!=='dock')fleet.push('dock');
    return cmd;
  }
  if(b.target){
    if(!s.tick&&b.player.hull!=='fighter'&&!fleet.includes('shield'))fleet.push('shield');
    if(b.target==='raider1'&&b.scenario==='assault'&&!b.subsystem&&!fleet.includes('subsystem'))fleet.push('subsystem');
    if(b.assist!=='attack')fleet.push('assistFleet');
    cmd.fire=true;
    return cmd;
  }
  if(s.recoverId){
    if(b.assist!=='salvage'||b.wreckTarget!==s.recoverId)fleet.push('salvage:'+s.recoverId);
    return cmd;
  }
  b.assist=null;
  // Use ordinary flight controls between fixes. Accelerate only once the
  // nose is aligned. Never assign the pilot a synthetic position or speed.
  const p=b.player,t=s.goal;
  // A wide-winged pilot must clear the deck before turning abeam.
  if(b.convoy&&!b.cleared&&range(p.pos,b.launchGate)<155)return cmd;
  const target=b.convoy?[b.convoy.pos[0]-405,b.convoy.pos[1]+100,b.convoy.pos[2]-85]:t.pos;
  const [x,y,z]=unrotate(p.q,diff(target,p.pos));
  const angle=Math.atan2(x,-z),elevation=Math.atan2(y,Math.hypot(x,z));
  const {min,max,yawRate,pitchRate}=p.profile;
  const desired=b.convoy?Math.max(90,Math.min(255,95+Math.max(0,-z)*.4)):
    Math.min(295,(t.maxSpeed-26)+Math.max(0,Math.hypot(x,y,z)-t.radius-65)*.20);
  const close=b.convoy&&Math.hypot(x,y,z)<120;
  const speed=close?95:Math.abs(angle)>.65||Math.abs(elevation)>.65?min:desired;
  const agility=p.fit?.agility??1;
  cmd.dx=close?0:clamp(angle/agility,(p.profile.helmRate??yawRate)/120);
  cmd.dy=close?0:clamp(elevation/agility,pitchRate/120);
  cmd.throttle=clamp(((Math.min(max,speed)-min)/(max-min)-p.throttle)*150);
  return cmd;
}

function combat(s){
  const b=s.battle,g=s.goal;
  if(s.stage===0){
    const drive=b.scenario==='assault';
    const hit=b.events.some(e=>e.type==='disabled'&&e.source===b.player.id&&e.id==='raider1'&&e.system==='engine');
    const target=b.ships.find(a=>a.id===b.target);
    if(target)g.pos=target.pos;
    if(drive&&hit){
      s.disabled=true;
      admit(s,{component:'raider1/engine'});
    }else if(!drive&&!target&&b.contact)admit(s,{kills:b.kills});
    else if(!target)return end(s,'lost',drive?'Drive evidence destroyed · lock the engine with R.':'Pickets fled before contact.');
    else return;
  }
  if(s.stage!==1)return;
  const ship=b.ships.find(a=>a.id==='raider1');
  const id='wreck/0/raider1';
  if(ship.hp>0){
    s.goal.pos=ship.pos;
    s.goal.task='Secure the recorder · finish the disabled corvette';
  }else if(b.salvage.includes(id)){
    s.recovered=true;
    admit(s,{source:id});
  }else{
    const wreck=b.wrecks.find(x=>x.id===id);
    s.recoverId=id;
    s.goal.pos=wreck.pos;
    s.goal.task='Tractor the exposed recorder';
  }
}

function escort(s){
  const b=s.battle,v=b.convoy;
  if(v.hp<=0)return end(s,'lost','Convoy destroyed · try a closer escort.');
  if(s.stage===0){
    s.goal.pos=v.pos;
    if(b.cleared&&range(v.pos,b.player.pos)<=s.goal.radius)s.dwell++;
    else s.dwell=0;
    s.hold=s.dwell/s.goal.hold;
    if(s.dwell>=s.goal.hold)admit(s,{hauler:v.id});
  }
  if(v.retired){
    if(s.stage!==1||range(v.pos,b.player.pos)>s.goal.radius)
      return end(s,'lost','Hauler crossed without its escort · stay within formation.');
    s.escort=true;
    admit(s,{hauler:v.id,hp:Math.ceil(v.hp),contact:b.contact});
  }
}

function observe(s){
  const b=s.battle,p=b.player,g=s.goal;
  if(g.kind==='extract'){
    g.pos=b.gate;
    g.radius=b.home.bay.radius;
    if(b.home===b.berth)g.name='External slip';
    if(b.status==='won'){
      const crossing=b.events.find(e=>e.type==='dock');
      if(!crossing||!checkComplement(b.carrier.hangar))return end(s,'lost','Recovery record incomplete.');
      admit(s,{previous:mm(crossing.previous),dock:crossing.dock});
      end(s,'won',b.reason);
    }
    return;
  }
  if(b.status==='won')return end(s,'lost','Recovered too soon · complete every field objective before extraction.');
  if(b.convoy)return escort(s);
  if(!s.peaceful&&['intercept','assault'].includes(b.scenario))return combat(s);
  const inside=range(p.pos,g.pos)<=g.radius;
  if(b.cleared&&inside&&p.speed<=g.maxSpeed)s.dwell++;
  else s.dwell=0;
  s.hold=s.dwell/g.hold;
  if(s.dwell>=g.hold){
    if(g.kind==='wreck')s.recovered=true;
    admit(s);
  }
}

function advance(s,input){
  const b=s.battle;
  battleTick(b,control(s,input));
  s.tick=b.tick;
  s.shielded||=b.player.deflectUntil>0||!!b.samples.shield;
  if(b.status==='lost')return end(s,'lost',b.reason);
  if(s.surface&&b.player.pos[1]<=(CAPTAIN_ENVELOPES[b.player.airframe]??HULLS.fighter).radius)
    return end(s,'lost','Apron impact · hold above the landing field.');
  observe(s);
  if(s.status!=='flying')return;
  if(s.tick>=MAX_TICKS)return end(s,'lost','Carrier leaving station · retry from the briefing.');
  inform(s);
}
export function sortieTick(s,input){
  if(s.status!=='flying')return;
  if(input?.helmRoll!==undefined&&s.battle.player.hull!=='fighter')input={...input,roll:input.helmRoll};
  advance(s,record(s,input?code(input):neutral));
}

// Proofs contain no trusted counters, prices, damage figures or objective
// flags. Replay below derives all of them from the exact launch configuration.
export function sortieProof(s){
  if(s.status!=='won'||s.practice)return null;
  const {op,rev,vessel,peaceful,wing,assist,tape}=s;
  return {version:1,op,rev,vessel,peaceful,wing,assist,ticks:s.tick,tape};
}

function outcome(s){
  const b=s.battle;
  assert(s.status==='won'&&s.events.length===s.steps.length&&s.events.at(-1).kind==='extract',
    'Complete the objectives and recover through the aperture.');
  return {ok:true,ticks:s.tick,events:s.events,peaceful:s.peaceful,wing:s.wing,assist:s.assist,
    vessel:s.vessel,hp:Math.ceil(b.player.hp),kills:b.kills,escort:s.escort,disabled:s.disabled,
    recovered:s.recovered,launches:b.launches,shielded:s.shielded,dock:b.home.id};
}

// Consecutive career restores often repeat the same tactical flight. Cache
// verified results only, never objects returned by the caller. Revision is
// checked independently before any lookup. Tapes too large for this small
// cache always replay. Only these values influence the physical simulation.
const memo=new Map();
function keyFor(op,craft,options,tape){
  return tape.length>512?null:JSON.stringify([op.id,op.kind,op.targets,op.system,craft,
    options.peaceful,options.wing,options.assist,tape]);
}
function save(key,result){
  if(key){
    if(memo.size>=96)memo.delete(memo.keys().next().value);
    memo.set(key,structuredClone(result));
  }
  return result;
}
function intervals(tape,ticks){
  assert(typeof tape==='string'&&tape.length>0&&tape.length%14===0&&tape.length<=14*ticks,
    'Invalid flight tape.');
  let total=0,last;
  const batches=[];
  for(let i=0;i<tape.length;i+=14){
    let n=0;
    for(let k=i;k<i+3;k++){
      const c=alphabet.indexOf(tape[k]);
      assert(c>=0,'Invalid tick count.');
      n=n*64+c;
    }
    const str=digit(n>>15)+tape.slice(i+3,i+14);
    n&=32767;
    total+=n;
    assert(n>0&&total<=ticks&&str!==last,'Non-canonical flight interval.');
    last=str;
    batches.push({n,input:str===neutral?idle:decode(str)});
  }
  assert(total===ticks,'Flight duration differs.');
  return batches;
}
export function replaySortie(player,op,proof){
  try{
    const craft=airframe(player,false);
    assert(proof&&typeof proof==='object'&&!Array.isArray(proof)&&Object.keys(proof).length===9&&
      ['version','op','rev','vessel','peaceful','wing','assist','ticks','tape'].every(k=>Object.hasOwn(proof,k))&&
      proof.version===1&&proof.rev===player.rev&&proof.vessel===craft.id&&proof.op===op.id,
      'Wrong operation, revision or vessel.');
    const {peaceful,wing,assist,ticks,tape}=proof;
    assert([peaceful,wing,assist].every(x=>typeof x==='boolean')&&
      Number.isSafeInteger(ticks)&&ticks>=120&&ticks<=MAX_TICKS,'Invalid sortie settings.');
    const batches=intervals(tape,ticks);
    const key=keyFor(op,craft,proof,tape);
    if(memo.has(key)){
      const cached=memo.get(key);
      assert(cached.ticks===ticks,'Wrong flight duration.');
      return structuredClone(cached);
    }
    const s=launch(op,craft,{peaceful,wing,assist},player.rev);
    for(const {n,input} of batches){
      for(let i=0;i<n;i++){
        assert(s.status==='flying','Input after sortie end.');
        advance(s,input);
      }
    }
    return save(key,outcome(s));
  }catch(e){
    return {ok:false,reason:e.message};
  }
}

// Reproducible neutral input for the optional copilot. Never used to settle
// the live flight. The result must pass the same replay as any other tape.
export function guidedProof(player,op,{peaceful=true,wing=false}={}){
  const options={peaceful,wing,assist:true};
  const craft=airframe(player,false);
  const key=keyFor(op,craft,options,'guided');
  if(memo.has(key))return {...memo.get(key),rev:player.rev};
  const s=createSortie(player,op,options);
  while(s.status==='flying')sortieTick(s);
  assert(s.status==='won',s.reason);
  return save(key,sortieProof(s));
}
