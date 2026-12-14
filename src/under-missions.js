// FV-005. Read the live sortie once per authoritative tick, after damage,
// guardian transitions and cargo arrival. The UI alone owns durable progress.
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { call, distance } from './director.js';
import { obstacle } from './expedition.js';
import { sphereEntry } from './contact.js';
import { spawn } from './squadron.js';
import { cache } from './sorties.js';
import { defence, guardian } from './under-combat.js';

const HZ=120;
const offset=([x,y,z],dx,dy,dz)=>[x+dx,y+dy,z+dz];
const facility=g=>g.under.facilities[g.under.region];
const at=(g,key,...args)=>offset(facility(g).nodes[key],...args);
const title=(group,region,name,brief)=>Object.freeze({group,region,name,brief});
export const MISSIONS=Object.freeze({
  manifest:title('story','rift','The Missing Manifest',
    'The raid list bears your transponder. A Union courier has the matching bill of lading. Fly cover through the ambush, follow the duplicate signal into Glasswing, then choose who learns the crew’s names.'),
  beneath:title('story','iron','Beneath the Surface',
    'The freight trail ends at Helix Deepworks. Defeat the outer watch before entering from the south. Follow the prototype through its laboratory. Double back through the test hall and climb the service shaft to the classified archive.'),
  equity:title('story','iron','Negative Equity',
    'A release order should erase a debt. Someone has been trading the same order twice. Raid the enforcement line, shut down the prototype programme and take the original from the Sentinel.'),
  freedom:title('story','iron','The Price of Freedom',
    'Get the signed orders into daylight. Take the north exit before the purge, then defend Petrel above the plateau and stay with her until she reaches Meridian.'),
  run:title('arcade','verdant','Tunnel Run',
    'Race the reservoir spillway south to north in 90 seconds. Stay on the lit spine through the bend and clear the north portal.'),
  industry:title('arcade','iron','Industrial Assault',
    'Enter Helix from the south. Shoot through the shutter, silence the turret, destroy the generator and cross the north exit. Hold Pulse on the central lane.'),
  cavern:title('arcade','glass','Cavern Combat',
    'A salvage crew is trapped at Blackglass. Intercept the first patrol, then take the second flight apart inside the vault. Cut throttle before turning.'),
  sentinel:title('arcade','iron','Guardian Encounter',
    'Break the Helix Sentinel’s two power nodes. When it brings up a second shield, clear its guard before making your final pass.'),
  escape:title('arcade','ash','Reactor Escape',
    'Bring down the Inferno Core by destroying its conduits and support wing. When the siren sounds, fly north and leave the mountain before containment fails.'),
  dogfight:title('instant','verdant','Underground Dogfight',
    'A pair of security fighters holds the reservoir vault. Enter at cruise speed and use the full height of the chamber.'),
  pursuit:title('instant','rift','Tunnel Pursuit',
    'A courier drone is running north through Glasswing. Chase it down before it can escape. Boost on the straights.'),
  reactor:title('instant','ash','Reactor Assault',
    'Fly through the south portal, break the sentry and destroy the geothermal reactor. Escape through the north portal before the countdown ends.'),
  survival:title('instant','glass','Cavern Survival',
    'Survive three increasingly heavy patrols in Blackglass. Recover scattered supplies between attacks. No hull repairs.'),
  guardian:title('instant','iron','Underground Guardian',
    'Duel the Helix Sentinel in its test chamber. Destroy its shield nodes, then bring down the summoned guard and the exposed platform.'),
  emergency:title('instant','ash','Emergency Escape',
    'Containment has already failed. Leave the Inferno Complex through its north portal. Follow the lit lane past the moving machinery.'),
  survey:title('expeditions','verdant','Cavern Survey',
    'Sample the turbine lake, trace the stream through the flood basin and return to the atmosphere downstream.'),
  glasswing:title('expeditions','rift','Glasswing Deep Run',
    'Follow the whole freight line from the south portal through the transfer hall to the north. Watch for the moving platform.'),
  secret:title('expeditions','glass','Hidden Passage Discovery',
    'Find the forgotten lift in Blackglass. Follow the branch, climb into the upper seam, scan the hidden room and take the bypass back to open sky.'),
  navigation:title('expeditions','iron','Industrial Navigation Challenge',
    'Breach the shutter with Pulse, follow the main production line and scan the transfer hub, assembly hall and emergency sluice in order.')
});

const enter={kind:'enter',key:'entry',name:'Enter south portal'};
const exit={kind:'exit',key:'exit',name:'Leave by north portal'};
const evacuate={kind:'escape',key:'exit',name:'Escape north',seconds:65};
const scan=(key,name,line,radius=156)=>({kind:'scan',key,name,line,radius});
const marker=(g,s)=>s.offset?at(g,s.key,...s.offset):facility(g).nodes[s.key];
const fight=(name,team,line)=>({kind:'clear',name,team,line});
const shutter={kind:'shutter',key:'gate',name:'Break security shutter'};
const siege=(variant,line)=>({kind:'guardian',variant,name:'Destroy both shield nodes',line});
const escort={kind:'escort',name:'Fly cover within 2 km'};
const mission=(id,line,legs,debrief)=>({id,line,legs,debrief});
const northRun=[enter,scan('gate','Intake'),scan('bend','Bend'),scan('hub','Transfer hub'),
  scan('arena','Main chamber'),scan('escape','Spillway'),exit];
const hidden=[enter,scan('hub','Find the junction'),scan('spur','Follow the side passage'),
  scan('shaft','Climb the shaft'),scan('secret','Scan the hidden room'),
  scan('bypass','Descend the bypass'),scan('arena','Rejoin the spine'),exit];
const survey=[enter,scan('hub','Flood control'),scan('arena','Sample the turbine lake'),
  scan('cistern','Enter the flood basin'),scan('weir','Inspect the weir'),
  scan('escape','Rejoin the spillway'),exit];
const vault=['Vale','warning','Watch your turn. The walls come up fast.'];
const exposure=['Kite','contact','Pick off the feeds on either side of the vault.'];
const intro=['Vale','hunt','South portal ahead. Stay on the lit line.'];

// A phase has one completion rule. In particular, the exit is an oriented
// crossing in its own phase, never a position test during a reactor kill.
const scripts={
  manifest:mission('manifest',['Mara','mayday','Seven, a courier called Finch has your tail number on two manifests. Raiders are closing!'],[
    fight('Defend Finch · break the raid','distress'),
    {...escort,line:['Finch','thanks','Those orders say I was sold with the cargo. Stay close while I get them off my ship.']},
    fight('Clear the escort lane','ambush',['Vale','break','One more flight has our bearing. Keep that line clear.']),
    scan('approach','Scan the stolen freight tag',['Finch','clear','Transmitting the duplicate now. Dive to the tag below the cloud deck.'],224),
    {...enter,line:['Vale','signal','That signature came from the freight line. Follow it inside.']},
    fight('Disable the freight scanner','scanner',['Mara','contact','The station is erasing its log. Knock out the scanner.']),
    scan('hub','Recover the manifest',['Vale','signal','Sweep the hub. We need the original routing stamp.']),
    {kind:'witness',key:'depot',name:'West · mask names / North · name witnesses',
      line:['Finch','signal','West to the depot to mask our names, or north to the vault to publish them. You choose.']},
    fight('Keep the evidence online','witness'),
    scan('depot','Copy the surviving record',['Mara','clear','Finch has the ledger. Pick up the signature file in the west siding.']),
    {kind:'exit',key:'relief',name:'Leave through the relief portal',
      line:['Finch','thanks','The duplicate bills point to Helix. Cut west through the relief tunnel.']}
  ],'Finch’s missing manifest lists a crew as leased equipment. The same transponder signed the raid orders and the repossession. The two records disagree on one point. One says Finch was already free. A Helix Deepworks reader countersigned both.'),
  beneath:mission('beneath',['Vale','hunt','They bought a private watch for a public freight line. Clear the approach.'],[
    fight('Clear the outer watch','perimeter'),
    {...enter,line:['Mara','clear','South gate is open to you. Find the clerk who signed both orders.']},
    {...shutter,line:['Helix','lockdown','Restricted cargo. Present title or submit to recovery.']},
    // Even at first contact with the scan sphere, the hull is 66 m north of
    // the piston centre. Turning early here can strike a closing leaf.
    {...scan('gate','Clear the lock before turning',['Vale','signal','Hold centre past the piston, then turn right for the prototype bays.'],90),
      offset:[0,0,-156]},
    scan('lab','Enter the prototype bays',['Mara','hunt','I see a launch signature ahead of you.']),
    fight('Stop the prototype patrol','prototypes',['Kite','warning','Two signatures. They’re trying to get between you and the lift.']),
    scan('archive','Read the registry stack',['Finch','signal','The stack records every sale but nobody ever signs one in person.']),
    scan('arena','Follow the test circuit',['Vale','hunt','Follow the test lane west. Turn south at the Sentinel hall.']),
    scan('hub','Locate the service junction',['Vale','signal','There’s an old service lift off the main hall. Reduce speed.']),
    fight('Clear the archive watch','archive',['Finch','warning','The clerk is a machine. It sent a security detail.']),
    scan('spur','Scan the service lift',['Mara','hunt','Take the side passage. Look up when the rails end.']),
    scan('shaft','Ascend the archive shaft',['Vale','signal','One order releases a worker. The second order sells the release.']),
    scan('secret','Copy the classified archive',['Finch','clear','Look for Blackglass Foundry in the release index. That’s the pattern.'])
  ],'The archive cites the Blackglass Foundry release codes. Helix copied the format but stripped the cancellation field. Every debt the clerk closes creates a second claim, signed in transit by a passing pilot. Your flight is one of thousands.'),
  equity:mission('equity',['Finch','signal','I found the cancellation field. Someone routed it to a different book.'],[
    scan('bypass','Trace the second book'),
    fight('Disable the enforcement circuit','enforcement',['Helix','lockdown','Disputed title. Enforce the second claim.']),
    scan('arena','Read the registry terminal',['Mara','signal','The test hall has a registry mirror. Sweep its centre.']),
    scan('archive','Trace the forged signatures',['Finch','hunt','East to the stack. I can prove I was in two places at once.']),
    fight('Disable the attestation machines','counterfeit',['Helix','lockdown','Audit in progress. Suspend all release orders.']),
    scan('lab','Seal the prototype launch codes',['Vale','signal','The prototypes sign for pilots. Lock their launch queue before you leave.']),
    fight('Intercept the fallback patrol','fallback',['Kite','warning','One got away before the lock. Keep it off the stack.']),
    scan('archive','Verify the cancellation field',['Finch','thanks','There. That’s my signature in the stack, right beside yours.']),
    scan('arena','Challenge the second claim',['Helix','lockdown','Appeal submitted. Please attend adjudication in person.']),
    siege('helix',['Kite','contact','The Sentinel still has power. Shoot both external nodes, then hit the platform.']),
    scan('arena','Recover the signed key',['Vale','clear','Go back to the terminal. The Sentinel was holding the signing key.'])
  ],'The second book carries a Meridian Spire registry reference and a list of pilots who never agreed to sign. Finch has a cancellation key. Petrel is waiting above the north spillway to relay the evidence. Helix has started a purge.'),
  freedom:mission('freedom',['Mara','evacuate','I have an open frequency. Bring me the key before the purge reaches your recorder!'],[
    {...evacuate,seconds:55},
    fight('Protect Petrel · clear the response wing','response',['Mara','mayday','Petrel on your scope. They tracked the signing key!']),
    {...escort,line:['Mara','thanks','Stay with me to Meridian. Every open cockpit on the plateau is listening.']},
    fight('Clear the Meridian approach','ambush',['Kite','contact','Keep them off the transfer channel.']),
    fight('Protect the relay from the final wing','blockade',['Mara','warning','I can hear Finch. One last flight between us and the open channel.']),
    {kind:'handoff',name:'Meet Petrel at Meridian',line:['Vale','signal','Bring the key alongside Petrel. The crews will read their own names.']}
  ],'Petrel broadcasts the ledger from Meridian. Finch reads the first cancellation aloud, then a second voice joins in. Across Cinder Reach, grounded crews begin transmitting their own release orders. Mara hears one last reply on a private channel. Someone has offered to buy the disputed claims in bulk. Vale saves the offer, unsigned.'),
  run:mission('run',intro,northRun,'The flood-control line is clear. Next stop, Helix Deepworks.'),
  industry:mission('industry',intro,[enter,shutter,fight('Clear turret and generator','industry'),exit],
    'The production line is quiet. A distress signal is coming from Blackglass.'),
  cavern:mission('cavern',vault,[fight('Protect the salvage crew','salvage'),fight('Repel the second flight','second')],
    'Salvage crew clear. Helix has sent its prototype.'),
  sentinel:mission('sentinel',exposure,[siege('helix')],'The test chamber has gone dark. The Inferno Core is still drawing power.'),
  escape:mission('escape',exposure,[siege('inferno'),evacuate],'All five sectors cleared. The geothermal complex is venting into open sky.'),
  dogfight:mission('dogfight',vault,[fight('Clear the reservoir','dogfight')],'The reservoir is clear.'),
  pursuit:mission('pursuit',['Kite','hunt','Courier on the line! Catch it before the north buoy.'],
    [fight('Stop the courier','pursuit')],'The courier lost its signal.'),
  reactor:mission('reactor',intro,[enter,fight('Destroy sentry and reactor','reactor'),evacuate],'Reactor offline. Extraction confirmed.'),
  survival:mission('survival',vault,['first','second','last'].map((team,i)=>fight('Clear wave '+(i+1)+' / 3',team)),
    'The salvage corridor is clear.'),
  guardian:mission('guardian',exposure,[siege('helix')],'Helix Sentinel offline.'),
  emergency:mission('emergency',null,[{...evacuate,seconds:40}],'You made it into open sky.'),
  survey:mission('survey',intro,survey,'The river passes beneath the laboratory. The spillway gates are still in service.'),
  glasswing:mission('glasswing',intro,northRun,'Both freight portals are clear for traffic.'),
  secret:mission('secret',intro,hidden,'Recovered a discarded survey log. The last entry refers to a second buyer.'),
  navigation:mission('navigation',intro,[enter,shutter,scan('hub','Transfer hub'),scan('arena','Assembly hall'),
    scan('escape','Emergency sluice'),exit],'Transfer and emergency routes verified.')
};

const defenders={
  industry:[['turret','hub'],['generator','arena',[0,0,-400]]],
  reactor:[['turret','hub'],['reactor','arena',[0,0,-400]]],
  pursuit:[['drone','gate',[0,0,-190],{flee:true,speed:160,
    route:['bend','hub','arena','escape','exit','outside'],name:'Courier drone'}]],
  scanner:[['security','bend'],['drone','hub',[0,60,50],{route:['hub','depot']}]],
  private:[['drone','depot',[-235,140,-110],{route:['depot','hub']}],
    ['scout','depot',[250,-120,175],{route:['depot','relief']}]],
  public:[['interceptor','arena',[255,50,160]],['heavy','arena',[-220,-110,-260]],
    ['drone','arena',[-350,120,160],{route:['arena','depot']}]],
  prototypes:[['prototype','lab',[-280,85,-240],{route:['lab','archive']}],
    ['interceptor','lab',[260,-140,220],{route:['lab','gate']}]],
  counterfeit:[['security','archive',[280,-80,-125],{name:'Pilot attestor'}],
    ['turret','archive',[-255,-140,180]],['generator','archive',[105,180,220],{name:'Signature press'}]],
  fallback:[['prototype','lab',[360,175,-210],{route:['lab','archive']}]],
  perimeter:[['turret','entry',[158,40,355]],['platform','entry',[-148,20,640]]],
  archive:[['drone','spur',[0,0,90],{route:['spur','hub']}],['security','spur',[65,-70,-90]]],
  enforcement:[['machine','arena',[-620,60,48]],['prototype','arena',[280,0,0]],
    ['platform','arena',[155,-130,-360]]],
  salvage:[['scout','arena',[-340,100,80]],['drone','arena',[255,-115,-250]]],
  dogfight:[['interceptor','arena',[-245,50,-100]],['scout','arena',[230,25,260]]],
  first:[['scout','arena',[-155,50,-135]],['scout','arena',[250,110,100]]],
  second:[['heavy','arena',[-310,-140,150]],['interceptor','arena',[240,105,-360]]],
  last:[['prototype','arena',[-370,100,130]],['heavy','arena',[320,-100,-360]],['turret','arena',[0,210,-210]]]
};

const prefix=g=>'depth:v1/'+g.seed+'/'+g.under.scenario+'/';
const ship=g=>g.combat.allies.find(t=>t.id===g.living.cargo);
const lookup=(g,id)=>g.combat.objects.find(t=>t.id===id);
const legToken=(s,i)=>'leg/'+i+'/'+(s.key??s.team??s.kind);
const leg=g=>scripts[g.under.scenario].legs[g.under.leg];
const keyOf=(g,token)=>prefix(g)+token;
const recorded=(g,token)=>g.under.log.includes(keyOf(g,token));

function credit(g,token){
  if(recorded(g,token))return false;
  g.under.log.push(keyOf(g,token));
  return true;
}

function register(g){
  const ids=g.under.assigned;
  for(const t of g.combat.objects)if(t.required&&!ids.includes(t.id))ids.push(t.id);
}
function eliminated(g,id){
  const t=lookup(g,id);
  return t?.hp===0&&t.deadTick!=null&&recorded(g,'down/'+id);
}

// Arrival and destruction must match a live identity in this sortie, and
// the same entity cannot supply two receipts, even on a repeated frame.
function observe(g){
  const l=g.living;
  register(g);
  for(const e of g.events){
    if(['hit','incoming','impact','fire'].includes(e.type))l.lastAction=g.tick;
    if(e.type==='fire'&&e.weapon===7)l.usedRare=true;
    if(e.type==='destroy'&&!e.victim){
      const t=lookup(g,e.id);
      if(t?.hp||t?.deadTick!==g.tick||!credit(g,'down/'+e.id))continue;
      if(!e.ally){
        l.destroyed++;
        if(t.design==='reactor')raiseAlarm(g,evacuate.seconds);
        if(l.stage)l.score+=t.kind==='guardian'?1500:t.air?350:200;
      }
    }
    if(e.type==='arrival'&&l.cargo===e.id){
      const cargo=ship(g);
      if(cargo?.hp&&cargo.arrived&&e.destinationId===cargo.destinationId&&
         credit(g,'delivery/'+e.id+'/'+e.destinationId))l.arrivals++;
    }
  }
}

// The two escort routes use the original squadron arrival rule and allow a
// missed rendezvous to be recovered. Only covered, moving ticks count.
function dispatchCargo(g){
  const l=g.living,u=g.under;
  const first=u.scenario==='manifest';
  const name=first?'Finch':'Petrel';
  const pos=first?at(g,'approach',130,1790,3110):at(g,'exit',145,560,-1080);
  const meridian=g.sites.find(s=>s.id==='outpost');
  const route=first?[at(g,'approach',0,1790,460),at(g,'approach',0,690,0)]:
    [at(g,'exit',120,1640,-1680),[meridian.x,2200,meridian.z],[meridian.x,1330,meridian.z]];
  const vessel=spawn(g,{id:prefix(g)+'ship/'+name,kind:'cargo',name,pos,hp:68,order:'hold',
    route,originId:first?'route:v1:union/rift':'mouth:v1/iron/exit',
    destinationId:first?'mouth:v1/rift/entry':'site:v1:outpost',cargoId:prefix(g)+'cargo/claims'});
  if(!vessel)return false;
  l.cargo=vessel.id;
  l.cover=0;
  return true;
}

// Retry only an unfilled slot. A failed arrival never shortens the roster.
function dispatch(g,team){
  const u=g.under,l=g.living;
  const member=(slot,place)=>{
    const id=prefix(g)+team+'/'+slot;
    return lookup(g,id)??place(id);
  };
  const design=team==='witness'?u.disclosure:team;
  const group=defenders[design]??[];
  for(const [slot,[design,node,shift,options]] of group.entries()){
    const t=member(slot,id=>defence(g,id,design,node,shift,{slot,...options}));
    if(!t)return false;
    t.station=node;
  }
  if(['distress','response','ambush','perimeter','blockade'].includes(team)){
    if(team!=='perimeter'&&!l.cargo&&!dispatchCargo(g))return false;
    const p=team==='perimeter'?at(g,'entry',0,470,1170):ship(g).pos;
    const wing=team==='distress'?['scout','interceptor']:team==='perimeter'?['scout']:
      team==='blockade'?['interceptor','heavy','interceptor']:team==='response'?['interceptor','heavy','scout']:['interceptor','scout'];
    for(const [slot,kind] of wing.entries()){
      const pos=offset(p,slot%2?-570:495,145+slot*85,team==='distress'?240+slot*170:-535-slot*230);
      const t=member('air/'+slot,id=>spawn(g,{id,kind,pos,required:true,slot,
        order:team==='perimeter'?'intercept':'raid',squad:prefix(g)+team}));
      if(!t)return false;
    }
  }
  return true;
}

function escortTick(g){
  const l=g.living,u=g.under,t=ship(g);
  const close=distance(g.pos,t.pos)<2000&&obstacle(g,g.pos,t.pos)===null;
  l.mark=t;
  if(!t.arrived){
    if(close&&t.order==='transit')l.cover++;
    t.order=close?'transit':'hold';
    l.objective=close?'Fly cover · stay within 2 km':t.name+' holding · return within 2 km';
  }
  if(l.cover>=8*HZ&&!u.ambushed){
    if(!dispatch(g,'ambush'))return false;
    u.ambushed=true;
    call(g,'Kite','warning','New contacts! Raiders coming in across the freight lane.');
  }
  return u.ambushed&&t.arrived&&recorded(g,'delivery/'+t.id+'/'+t.destinationId);
}

function focus(g,targets){
  let best=null,d=Infinity;
  for(const t of targets){
    if(!t.hp||t.shielded)continue;
    const r=distance(g.pos,t.pos);
    if(r<d){best=t;d=r;}
  }
  g.living.mark=best;
  g.under.goal=best?.station??null;
  return best;
}

function raiseAlarm(g,seconds){
  if(g.under.alarm)return;
  g.under.alarm=true;
  g.living.deadline=g.tick+seconds*HZ;
  g.remaining=seconds;
  g.events.push({type:'blast',id:prefix(g)+'evacuation',pos:at(g,'arena',0,-260,-220),
    weapon:3,kind:'power',radius:88,ground:false});
  call(g,'Helix','evacuate','Containment lost. North shutter opening. Clear the mountain!');
}

function announce(g,s){
  const l=g.living,u=g.under;
  l.phase=s.kind;
  l.objective=s.name;
  l.mark=null;
  u.goal=s.key??null;
  u.ready=false;
  if(s.seconds)raiseAlarm(g,s.seconds);
  if(s.kind==='escort')ship(g).order='transit';
  if(s.line)call(g,...s.line,6);
  if(l.scenario==='survival')l.wave=u.leg+1;
}

function prepareLeg(g,s){
  const u=g.under;
  if(u.ready)return true;
  if(s.team&&!dispatch(g,s.team))return false;
  if(s.variant&&!u.boss&&!guardian(g,s.variant))return false;
  u.ready=true;
  register(g);
  return true;
}

function target(g,s){
  const u=g.under,l=g.living,c=g.combat;
  if(s.key){
    l.mark={id:prefix(g)+'scan/'+s.key,pos:marker(g,s),name:s.name,radius:s.radius??170};
    if(s.kind==='shutter')l.mark=lookup(g,'shutter:'+u.region)??l.mark;
  }else if(s.kind==='guardian'){
    const b=u.boss;
    if(!b)return;
    const t=lookup(g,b.id);
    if(!t)return;
    focus(g,c.objects.filter(o=>o.required));
    l.objective=b.phase==='shielded'?s.name:t.shielded?'Destroy the reserve guard':'Strike the '+t.name;
    if(!u.inside||distance(g.pos,facility(g).nodes.arena)>1150)u.goal='arena';
  }else if(s.kind==='clear'){
    const force=c.objects.filter(t=>t.required&&!t.id.startsWith('shutter:')&&t.hp);
    const best=focus(g,force);
    if(best?.air&&best.depth)u.goal=null;
    l.objective=s.name+(force.length?' · '+force.length:'');
  }else if(s.kind==='handoff'){
    const t=ship(g);
    l.mark={id:t.id,pos:t.pos,name:t.name,radius:620};
  }else if(s.kind==='escort')l.mark=ship(g);
}

// A trigger cannot be satisfied by an equivalent gate in another facility,
// nor by a scanner on the other side of a partition.
function reached(g,previous,s){
  const u=g.under;
  switch(s.kind){
    case 'enter':case 'exit':case 'escape':
      return u.near===u.region&&u.cross?.key===s.key&&u.cross.entering===(s.kind==='enter');
    case 'witness':{
      const site=['depot','arena'].find(key=>reached(g,previous,scan(key)));
      if(!site)return false;
      u.disclosure=site==='depot'?'private':'public';
      credit(g,'record/'+u.disclosure);
      call(g,'Finch','warning',site==='depot'?'Names masked. Security tracked the relay to the siding.':
        'We’re on air. They’ve sent a whole flight to silence us.');
      return true;
    }
    case 'scan':{
      const p=marker(g,s);
      return u.near===u.region&&sphereEntry(previous,g.pos,p,s.radius)!==null&&obstacle(g,g.pos,p)===null;
    }
    case 'escort':return escortTick(g);
    case 'handoff':{
      const t=ship(g);
      return t.arrived&&distance(g.pos,t.pos)<620&&obstacle(g,g.pos,t.pos)===null;
    }
    case 'shutter':return eliminated(g,'shutter:'+u.region);
    case 'guardian':
      return u.boss?.phase==='dead'&&u.boss.guards.length===2&&
        [u.boss.id,...u.boss.nodes,...u.boss.guards].every(id=>eliminated(g,id));
    case 'clear':{
      const wave=prefix(g)+s.team+'/';
      const roster=u.assigned.filter(id=>id.startsWith(wave));
      return roster.length>0&&roster.every(id=>eliminated(g,id));
    }
  }
  return false;
}

function supplies(g){
  const id=prefix(g);
  const drop=(key,kind,delta=[0,0,0])=>cache(g.combat,id+key+'/'+kind,kind,at(g,key,...delta));
  cache(g.combat,id+'entry/hunter','weapon',at(g,'entry',0,0,-330),5);
  drop('hub','shield',[0,0,280]);
  drop('arena','ammo',[0,0,455]);
  drop('bypass','power');
  drop('secret','guard');
  drop('escape','fuel',[0,0,380]);
  if(['equity','escape','guardian','sentinel','survival','cavern'].includes(g.under.scenario)){
    drop('arena','shield',[-570,0,-270]);
    drop('arena','guard',[0,0,580]);
    drop('arena','power',[560,0,40]);
  }
}

const episode=['run','industry','cavern','sentinel','escape'];
export function beginMission(g){
  const u=g.under,l=g.living,key=u.scenario;
  Object.assign(u,{log:[],leg:0,assigned:[],goal:null,alarm:false,ready:false});
  l.scenario=key;
  l.mark=l.radio=null;
  l.stage=episode.indexOf(key)+1;
  if(key==='free'){
    l.phase='explore';
    l.objective='';
    return;
  }
  const s=scripts[key];
  l.title=MISSIONS[key].name;
  g.combat.mission=prefix(g)+key;
  if(l.stage)l.bonus='Keep hull intact';
  if(key==='run')l.deadline=90*HZ;
  if(key==='manifest')g.pos=at(g,'approach',0,1790,4300);
  if(key==='equity'){
    g.pos=facility(g).nodes.secret.slice();
    const direction=new Vector3(...facility(g).nodes.bypass).sub(new Vector3(...g.pos)).normalize();
    g.q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),direction).toArray();
  }
  if(key==='freedom')g.pos=facility(g).nodes.arena.slice();
  if(['cavern','sentinel','escape','dogfight','survival','guardian','emergency'].includes(key))
    g.pos=at(g,'hub',0,0,235);
  supplies(g);
  if(s.line)call(g,...s.line,6);
  announce(g,leg(g));
  if(prepareLeg(g,leg(g)))target(g,leg(g));
}

function conclude(g,finish){
  const l=g.living,u=g.under;
  if(!scripts[u.scenario].legs.every((s,i)=>recorded(g,legToken(s,i)))||!credit(g,'complete'))return;
  if(l.stage){
    l.bonusWon=g.combat.hull===100;
    l.score+=l.stage*500+(l.bonusWon?750:0);
  }
  l.phase='complete';
  l.debrief=scripts[u.scenario].debrief;
  if(u.disclosure)l.debrief+=(u.disclosure==='private'?' The crew can testify under seal.':
    ' Their names are public. Other crews have begun to come forward.');
  l.mark=u.goal=null;
  l.music='recovery';
  finish(g,'won',l.stage?'Sector secured':'Flight complete');
}

export function missionTick(g,previous,finish){
  if(g.status!=='flying')return;
  const u=g.under,l=g.living,c=g.combat;
  const key=u.scenario;
  if(g.tick===1&&l.radio)g.events.push({...l.radio,type:'radio',pos:g.pos.slice()});
  if(l.radio?.until<=g.tick)l.radio=null;
  const action=g.events.some(e=>['hit','fire','incoming','impact'].includes(e.type));
  if(action)l.lastAction=g.tick;
  l.music=u.alarm||g.tick-l.lastAction<360?'combat':g.tick-l.lastAction<780?'recovery':
    l.mark?.hp?'tension':'exploration';
  if(key==='free'){
    l.mark=null;
    l.destroyed=c.kills;
    return;
  }
  observe(g);
  const cargo=ship(g);
  if(l.cargo&&!cargo?.hp)return finish(g,'lost','Lost '+(cargo?.name??'the courier')+' with the evidence');
  if(key==='pursuit'&&c.objects.some(t=>t.arrived&&t.hp))return finish(g,'lost','Courier escaped');
  if(l.deadline){
    g.remaining=Math.max(0,(l.deadline-g.tick)/HZ);
    if(g.tick>l.deadline)return finish(g,'lost',u.alarm?'Containment failed':'Time expired');
  }
  const s=leg(g);
  if(s){
    if(!prepareLeg(g,s))return;
    target(g,s);
    if(!reached(g,previous,s))return;
    if(!credit(g,legToken(s,u.leg)))return;
    if(s.kind==='escape'){
      u.alarm=false;l.deadline=null;g.remaining=0;
    }
    if(l.stage)l.score+=100;
    g.events.push({type:'checkpoint',name:s.name,pos:g.pos.slice()});
    u.leg++;
    if(leg(g)){
      if(MISSIONS[key].group==='story')u.checkpoint=g.tick;
      const next=leg(g);
      announce(g,next);
      if(prepareLeg(g,next))target(g,next);
      return;
    }
    l.deadline=null;
    g.remaining=0;
  }
  // Confirm every registered objective individually, including support
  // deployed after the original briefing. Counters alone cannot settle.
  if(!u.assigned.every(id=>eliminated(g,id))||c.objects.some(t=>t.hp&&(t.air||t.role))){
    l.objective='Clear all remaining defenders';
    focus(g,c.objects);
    return;
  }
  if(!c.queue.length)conclude(g,finish);
}
