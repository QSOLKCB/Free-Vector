import { expect, test } from 'bun:test';
import { createGame, step, HZ } from '../src/sim.js';
import { airspace, band, classicLimits, windLevel, airReport } from '../src/atmosphere.js';
import { play, record } from '../scripts/atmosphere-replay.js';

test('The atmospheric profile is explicit and cannot reinterpret historical sorties',()=>{
  expect(airspace({})).toEqual({handling:'fv004',departure:'surface'});
  expect(Object.isFrozen(airspace({}))).toBe(true);
  for(const bad of [null,[],{departure:['upper']},{departure:'toString'},{handling:'classic'},{min:10}])
    expect(()=>airspace(bad)).toThrow();
  for(const mode of ['story','training','legacy','arcade','rift','instant'])
    expect(()=>createGame(1,mode,{atmosphere:{}})).toThrow();
  expect(()=>createGame(1,'cavern',{atmosphere:{departure:'upper'}})).toThrow();
  expect(airReport(createGame(49619,'free'))).toBeNull();
});

test('Unmodified flight commands give the identical FV-004 controller response in the expanded sky',()=>{
  const a=createGame(49619,'free'),b=createGame(49619,'free',{atmosphere:{}});
  const receipt=new Bun.CryptoHasher('sha256');
  for(let i=0;i<6*HZ;i++){
    const input={dy:i===0 ? .57 : 0,roll:Math.sin(i/79)*.45,throttle:i<300?1:-1,
      yaw:Math.sin(i/23)*.21,pitch:Math.sin(i/57)*.11,boost:i>155&&i<452};
    step(a,input);step(b,input);
    receipt.update(JSON.stringify([b.pos,b.q,b.axes,b.speed,b.throttle,b.fuel,b.boosting,b.shield]));
    for(const k of ['pos','q','axes','speed','throttle','fuel','boosting','shield'])
      expect(b[k]).toEqual(a[k]);
  }
  // Independently recorded on the FV-004 merge 22f44d5, Bun 1.4.5 Linux x64.
  expect(receipt.digest('hex')).toBe('8bb70bb0df724a795050d3da580e819e56b2264309f787f7b6ff8de43905ee28');
  expect(a.status).toBe('flying');
  expect(b.status).toBe('flying');
  expect(airReport(b)).toMatchObject({handling:'fv004',max:330,boost:620});
});

test('Classic target speed falls smoothly with terrain clearance, independently of sea level',()=>{
  expect(classicLimits(0)).toEqual({max:400,boost:800});
  expect(classicLimits(2780)).toEqual({max:340,boost:655});
  expect(classicLimits(6000)).toEqual({max:280,boost:510});
  let last=classicLimits(0);
  for(let h=1;h<=5600;h++){
    const s=classicLimits(h);
    expect(last.max-s.max).toBeWithin(0,.034);
    expect(last.boost-s.boost).toBeWithin(0,.081);
    last=s;
  }
  const g=createGame(49619,'free',{atmosphere:{handling:'classic-v1'}});
  for(const [x,z] of [[1200,1000],[-20000,7000],[3100,-17500]]){
    g.pos=[x,g.terrain.height(x,z)+2780,z];
    expect(airReport(g)).toMatchObject({max:340,boost:655});
  }
});

test('Cloud boundaries are continuous acoustic transitions and never reset flight or fuel',()=>{
  for(const [height,layer] of [[2300,'cloud'],[3500,'above'],[5200,'upper']]){
    expect(band(height)).toBe(layer);
    expect(Math.abs(windLevel(height+.01)-windLevel(height-.01))).toBeLessThan(.0001);
    const g=createGame(49619,'free',{atmosphere:{handling:'classic-v1'}});
    g.pos[1]=height-.1;
    step(g,{dy:Math.PI/2,boost:true});
    expect(airReport(g).band).toBe(layer);
    expect(g.pos[1]).toBeCloseTo(height-.1+g.speed/HZ,10);
    expect(g.fuel).toBeCloseTo(100-20/HZ,10);
    expect(g.status).toBe('flying');
  }
  expect(windLevel(2900)).toBeGreaterThan(windLevel(0));
  expect(windLevel(7600)).toBeLessThan(windLevel(0));
});

test('The original ceiling stays at 4 km, the new airspace stops at 12 km',()=>{
  for(const [options,top] of [[{},4000],[{atmosphere:{}},12000]]){
    const g=createGame(49619,'free',options);
    g.pos[1]=top-.3;
    step(g,{dy:Math.PI/2,boost:true});
    expect(g.status).toBe('lost');
    expect(g.reason).toBe('Outside flight zone');
    expect(g.pos[1]).toBeCloseTo(top,10);
  }
});

test('Nine ordered gates force both cloud passages. Playback survives frame scheduling and rejects edits',()=>{
  const r=record('cloudbreak',{atmosphere:{handling:'classic-v1'}});
  expect(r.result.bands).toEqual(['surface','cloud','above','upper','above','cloud','surface']);
  expect(r.result.gates).toBe(9);
  for(const fps of [24,59,165])expect(play(r,fps).status).toBe('won');
  const tampered=structuredClone(r);
  tampered.trace.options.atmosphere.handling='fv004';
  expect(()=>play(tampered)).toThrow();
  expect(()=>play({...r,result:{...r.result,gates:8}})).toThrow();
  const miss=createGame(49619,'cloudbreak');
  for(let i=0;i<1600;i++)step(miss,{boost:true});
  expect(miss.progress).toBe(0);
});
