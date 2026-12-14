// SPDX-License-Identifier: Apache-2.0
import { test, expect } from 'bun:test';
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { DISCOVERIES, nearestDiscovery, sweepDiscoveries } from '../src/discoveries.js';
import { GEAR, newPlayer, transact } from '../src/career.js';
import { createGame, HZ, step } from '../src/sim.js';
import { PORTS } from '../src/ports.js';
import { CELL } from '../src/terrain.js';
import { REGIONS } from '../src/atlas.js';
import { region } from '../src/geography.js';

const all=Object.values(DISCOVERIES);
function launch(player,to){
  return createGame(player.seed,'career',{player,to,density:'peaceful'});
}

test('each region has distinct survey, recovery and equipment leads',()=>{
  expect(all).toHaveLength(25);
  for(const key of Object.keys(REGIONS)){
    const sites=all.filter(s=>s.region===key);
    expect(sites.map(s=>s.kind).sort()).toEqual(['cache','salvage','salvage','survey','survey']);
    for(const s of sites){
      expect(region(s.pos[0],s.pos[2])).toBe(key);
      expect(PORTS[s.port].region).toBe(key);
      expect(s.hint.length).toBeLessThanOrEqual(50);
      expect(Object.isFrozen(s.pos)).toBe(true);
      expect(s.gear?GEAR[s.gear].tier>0:false).toBe(s.kind==='cache');
    }
  }
  expect(new Set(all.filter(s=>s.gear).map(s=>s.gear)).size).toBe(5);
});

test('all collection volumes plus 32 metres clear structures and the triangular terrain',()=>{
  for(const seed of [0,1,10,1337,49619,4294967295]){
    const g=launch(newPlayer(seed),'reach');
    for(const {id,radius,pos} of all){
      // Independent conservative reference. Include every vertex of the
      // rectangle covering the sphere and the corners of each border cell.
      const r=radius+32,[x,y,z]=pos;
      let highest=0;
      for(let i=Math.floor((x-r)/CELL);i<=Math.ceil((x+r)/CELL);i++)
        for(let j=Math.floor((z-r)/CELL);j<=Math.ceil((z+r)/CELL);j++)
          highest=Math.max(highest,g.terrain.knot(i,j));
      expect(highest,seed+' '+id).toBeLessThan(y-r);
      expect(g.boxes.some(box=>{
        const {min,max}=box.envelope??box;
        return pos.every((n,i)=>n+r>=min[i]&&n-r<=max[i]);
      }),seed+' '+id).toBe(false);
    }
  }
});

test('nearby hints are separate from centre crossings, including skips and grazes',()=>{
  for(const site of all){
    const [x,y,z]=site.pos;
    const sweep=(offset,known)=>sweepDiscoveries([x-300,y+offset,z],[x+300,y+offset,z],known);
    expect(nearestDiscovery([x+300,y,z],[],300)).toBe(site);
    expect(nearestDiscovery([x+300,y,z],[],299)).toBeNull();
    expect(nearestDiscovery(site.pos,new Set([site.id]),1)).toBeNull();
    expect(sweep(0)).toEqual([site]);
    expect(sweep(site.radius)).toEqual([site]);
    expect(sweep(site.radius+.001)).toEqual([]);
    expect(sweep(0,[site.id])).toEqual([]);
    expect(sweep(0,new Set([site.id]))).toEqual([]);
  }
  for(const to of ['outpost','yard'])expect(sweepDiscoveries(PORTS.pad.pos,PORTS[to].pos)).toEqual([]);
});

test('ordinary inbound and outbound flights pay the shelf survey once',()=>{
  let p=newPlayer(49619);
  const start=p.credits;
  for(const to of ['reach','pad']){
    const g=launch(p,to);
    while(g.status==='flying'&&g.tick<60*HZ)step(g,{throttle:1,boost:true});
    expect(g.status).toBe('won');
    expect(p.discoveries).toHaveLength(to==='reach'?0:1);
    const result=transact(p,g.career.action);
    expect(result.ok).toBe(true);
    p=result.player;
    expect(p.discoveries).toEqual(['western-shelf']);
    expect(p.stats.surveys).toBe(1);
    expect(p.credits).toBe(start+1100);
  }
});

// A feedback pilot at 60 Hz, up to 16 pixels per axis at the default
// sensitivity. Only ordinary flight inputs after launch. Brake before turns.
function aim(g,target){
  const local=new Vector3().fromArray(target).sub(new Vector3().fromArray(g.pos))
    .applyQuaternion(new Quaternion().fromArray(g.q).invert());
  const mouse=angle=>.002*Math.max(-16,Math.min(16,Math.round(angle/.002)));
  const moving=local.length()>650;
  step(g,{dx:g.tick%2?0:mouse(Math.atan2(local.x,-local.z)),
    dy:g.tick%2?0:mouse(Math.atan2(local.y,Math.hypot(local.x,local.z))),
    throttle:moving?1:-1,boost:local.length()>1400});
  return local.length();
}

test('pilots can launch at each rumour source, collect, return to the same port and settle',()=>{
  for(const site of all){
    const p=newPlayer(49619);
    p.station=site.port;
    const g=launch(p,site.port==='pad'?'reach':'pad');
    const above=[site.pos[0],3400,site.pos[2]],legs=[above,site.pos,above,PORTS[p.station].pos];
    let phase=0,impacts=0;
    while(g.status==='flying'&&g.tick<160*HZ){
      const distance=aim(g,legs[phase]);
      if(g.events.some(e=>e.type==='impact'))impacts++;
      if(phase===1?g.career.known.includes(site.id):phase<3&&distance<120)phase++;
    }
    expect(g.status,site.id+' leg '+phase+' '+g.reason).toBe('won');
    expect(impacts,site.id).toBe(0);
    expect(g.career.action.to,site.id).toBe(p.station);
    const result=transact(p,g.career.action);
    expect(result.ok,site.id).toBe(true);
    expect(result.player.discoveries,site.id).toContain(site.id);
    if(site.gear)expect(result.player.recovered,site.id).toContain(site.gear);
  }
},60000);
