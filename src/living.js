// Rulesets 4 and 5. A sortie owns all counters, orders and dialogue. Browser storage
// never enters the simulation. Only an arcade win can offer a continuation.
import { setDeparture } from './atmosphere.js';
import { RIFT, REGIONS } from './atlas.js';
import { deploy, cache } from './sorties.js';
import { WEAPONS } from './armoury.js';
import { obstacle } from './expedition.js';
import { spawn } from './squadron.js';
import { ahead, call, distance, freeSky } from './director.js';

export const STAGES=[
  ['First Contact','Intercept two Wisps over the Rift. Hold fire to lead a crossing target. Fly through supplies and finish quickly for a bonus.'],
  ['Iron Hammer','Clear all three batteries and both scramble fighters on the plateau.'],
  ['Firestorm','Intercept both Anvils and their Wisp escort above Ember Wells.'],
  ['The Siege','Keep the Union relief wing flying. Break the Dominion squadron over Meridian.'],
  ['The Guardian','Destroy the Warden and its entire guard. Watch for reinforcements at half strength.']
];
export const SCENARIOS={
  dogfight:['Dogfight','Turn into a pair of fast Razors over the Rift.'],
  survival:['Survival','Hold out for three waves on a single hull.'],
  convoy:['Convoy Defence','Guard a freighter on its run to Meridian.'],
  ground:['Ground Assault','Silence all three industrial batteries and clear the defending fighters.'],
  fleet:['Fleet Battle','Join a Union squadron in a pitched air battle.'],
  pursuit:['Canyon Pursuit','Chase two runners before they escape the Rift.'],
  guardian:['Guardian Encounter','Take down the Warden and all its guards, including reinforcements.'],
  custom:['Custom Battle','Choose the region, forces, supplies and victory rule.']
};
export const STORY=['A Signal in the Rift','You are an independent pilot flying a routine mail run through the Great Rift. Northbound traffic has gone quiet. Keep your receiver open.'];
const north={x:0,y:0,z:-1};
const clearsSector=(stage,s)=>stage>0||s==='ground'||s==='guardian'||s==='story';
const arcade=['contact','ground','firestorm','fleet','guardian'];
const bonus=['Finish within 20 s','Keep hull intact','Both Anvils in 35 s','Save all three allies','Use no Singularity'];
const price={scout:150,interceptor:250,heavy:450,guardian:1500};
const densities=['frontier','hostile','warzone'];

function choice(value,values,key){
  if(!values.includes(value))throw RangeError('Invalid '+key);
  return value;
}
function integer(value,min,max){
  if(!Number.isInteger(value)||value<min||value>max)throw RangeError('Outside sortie limits');
  return value;
}
function custom(o){
  return {
    friends:integer(o.friends??2,0,5),foes:integer(o.foes??4,1,8),
    family:choice(o.family??'mixed',['mixed',...Object.keys(price)],'family'),
    loadout:choice(o.loadout??'standard',['pulse','standard','full'],'loadout'),
    ammo:choice(o.ammo??100,[25,50,100],'ammo'),
    victory:choice(o.victory??'clear',['clear','survive','score'],'victory'),
    seconds:choice(o.seconds??120,[30,60,120,180],'seconds')
  };
}
function arm(c,loadout='full',fraction=1){
  const through={pulse:1,standard:5,full:7}[loadout];
  for(const w of WEAPONS.slice(2)){
    c.unlocked[w.id]=w.id<=through;
    c.ammo[w.id]=c.unlocked[w.id]?Math.ceil(fraction*w.capacity):0;
  }
  c.secondary=through===1?1:5;
}

function flight(g,kinds,{friend=false,guard=false,nose=north,order='intercept',range=1030,offset=0,wave=false}={}){
  const l=g.living,c=g.combat;
  // A blocked guard slot can be skipped. Every guard actually deployed
  // in a current clearance mission counts from its first tick in play.
  const required=!friend&&(!guard||g.ruleset===5);
  const squad='flight:v1:'+g.seed+'/'+l.scenario+'/'+(l.serial+1);
  const approaches=[nose];
  if(wave){
    // Near a corner multiple forward slots can clamp to the same position.
    // Approach from the interior on a level diagonal, even in a vertical climb.
    const d=Math.SQRT1_2;
    approaches.push({x:g.pos[0]<0?d:-d,y:0,z:g.pos[2]<0?d:-d});
  }
  for(const heading of approaches){
    // Spawn checks earlier slots in this attempt. Publish the roster and
    // objective count together only after every required slot fits.
    const combat={...c,objects:c.objects.slice(),allies:c.allies.slice()};
    const trial={...g,combat};
    const ships=kinds.map((kind,slot)=>{
      const side=offset+(slot%2?1:-1)*Math.ceil(slot/2)*190;
      const pos=ahead(g,heading,range+slot*215,side,45*slot+(friend?95:0));
      return spawn(trial,{id:squad+'/'+slot,squad,slot,kind,order,required,ally:friend,pos});
    });
    if(required&&!guard&&ships.includes(null))continue;
    l.serial++;
    c.objects=combat.objects;
    c.allies=combat.allies;
    c.total=combat.total;
    return ships;
  }
  if(!wave)throw Error('No clear arrival for '+squad);
  l.waveAt=g.tick+120;
  return null;
}

function authorities(g){
  for(const t of g.combat.objects){
    if(!t.site||!['mine','power','defence','array','radar','station','fuel'].includes(t.kind))continue;
    t.role=t.kind==='defence'?'silo':'battery';
    t.ready=185;
    t.state='watch';
  }
}

function convoy(g,story){
  const l=g.living;
  const name=story?'Petrel':'Orchid';
  const destination=story?[160,620,-5350]:[12500,1350,-17000];
  const cargo=spawn(g,{id:'ship:v1:union/'+name,kind:'cargo',name,order:story?'hold':'transit',
    originId:story?'route:v1:traverse':'site:v1:pad',destinationId:story?'buoy:v1:rift-9':'site:v1:outpost',
    destination,pos:story?[180,560,-3350]:[12830,1350,-14400],hp:story?38:48});
  l.cargo=cargo.id;
  l.phase='rescue';
  flight(g,story?['scout','interceptor']:['interceptor','scout','heavy'],{order:'raid',range:story?1110:1260});
  l.objective=story?'Rescue Petrel · down both raiders':'Defend Orchid to Meridian';
}
function survival(g,nose){
  const l=g.living;
  const wings=[['scout','scout'],['interceptor','interceptor','scout'],['heavy','interceptor','heavy']];
  if(!flight(g,wings[l.wave],{nose,range:1190,wave:l.wave>0}))return;
  l.wave++;
  l.objective='Wave '+l.wave+' / 3 · clear the sky';
  if(l.wave>1)call(g,'Kite','break','More contacts ahead. Break and re-engage!');
}
function setup(g,s){
  const l=g.living,c=g.combat;
  switch(s){
    case 'contact':
      flight(g,['scout','scout']);
      l.objective='Destroy both Wisps';
      break;
    case 'dogfight':
      flight(g,['interceptor','interceptor']);
      l.objective='Intercept both Razors';
      break;
    case 'ground':
      if(g.ruleset===4)for(const t of c.objects)if(t.site==='mine'){t.required=false;c.total--;}
      authorities(g);
      flight(g,['scout','interceptor'],{guard:true,range:1350,offset:360});
      l.objective=g.ruleset===5?'Clear batteries and fighters':'Destroy both marked installations';
      break;
    case 'firestorm':
      flight(g,['heavy','heavy'],{range:1320});
      flight(g,['scout'],{guard:true,offset:-520});
      l.objective=g.ruleset===5?'Clear Anvils and escort':'Eliminate both Anvils';
      break;
    case 'fleet':
      flight(g,['interceptor','interceptor','heavy','scout'],{order:'patrol',range:1420});
      flight(g,['heavy','interceptor'],{offset:-650,range:1930});
      flight(g,['interceptor','interceptor','interceptor'],{friend:true,order:'patrol',range:490,offset:315});
      l.objective='Break the siege · clear both wings';
      break;
    case 'guardian':{
      const [boss]=flight(g,['guardian'],{range:1560});
      boss.hp=boss.maxHp=88;boss.name='Warden IX';
      l.boss=boss.id;
      flight(g,['interceptor','scout'],{guard:true,offset:-440,range:1800});
      l.objective=g.ruleset===5?'Clear Warden IX and guards':'Defeat Warden IX';
      break;
    }
    case 'convoy':
      convoy(g,false);
      break;
    case 'pursuit':
      RIFT.slice(0,2).forEach(([x,z],slot)=>{
        spawn(g,{id:'runner:v1:'+slot,kind:slot?'interceptor':'scout',speed:slot?217:186,
          pos:[x,205,z-400],route:RIFT.slice(slot+1).map(([u,v])=>[u,205,v]),
          required:true,order:'flee',squad:'wing:v1:escape',slot});
      });
      l.objective='Catch both runners before the exit';
      break;
    case 'survival':
      arm(c,'standard',.16);
      survival(g,north);
      break;
    case 'custom':{
      const b=l.battle;
      arm(c,b.loadout,b.ammo/100);
      l.deadline=b.seconds*120;
      const kinds=Array.from({length:b.foes},(_,i)=>b.family==='mixed'?
        ['interceptor','scout','heavy','scout'][i%4]:b.family);
      l.formation=kinds;
      flight(g,kinds);
      flight(g,Array(b.friends).fill('interceptor'),{friend:true,offset:340,range:500});
      l.objective={clear:'Clear all hostiles',score:'Team kills · reach '+Math.min(3,b.foes),survive:'Stay alive until time expires'}[b.victory];
      break;
    }
    case 'story':
      l.phase='mail';
      l.objective='Fly north through the Rift';
      break;
    case 'living':
      authorities(g);
      l.objective='Open patrol · follow local signals';
      freeSky(g,north);
      break;
  }
}

export function launch(g,extent,o,depth=false){
  const stage=g.mode==='arcade'?integer(o.stage??1,1,5):0;
  const s=depth?'living':stage?arcade[stage-1]:g.mode==='instant'?
    choice(o.scenario??'dogfight',Object.keys(SCENARIOS),'scenario'):g.mode;
  const region=({ground:'iron',convoy:'iron',survival:'verdant',fleet:'iron',guardian:'glass',
    firestorm:'ash',living:o.start,custom:o.start})[s]??'rift';
  const density=s==='living'||s==='custom'?choice(o.density??'frontier',depth?[...densities,'peaceful']:densities,'density'):
    (stage>=4||['fleet','survival','guardian'].includes(s))?'hostile':'frontier';
  deploy(g,extent,region,12,s==='ground'?'hammer':'roam');
  // Archived traces opt into the original objective roster explicitly.
  // Escort, timed and score scenarios retain their own victory conditions.
  g.ruleset=clearsSector(stage,s)&&o.ruleset!==4?5:4;
  g.encounters={};
  const c=g.combat;
  Object.assign(c,{mission:'sortie:v2:'+s,density,hull:100,maxHull:100,airKills:0,allies:[],freighters:[],incoming:[]});
  const title=stage?STAGES[stage-1][0]:s==='story'?STORY[0]:s==='living'?REGIONS[region]:SCENARIOS[s][0];
  g.living={title,stage,scenario:s,phase:'engage',objective:'',mark:null,debrief:'',
    score:stage?integer(o.carry??0,0,999999):0,bonus:bonus[stage-1]??'',bonusWon:false,
    radio:null,music:'exploration',wave:0,serial:0,next:0,request:false,deadline:null,
    destroyed:0,arrivals:0,usedRare:false,lastAction:-1200,battle:s==='custom'?custom(o):null};
  if(s!=='living'&&s!=='ground'){
    // Non-participating sites remain physical scenery. The mail run reveals
    // one defended core only after a real escort, so it cannot be pre-cleared.
    c.objects=[];c.pickups=[];
    if(s==='story')g.pos=[0,560,-1760];
    else if(s==='convoy')g.pos=[12500,1350,-13500];
    else if(s==='pursuit')g.pos=[0,205,RIFT[0][1]];
    else if(s==='fleet')g.pos=[12900,1320,-14200];
    else if(s!=='contact'&&s!=='dogfight')g.pos[1]=Math.max(g.pos[1],region==='rift'?440:1180);
    g.visited=[g.terrain.region(g.pos[0],g.pos[2])];
  }
  arm(c);
  if(stage){
    if(stage===3&&g.ruleset===5)g.living.bonus='Clear the wing in 35 s';
    arm(c,stage<3?'standard':'full',.55);
    cache(c,'lead','weapon',ahead(g,north,295),stage<3?6:7);
    cache(c,'recovery','shield',ahead(g,north,850));
  }
  if(g.atmosphere)setDeparture(g);
  if(depth){
    if(o.scenario==='free' && o.density!=='peaceful')authorities(g);
    return; // Prepare all solid geometry before any new flight dispatch.
  }
  setup(g,s);
  weigh(g);
}

export function nextStage(g){
  const l=g.living;
  if(g.mode!=='arcade'||g.status!=='won'||l.stage>=5)return null;
  return {stage:l.stage+1,carry:l.score};
}

export function direct(g,nose){
  const l=g.living;
  if(l.radio?.until<=g.tick)l.radio=null;
  if(g.tick===1){
    if(l.radio)g.events.push({...l.radio,type:'radio',pos:g.pos.slice()});
    else if(l.scenario==='convoy')call(g,'Mara','mayday','Orchid to Kestrel! Raiders on our freight line.');
    else if(l.scenario==='story')call(g,'Vale','hunt','Mail flight seven, proceed north. Quiet morning.',3);
    else if(l.scenario==='fleet')call(g,'Kite','station','Union wing on station. Pick a target, Seven.');
    else call(g,'Vale','hunt','Kestrel Seven, you are cleared to engage.');
  }
  if(g.mode==='living')freeSky(g,nose);
  if(g.mode==='story'&&g.tick===360){
    convoy(g,true);
    call(g,'Mara','mayday','Mayday! Petrel here. Two raiders on my tail!');
  }
  if(l.waveAt===g.tick){
    if(l.scenario==='custom'){
      const c=g.combat;
      const previous=c.objects;
      const next=flight(g,l.formation,{nose,wave:true});
      if(next){
        for(const t of previous)delete g.encounters[t.id];
        c.objects=next;
        call(g,'Vale','warning','Fresh formation inbound.');
      }
    }else survival(g,nose);
  }
  if(l.boss&&!l.reinforced){
    const boss=g.combat.objects.find(t=>t.id===l.boss);
    if(boss.hp&&boss.hp<=boss.maxHp/2){
      l.reinforced=true;
      flight(g,['scout','interceptor'],{guard:true,nose,range:1650,offset:370});
      call(g,'Kite','break','Warden is closing. More guards inbound!');
    }
  }
}

function weigh(g){
  const c=g.combat,l=g.living;
  const lookup=id=>c.objects.find(t=>t.id===id&&t.hp)??c.allies.find(t=>t.id===id&&t.hp)??c.freighters.find(t=>t.id===id);
  if(g.waypoint?.object){
    const t=lookup(g.waypoint.object);
    if(t)g.waypoint.pos=t.pos.slice();
    else g.waypoint=null;
  }
  if(l.phase==='escort')l.mark=l.cargo;
  else{
    let r=Infinity;l.mark=null;
    for(const t of c.objects)if(t.hp&&(t.required||g.mode==='living'&&t.air)){
      const d=distance(g.pos,t.pos);
      if(d<r){l.mark=t.id;r=d;}
    }
    if(!l.mark&&l.cargo)l.mark=l.cargo;
  }
  l.music=g.tick-l.lastAction<360?'combat':g.tick-l.lastAction<780?'recovery':
    l.mark&&l.phase!=='escort'?'tension':'exploration';
}

function chapter(g,ship){
  const c=g.combat,l=g.living;
  const close=distance(g.pos,ship.pos)<1700&&obstacle(g,g.pos,ship.pos)===null;
  if(l.phase==='rescue'&&c.destroyed===c.total){
    l.phase='escort';
    l.objective='Escort Petrel · stay within 1.7 km';
    call(g,'Mara','thanks','They knew our route. Stay close to the buoy.');
    ship.order='transit';
    l.cover=0;
  }
  if(l.phase==='escort'){
    if(!ship.arrived){
      // Wait for the escort. Parked time at the destination never counts.
      if(close&&ship.order==='transit')l.cover++;
      ship.order=close?'transit':'hold';
      l.objective=close?'Escort Petrel · stay within 1.7 km':'Petrel holding · return within 1.7 km';
    }
    if(l.cover===610&&!l.escortSent){
      l.escortSent=true;
      spawn(g,{id:'wing:v1:petrel-escort',kind:'interceptor',ally:true,order:'escort',
        pos:[-500,735,-4710]});
      call(g,'Kite','station','I have your port side. The buoy is just ahead.');
    }
    if(!ship.arrived||!close||l.cover<480)return;
    l.phase='signal';
    l.reveal=g.tick+365;
    l.objective='Decode the intercepted transmission';
    call(g,'Mara','clear','Safe! I copied their signal. It came from Reach.',3);
  }
  if(l.phase==='signal'&&g.tick>=l.reveal){
    const site=g.sites.find(s=>s.id==='reach');
    const id='arm:v1:site/'+site.id;
    const y=Math.max(665,...g.boxes.filter(b=>b.site===site.id).map(b=>b.max[1]+95));
    c.objects.push({id,name:site.name,kind:site.kind,site:site.id,faction:'faction:v1:dominion',
      hp:18,maxHp:18,required:true,deadTick:null,pos:[site.x,y,site.z],radius:72,role:'silo',state:'watch',ready:g.tick+180});
    c.total++;
    spawn(g,{id:'wing:v1:reach-guard',kind:'interceptor',required:g.ruleset===5,pos:[920,y+65,-6430]});
    l.phase='assault';
    l.objective=g.ruleset===5?'Clear transmitter and guard':'Destroy the Reach transmitter';
    call(g,'Vale','signal','Dominion has our flight plans. Silence that array!');
  }
}

function complete(g,finish){
  const l=g.living;
  if(l.stage){
    const objectiveTick=g.combat.settleAt-85;
    l.bonusWon=[objectiveTick<=2400,g.combat.hull===100,objectiveTick<=4200,
      g.combat.allies.every(t=>t.hp),!l.usedRare][l.stage-1];
    l.score+=500*l.stage+(l.bonusWon?750:0);
    l.debrief=l.stage===5?'All five sectors clear. The relief ships are home.':'Next up · '+STAGES[l.stage][0];
  }else if(g.mode==='story'){
    l.debrief='Mara recovered tomorrow’s raid list. Every Union settlement is marked. The authorisation carries your own Kestrel transponder.';
  }
  l.music='recovery';l.phase='complete';l.mark=null;
  finish(g,'won',g.mode==='story'?'Petrel safe · signal recovered':'Sector secured');
}

export function adjudicate(g,finish){
  const c=g.combat,l=g.living;
  for(const e of g.events){
    if(e.type==='incoming'||e.type==='hit'||e.type==='impact')l.lastAction=g.tick;
    if(e.type==='fire'&&e.weapon===7)l.usedRare=true;
    if(e.type==='destroy'&&!e.ally){
      l.destroyed++;
      if(l.stage)l.score+=price[e.kind]??300;
    }
    if(e.type==='arrival'&&e.kind==='cargo')l.arrivals++;
  }
  weigh(g);
  if(g.mode==='living'){
    if(g.events.some(e=>e.type==='arrival'&&e.kind==='cargo'))
      call(g,'Mara','thanks','Made it to the terminal. Thanks for the cover.');
    else if(g.events.some(e=>e.type==='destroy'&&e.victim&&e.kind==='cargo'))
      call(g,'Kite','break','We lost the freighter. Clear the lane!');
    return;
  }
  const s=l.scenario;
  const ship=c.allies.find(t=>t.id===l.cargo);
  if(ship&&!ship.hp)return finish(g,'lost',ship.name+' lost with all cargo');
  if(s==='story'&&ship){chapter(g,ship);weigh(g);}
  if(s==='pursuit'&&c.objects.some(t=>t.arrived))return finish(g,'lost','A runner escaped');
  let done=c.total>0&&c.destroyed===c.total;
  if(s==='story')done=done&&l.phase==='assault';
  if(s==='convoy')done=ship.arrived;
  if(s==='custom'){
    g.remaining=Math.max(0,l.deadline-g.tick)/120;
    if(l.battle.victory==='score')done=c.destroyed>=Math.min(3,c.total);
    if(l.battle.victory==='survive'){
      if(done&&!(l.waveAt>g.tick)&&g.tick+480<l.deadline)l.waveAt=g.tick+480;
      if(g.tick>=l.deadline)return complete(g,finish);
      return;
    }
    if(!done&&g.tick>=l.deadline)return finish(g,'lost','Time expired');
  }
  if(s==='survival'&&done&&l.wave<3){
    if(!(l.waveAt>g.tick)){
      l.waveAt=g.tick+345;
      l.objective='Regroup · next wave in 3 s';
    }
    return;
  }
  // Independently check the live roster before starting and completing
  // the grace period. Passive flux cells and Union ships are not defenders.
  if(g.ruleset===5&&clearsSector(l.stage,s)&&
      c.objects.some(t=>t.hp>0&&(t.air||t.role||t.required)))done=false;
  if(!done){
    c.settleAt=null;
    return;
  }
  c.settleAt??=g.tick+85;
  if(g.tick>=c.settleAt&&!c.queue.length)complete(g,finish);
}
