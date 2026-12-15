// SPDX-License-Identifier: Apache-2.0
// FV-005D. Immutable v2 definitions. IDs are local to Free-Vector.
// Keep the original catalogues and their property order intact for v1.
import { HULLS, GEAR } from './career-data.js';
import { ALL_PORTS, NETWORK_PORTS } from './orbital-economy.js';

const reach='Reach Aeroworks', tern='Tern Industrial', forge='Vector Forge';
const lantern='Far Lantern', bastion='Bastion Works';
export const MAKERS=Object.freeze({reach,tern,forge,lantern,bastion});
const table=rows=>Object.freeze(Object.fromEntries(rows.map(row=>[
  row.id,Object.freeze({...row,ports:Object.freeze([...row.ports])})
])));
function frame(id,maker,role,about,capacity,mounts,shieldTier,energy,flight=[],hull=HULLS[id]){
  const [agility=1,accel=1,brake=1,cruise=1,boost=1]=flight;
  return {...hull,id,maker,role,about,capacity,mounts,shieldTier,energy,agility,accel,brake,cruise,boost};
}
export const FLEET=table([
  frame('kestrel',reach,'Light fighter','Familiar controls and light fittings. Easy to keep in service.',10,3,1,80),
  frame('swift',reach,'Multirole fighter','Six mounts on a compact frame. Budget power carefully.',15,6,2,100),
  frame('atlas',tern,'Freighter','A generous hold with the familiar flight response. Medium fittings.',16,5,2,115),
  frame('peregrine',forge,'Interceptor','Quickest turn and launch. Three mounts and a small hold.',12,3,2,110,
    [1.24,1.32,1.24,1.15,1.17],{name:'Peregrine',hp:112,cargo:10,tier:2,price:23000,level:3,ports:['ruin','outpost']}),
  frame('nomad',lantern,'Explorer','Long crossings on a fast cruising drive. Room for survey cargo.',18,4,2,130,
    [1.04,1.09,1.11,1.22,1.04],{name:'Nomad',hp:142,cargo:32,tier:2,price:34000,level:4,ports:['reach','pool']}),
  frame('vindicator',bastion,'Heavy fighter','Armoured centre section and heavy mounts. Slower in a turn.',22,5,3,145,
    [.92,.96,1.05,.97,1.05],{name:'Vindicator',hp:225,cargo:16,tier:3,price:52000,level:5,ports:['magma','yard']}),
  frame('spectre',lantern,'Advanced scout','Survey sprinter with a quick brake. Only three specialist mounts.',19,3,2,155,
    [1.16,1.18,1.29,1.26,1.14],{name:'Spectre',hp:122,cargo:20,tier:3,price:74000,level:6,ports:['reach','ruin']}),
  frame('leviathan',tern,'Heavy freighter','Largest freight deck. Start turns and braking early.',24,4,3,125,
    [.78,.72,.82,.86,.89],{name:'Leviathan',hp:260,cargo:76,tier:2,price:105000,level:6,ports:['yard','pool']}),
  frame('wraith',forge,'Experimental fighter','Fastest boost and high power in a lightly armoured frame.',24,4,3,180,
    [1.18,1.25,1.15,1.13,1.24],{name:'Wraith',hp:154,cargo:12,tier:3,price:158000,level:7,ports:['ruin','magma']}),
  frame('sovereign',bastion,'Elite assault craft','Heavy protection and six powered mounts. Wide turns and modest cruising speed.',30,6,3,175,
    [.84,.88,.94,.93,.98],{name:'Sovereign',hp:315,cargo:26,tier:3,price:250000,level:9,ports:['magma']}),
]);

function kit(id,name,maker,slot,tier,cost,price,ports,effect,weapon=0,capacity=0,unit=0){
  return {id,name,maker,slot,tier,cost,price,ports,effect,weapon,capacity,unit};
}
const effects=['Three-round burst','Heavy plasma bolt','Explosive impact','Tracks a locked target','Wide shockwave','High burst damage'];
export const KITS=table([
  ...Object.entries(GEAR).map(([id,w],i)=>kit(id,w.name,reach,'weapon',w.tier,w.tier,w.price,w.ports,effects[i],w.weapon,w.capacity,w.unit)),
  kit('prism','Prism Fan',forge,'weapon',1,2,1850,['outpost','reach'],'Shard spread · 12 energy',8,64,3),
  kit('flare','Lumen Thread',lantern,'weapon',2,3,3600,['ruin','pool'],'Fast beam · 18 energy',9,48,5),
  kit('arc','Flux Breaker',tern,'weapon',2,3,4900,['yard'],'Shield disruption · 22 energy',10,44,6),
  kit('vortex','Chorus Swarm',forge,'weapon',2,4,7300,['magma','outpost'],'Seeker trio · 38 energy',11,18,14),
  kit('ripple','Nova Bloom',bastion,'weapon',3,5,10900,['magma'],'Slow area blast · 54 energy',12,12,22),
  kit('nova','Echo Prism',lantern,'weapon',3,4,13800,['ruin'],'Chains once · 40 energy',13,26,18),
  kit('screen','Veil I',reach,'shield',1,2,850,['pad','outpost','yard'],'+25 shield'),
  kit('bulwark','Veil II',bastion,'shield',2,4,3500,['yard','magma'],'+60 shield'),
  kit('plate','Keel weave',tern,'armour',1,2,1250,['yard','pad'],'−30% hostile hull damage · −6% agility'),
  kit('vector','Sprint drive',forge,'engine',1,3,2800,['outpost','magma'],'+18% acceleration · +8% cruise'),
  kit('burner','Slipstream',forge,'burner',1,2,1600,['pad','ruin'],'+35% boost duration'),
  kit('dynamo','Cell bank',tern,'plant',1,2,1850,['yard','magma'],'+50 energy'),
  kit('scanner','Signal comb',lantern,'sensor',1,1,950,['reach','pad','pool'],'1.6× sensor range'),
  kit('rack','Freight saddle',tern,'cargo',1,3,1900,['yard','pool','pad'],'+10 cargo · −10% acceleration'),
  kit('radiator','Cold sink',tern,'cooling',1,2,2200,['pool','ruin'],'+50% energy recovery'),
  kit('chaff','Mirage loop',bastion,'defence',2,3,4600,['magma','outpost'],'Deflect one incoming seeker every 3 s'),
  kit('echo','Horizon array',lantern,'sensor',1,1,6600,[],'2.4× sensor range'),
  kit('ember','Phase sink',tern,'cooling',2,2,8100,[],'Double energy recovery'),
  kit('aegis','Citadel shell',bastion,'shield',3,5,11500,[],'+100 shield'),
  kit('surge','Aphelion drive',forge,'engine',2,3,9300,[],'+28% acceleration · +12% cruise'),
]);

// Charter-only stock. Historical missions and catalogues enumerate just the
// v2 tables. A parked ship has no journal version, so inspection and flight
// look up a definition by stable ID after the ledger has admitted that ID.
export const NETWORK_HULLS=table([
  frame('starhawk',bastion,'Orbital fighter','Broad stabilisers and four drives. Strong shields for close escort, small hold.',20,5,3,164,
    [1.12,1.13,1.19,1.03,1.08],{name:'Starhawk',hp:166,cargo:13,tier:3,price:31500,level:4,
      ports:['cinderEast','vesperEast','brimstoneEast','noctisEast']}),
  frame('pathfinder',lantern,'Deep survey','Long cruising legs and twice the stock sensor range. Two powered mounts.',16,2,2,136,
    [1.02,1.03,1.14,1.18,1.02],{name:'Pathfinder',hp:119,cargo:25,tier:2,price:19500,level:3,
      ports:['cinderEast','iskraEast','pelagosEast','noctisWest']}),
  frame('corsair',forge,'Pursuit skiff','Sharp braking and fast roll response in a narrow hull. Light shield support.',12,3,1,96,
    [1.21,1.23,1.34,1.1,1.12],{name:'Corsair',hp:93,cargo:8,tier:2,price:11600,level:2,
      ports:['cinderEast','vesperWest','aureliaEast','noctisEast']}),
  frame('titan',tern,'Orbital freighter','Twin container trains and a large shield socket. Allow extra room to stop.',22,2,3,114,
    [.74,.69,.75,.88,.85],{name:'Titan Hauler',hp:218,cargo:92,tier:2,price:126000,level:7,
      ports:['cinderEast','aureliaEast','brimstoneEast','pelagosEast']}),
]);

export const NETWORK_KITS=table([
  kit('pulsar','Pulsar',forge,'emitter',1,2,850,['cinderWest','vesperEast','pelagosWest','iskraEast'],
    'Pulse upgrade · two violet bolts · 4 energy · standard Pulse on low charge'),
  kit('daystar','Daystar',lantern,'emitter',2,3,3200,['aureliaEast','brimstoneWest','noctisEast'],
    'Pulse upgrade · long golden bolt · 8 energy · standard Pulse on low charge'),
  kit('gyre','Gyre vanes',forge,'engine',1,3,2150,['cinderEast','vesperWest','brimstoneEast'],
    '+8% turn rates · +12% braking'),
  kit('relay','Beacon lens',lantern,'sensor',1,2,1350,['iskraWest','pelagosWest','noctisWest'],
    '2.1× sensor range · multiplies native range'),
  kit('cradle','Deep cradle',tern,'cargo',2,5,5100,['cinderWest','aureliaWest','brimstoneWest'],
    '+22 cargo · −15% acceleration · −10% braking'),
  kit('iris','Iris field',bastion,'shield',2,5,7300,['vesperWest','iskraEast','noctisEast'],
    '+80 shield · −10% agility'),
  kit('capacitor','Sunwell',reach,'plant',2,4,3900,['aureliaWest','pelagosEast','noctisWest'],
    '+75 energy · +25% energy recovery'),
]);
export const ALL_HULLS=Object.freeze({...FLEET,...NETWORK_HULLS});
export const ALL_KITS=Object.freeze({...KITS,...NETWORK_KITS});

// Industry charter v1. Preserve the two preceding epochs including their
// enumeration order. Only the serialised charter enables these orders.
const outfitters=Object.keys(ALL_PORTS),orbit=Object.keys(NETWORK_PORTS);
const brokers=['pad','yard',...orbit],yards=orbit.filter(id=>NETWORK_PORTS[id].family==='yard');
export const INDUSTRIAL_HULLS=table([
  frame('seeker',lantern,'Assay scout','Integrated cutter · 2× scan. Fast brakes for close surveys, light plating.',14,2,2,120,
    [1.12,1.16,1.31,1.14,1.02],{name:'Seeker',hp:108,cargo:22,tier:2,price:9400,level:2,ports:brokers}),
  frame('excavator',tern,'Belt miner','Integrated cutter · 1.5× extraction rate. A deep cell for long cuts.',19,2,2,180,
    [.94,.89,1.16,.95,.96],{name:'Excavator',hp:166,cargo:42,tier:2,price:37000,level:4,ports:brokers}),
  frame('mule',bastion,'Armoured transport','Integrated cutter · reinforced hold. A short boost and heavy steering.',21,4,3,130,
    [.81,.84,.99,.93,.87],{name:'Mule',hp:284,cargo:66,tier:2,price:64000,level:5,ports:yards}),
  frame('harvester',tern,'Heavy extractor','Integrated cutter · 1.5× extraction and cooling. Large bins, long stopping distance.',25,2,3,200,
    [.73,.68,.79,.85,.86],{name:'Harvester',hp:235,cargo:84,tier:3,price:147000,level:7,ports:yards}),
]);
export const INDUSTRIAL_KITS=table([
  kit('cutter','Field cutter',tern,'mining',1,2,400,outfitters,
    'Scan, cut and collect by hand on any ship · industrial ships already include a cutter'),
  kit('analyser','Assay lens',lantern,'assay',1,1,950,outfitters,
    '1.6× scan with a cutter · combines with sensors up to 2×'),
  kit('collector','Collector drone',tern,'drone',1,2,2300,outfitters,
    'Remote fragment collection with a cutter · shares the cargo hold'),
  kit('extractor','Split-beam laser',forge,'mining',2,4,5600,outfitters,
    'Replaces the field cutter · 2× extraction rate including hull bonuses'),
]);
export const CAPTAIN_HULLS=Object.freeze({...ALL_HULLS,...INDUSTRIAL_HULLS});
export const CAPTAIN_KITS=Object.freeze({...ALL_KITS,...INDUSTRIAL_KITS});
export const industrialPilot=p=>p.version===3&&p.network?.version===1&&p.industry?.version===1;
export const hullsFor=p=>industrialPilot(p)?CAPTAIN_HULLS:p.version===3&&p.network?ALL_HULLS:FLEET;
export const kitsFor=p=>industrialPilot(p)?CAPTAIN_KITS:p.version===3&&p.network?ALL_KITS:KITS;

// Derive capabilities from this vessel, never the captain's storage or
// inactive ships. No tool can alter the amount remaining in a deposit.
export function miningRig(p){
  if(!industrialPilot(p))return null;
  const has=id=>p.equipment.includes(id);
  if(!Object.hasOwn(INDUSTRIAL_HULLS,p.hull)&&!has('cutter')&&!has('extractor'))return null;
  const {sensor,cooling}=fitStats(p);
  return {
    scan:p.hull==='seeker'?2:Math.min(2,sensor*(has('analyser')?1.6:1)),
    rate:has('extractor')?2:['excavator','harvester'].includes(p.hull)?1.5:1,
    cooling:Math.min(2,cooling*(p.hull==='harvester'?1.5:1)),
    drone:has('collector')
  };
}

export function fitStats(p){
  const spec=CAPTAIN_HULLS[p.hull],has=id=>p.equipment.includes(id);
  let used=0,armed=0;
  for(const id of p.equipment){
    used+=CAPTAIN_KITS[id].cost;
    if(CAPTAIN_KITS[id].weapon)armed++;
  }
  const emitter=has('pulsar')?'pulsar':has('daystar')?'daystar':null;
  return {...spec,used,armed,...(emitter?{emitter}:{}),
    cargo:spec.cargo+(has('rack')?10:has('cradle')?22:0),
    shield:has('aegis')?200:has('iris')?180:has('bulwark')?160:has('screen')?125:100,
    armor:has('plate')?.7:1,
    energy:spec.energy+(has('dynamo')?50:has('capacitor')?75:0),
    cooling:(has('ember')?2:has('radiator')?1.5:1)*(has('capacitor')?1.25:1),
    sensor:(has('echo')?2.4:has('scanner')?1.6:has('relay')?2.1:1)*(p.hull==='pathfinder'?2:1),
    counter:has('chaff'),
    agility:spec.agility*(has('plate')?.94:1)*(has('iris')?.9:1)*(has('gyre')?1.08:1),
    brake:spec.brake*(has('gyre')?1.12:1)*(has('cradle')?.9:1),
    accel:spec.accel*(has('rack')?.9:has('cradle')?.85:1)*(has('surge')?1.28:has('vector')?1.18:1),
    cruise:spec.cruise*(has('surge')?1.12:has('vector')?1.08:1),
    endurance:has('burner')?1.35:1};
}
