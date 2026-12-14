// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {createGame,step,HZ} from '../src/sim.js';
import {newV3,offers,transact} from '../src/career.js';
import {stationFor} from '../src/orbit.js';
import {STATIONS} from '../src/worlds.js';
import {steer,plate} from '../scripts/ascension-flight.js';

const seed=49619,ascent={throttle:1,boost:true};
function fly(player,to='orbit',handling='fv004',ascension=true){
  return createGame(seed,'career',{player,to,density:'peaceful',ascension,atmosphere:{handling}});
}
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

for(const handling of ['fv004','classic-v1']){
  test('the old ceiling remains reproducible and atmospheric controls match until departure · '+handling,()=>{
    const p=newV3(seed);
    const old=fly(p,'outpost',handling,false),next=fly(p,'outpost',handling);
    let matches=0;
    while(old.status==='flying'&&old.tick<HZ*60){
      const input={...ascent,dy:old.tick<100?.012:0,roll:old.tick>100&&old.tick%240<90?1:0};
      step(old,input);
      step(next,input);
      if(old.status==='flying'){
        const fields=g=>[g.tick,...g.pos,...g.q,...g.axes,g.speed,g.shield,g.fuel,g.throttle];
        const compared=fields(next);
        if(!fields(old).every((x,i)=>x===compared[i]))throw Error('Motion diverged at tick '+old.tick);
        matches++;
      }
    }
    expect(matches).toBeGreaterThan(1200);
    expect(old.reason).toBe('Outside flight zone');
    expect(old.pos[1]).toBeCloseTo(12000,8);
    expect(next.status).toBe('flying');
    expect(next.orbit.domain).toBe('near');
    expect(next.pos[1]-12000).toBeLessThanOrEqual(800/HZ);
  });
}

test('a live sealed courier order survives a full ascent and a controlled re-entry into Meridian',()=>{
  const p=newV3(seed),job=offers(p).find(o=>o.kind==='courier');
  const accepted=transact(p,{type:'accept',id:job.id}).player;
  const before=structuredClone(accepted),g=fly(accepted,job.to);
  const path=[[14540,17400,-13000],[14540,4300,-14500],STATIONS[job.to].pos];
  const crossed=[];
  let i=0;
  while(g.status==='flying'&&g.tick<180*HZ){
    step(g,steer(g,path[i]));
    if(i<2&&gap(g.pos,path[i])<120)i++;
    for(const event of g.events)if(event.type==='domain'&&[event.from,event.to].includes('near')){
      crossed.push([event.from,event.to]);
      expect(g.career.action).toBeNull();
      expect(g.captain).toEqual(before);
      expect(g.career.mission.id).toBe(job.id);
      expect(g.career.proof).toBeNull();
    }
  }
  expect(crossed).toEqual([['upper','near'],['near','orbit'],['orbit','near'],['near','upper']]);
  expect(g.status).toBe('won');
  expect(g.career.action.proof).toBe(job.id);
  const landed=transact(accepted,g.career.action);
  expect(landed.ok).toBe(true);
  expect(landed.player.mission).toBeNull();
  expect(landed.player.station).toBe(job.to);
  expect(landed.player.credits).toBe(before.credits+job.reward);
});

test('a missed 240 m outpost rim permits a second approach from the far side',()=>{
  const p=newV3(seed),g=fly(p);
  const gate=stationFor('cinder'),[x,y,z]=gate.pos;
  const beyond=gate.pos.map((v,i)=>v+gate.normal[i]*1800);
  beyond[0]+=300;
  let missed=false;
  const side=pos=>(pos[1]-y)*gate.normal[1]+(pos[2]-z)*gate.normal[2];
  while(g.status==='flying'&&g.tick<100*HZ){
    const a=g.pos;
    step(g,steer(g,beyond));
    if(side(a)<0&&side(g.pos)>=0){
      expect(Math.min(a[0],g.pos[0])-x).toBeGreaterThan(240);
      expect(g.career.action).toBeNull();
      expect(g.status).toBe('flying');
      missed=true;
    }
    if(gap(g.pos,beyond)<140)break;
  }
  expect(missed).toBe(true);
  expect(side(g.pos)).toBeGreaterThan(1600);
  while(g.status==='flying'&&g.tick<150*HZ)step(g,steer(g,gate.pos));
  expect(g.status).toBe('won');
  expect(g.career.action.outpost).toBe(gate.id);
  expect(g.career.action.events).toHaveLength(1);
});

test('thin plates stop a 3.6 km/s shot then the inverted Wraith on a high-speed re-entry',()=>{
  const closed=plate(16000,-1,true,true);
  const open=plate(16000,-1,false,true);
  expect(closed).toMatchObject({speed:800,damage:0,flight:'lost'});
  expect(open).toMatchObject({speed:800,damage:4,flight:'flying'});
});

test('abandoning the patch with an unsettled probe loses the sortie without authorising a payment',()=>{
  const p=newV3(seed),before=structuredClone(p),g=fly(p);
  const [x,,z]=g.orbit.station.pos;
  while(g.status==='flying'&&g.tick<120*HZ){
    const aim=g.career.pending?[x+4300,31000,z+3000]:g.orbit.station.pos;
    step(g,steer(g,aim));
  }
  expect(g.career.pending).toBe(1100);
  expect(g.status).toBe('lost');
  expect(g.reason).toBe('Left the survey patch');
  expect(g.pos[1]).toBeCloseTo(30000,8);
  expect(g.career.action).toBeNull();
  expect(p).toEqual(before);
  const retry=fly(p);
  expect(retry.career.pending).toBe(0);
  expect(retry.pos).toEqual(STATIONS.pad.pos);
});
