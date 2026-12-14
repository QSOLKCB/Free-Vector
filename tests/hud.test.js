import {test,expect} from 'bun:test';
import {PerspectiveCamera} from '../vendor/three/three.core.min.js';
import {instruments} from '../src/hud.js';
import {focusTarget, lockReadout, weaponSlot, combatNotice, incomingContact, affiliation, hostile} from '../src/combat-instruments.js';
import {selectPoint,project,viewport} from '../src/chart.js';

function flight(){
  const t={id:'projector',name:'Projector',required:true,radius:64,pos:[0,425,-1250],hp:12,maxHp:12};
  return {
    tick:120, mode:'lab', pos:[0,425,0], q:[0,0,0,1], targets:[], route:[], progress:0,
    speed:155, shield:100, fuel:100, throttle:.34, sites:[], discovered:[], visited:['rift'],
    terrain:{height:()=>30,extent:64000,sweep:()=>null,region:()=>'rift'},
    combat:{
      primary:1,secondary:4, ammo:[0,0,80,50,6,3,2,1],unlocked:[false,true,true,true,true,true,true,true],
      total:1,destroyed:0,focus:t.id,lock:.9999,guardUntil:241,powerUntil:120,
      objects:[t],pickups:[{id:'ring',kind:'weapon',weapon:7,pos:[0,595,-1250],taken:false}],
    },
  };
}

function encounter() {
  const g=flight(),c=g.combat;
  g.mode='free';
  const scout={id:'patrol',name:'Swift 07',kind:'scout',state:'attack',air:true,shield:2,maxShield:3,
    hp:8,maxHp:9,faction:'faction:v1:dominion',pos:[120,425,-1750],radius:25};
  const cargo={id:'freight',name:'Meridian 01',kind:'cargo',air:true,pos:[-330,510,1150],
    faction:'faction:v1:union',from:'Meridian',to:'Courier Deck'};
  Object.assign(c,{density:'frontier',hull:63,maxHull:100,focus:scout.id,freighters:[cargo],total:0,
    incoming:[{kind:'seeker',life:120,pos:[0,425,600],vel:[0,0,-1000],source:scout.id}]});
  c.objects[0].required=false;
  c.objects.push(scout);
  return g;
}

test('live contact marks retain mover identities and cannot turn cargo into a target',()=>{
  const g=encounter(),c=g.combat,scout=c.objects[1],cargo=c.freighters[0];
  const chart=viewport(64000,0,0,8192);
  const tap=t=>selectPoint(g,chart,...project(chart,t.pos[0],t.pos[2]),100);
  expect(affiliation(scout)).toBe('DOMINION / SCOUT');
  expect(affiliation(cargo)).toBe('UNION / CARGO');
  expect(hostile(cargo)).toBe(false);
  expect(hostile({...scout,air:false,role:'battery'})).toBe(true);
  for(const t of [scout,cargo]){
    const mark=tap(t);
    expect(mark).toEqual({object:t.id,name:t.name,pos:t.pos});
    expect(mark.pos).not.toBe(t.pos);
  }
  expect(focusTarget(c)).toBe(scout);
  c.focus=cargo.id;
  expect(lockReadout(c)).toBe('NO LOCK');
  scout.hp=0;
  c.freighters.length=0;
  for(const t of [scout,cargo])expect(tap(t).name).toBe('Pilot mark');
});

test('incoming warning uses nearest live closing contact relative to the moving pilot',()=>{
  const g=encounter(),shots=g.combat.incoming;
  const read=()=>incomingContact(g,{x:0,y:0,z:-1});
  const overtaken={kind:'bolt',life:100,pos:[0,425,200],vel:[0,0,-90]};
  shots.push(overtaken);
  expect(read()).toBe(shots[0]);
  g.speed=65;
  expect(read()).toBe(overtaken);
  overtaken.life=0;
  expect(read()).toBe(shots[0]);
  shots[0].pos[2]=-25;
  expect(read()).toBeNull();
});

test('lock, ammunition and combat messages have independent confirmation rules',()=>{
  const a=flight().combat;
  expect(weaponSlot(a,1)).toMatchObject({ammo:'∞',empty:false});
  for(let i=2;i<=7;i++)expect(weaponSlot(a,i).ammo).toBe(String(a.ammo[i]));
  a.ammo[4]=0;
  expect(weaponSlot(a,4)).toMatchObject({ammo:'0',empty:true});
  expect(lockReadout(a)).toBe('LOCK 99%');
  a.lock=1;
  expect(lockReadout(a)).toBe('LOCKED');
  a.objects[0].hp=0;
  expect(focusTarget(a)).toBeNull();
  expect(lockReadout(a)).toBe('NO LOCK');
  for(const type of ['fire','miss','blast','lock'])expect(combatNotice({type},7)).toBeNull();
  expect(combatNotice({type:'destroy',name:'Echo'},7).message).toContain('ECHO');
  expect(combatNotice({type:'pickup',kind:'weapon',weapon:7},9).message).toContain('SINGULARITY');
});

test('stacked supply and core have separate chart marks preserving true altitude, retired marks vanish',()=>{
  const g=flight(),a=g.combat,t=a.objects[0],p=a.pickups[0];
  const view=viewport(64000,0,0,8192);
  const [u,v]=project(view,t.pos[0],t.pos[2]);
  const spanPerPixel=view.span/630;
  const tap=(pixels)=>selectPoint(g,view,u+pixels/630,v,13*spanPerPixel);
  const mark=tap(0);
  expect(mark).toEqual({name:t.name,pos:t.pos,object:t.id});
  expect(mark.pos).not.toBe(t.pos);
  expect(tap(16)).toMatchObject({pickup:p.id,pos:p.pos});
  expect(tap(16).pos).not.toBe(p.pos);
  const edge=viewport(64000,-4096,0,8192);
  expect(selectPoint(g,edge,1-16/630,v,13*spanPerPixel)).toMatchObject({pickup:p.id,pos:p.pos});
  p.taken=true;
  expect(tap(16).name).toBe('Pilot mark');
  t.hp=0;
  expect(tap(0).name).toBe('Pilot mark');
});

test('both cameras and all display tiers read combat, hide the secondary row and clear stale notices',()=>{
  const names=['innerHeight','innerWidth','devicePixelRatio'];
  const saved=names.map(name=>Object.getOwnPropertyDescriptor(globalThis,name));
  try{
    Object.assign(globalThis,{innerHeight:720,innerWidth:1280,devicePixelRatio:1});
    const labels=[];
    let crosses=0,ripples=0;
    const c=new Proxy({
      lineTo:(x,y)=>{if(x===12&&y===12)crosses++;},
      stroke(){if(this.strokeStyle==='#80eeff')ripples++;},
      fillText:(text,x,y)=>{labels.push(String(text));expect(Number.isFinite(x+y)).toBe(true);}},
      {get:(o,k)=>o[k]??(()=>{})});
    const hud=instruments({getContext:()=>c});
    const g=flight();
    const camera=new PerspectiveCamera(62,16/9,.45,18000);
    camera.position.fromArray(g.pos);camera.updateMatrixWorld();
    const before=JSON.stringify(g);
    const render=(quality,cockpit,secondaryHUD)=>{
      labels.length=0;
      hud.draw(g,camera,cockpit,{quality,secondaryHUD},60);
    };
    hud.event({type:'pickup',kind:'ammo',name:'Ammunition'},120);
    hud.event({type:'discover',name:'Airfield'},120);
    for(const tier of ['retro','classic','high','ultra']){
      render(tier,false,true);
      for(const text of ['PRI','SEC','FUSION ROCKET','6','LOCK 99%','HP 12 / 12','GUARD 2s','+  AMMUNITION','FOUND   AIRFIELD'])
        expect(labels).toContain(text);
      expect(labels).not.toContain('POWER 0s');
      render(tier,true,false);
      expect(labels).not.toContain('FUSION ROCKET');
      expect(labels).not.toContain('SEC');
      expect(labels).toContain('PULSE CANNON');
    }
    expect(JSON.stringify(g)).toBe(before);
    for(const type of ['fire','miss','blast','lock'])hud.event({type},120);
    render('high',false,true);
    expect(crosses).toBe(0);
    hud.event({type:'hit',id:'projector',amount:1},120);
    hud.event({type:'impact'},120);
    hud.draw(g,camera,false,{effects:true,motion:false},60);
    expect(crosses).toBe(4);
    expect(ripples).toBe(0);
    hud.draw(g,camera,false,{effects:true,motion:true},60);
    expect(ripples).toBe(2);
    hud.reset();
    crosses=0;
    render('high',false,true);
    expect(crosses).toBe(0);
    expect(labels).not.toContain('+  AMMUNITION');
    expect(labels).not.toContain('FOUND   AIRFIELD');
    const live=encounter(),snapshot=JSON.stringify(live);
    labels.length=0;
    hud.draw(live,camera,false,{effects:true},60);
    for(const l of ['FREE FLIGHT','FRONTIER','HULL','63%','DOMINION 01','UNION 01',
      'DOMINION / SCOUT','ATTACK','SHIELD 2 / 3','HP 8 / 9','INCOMING  /  SEEKER'])expect(labels).toContain(l);
    expect(JSON.stringify(live)).toBe(snapshot);
    live.combat.incoming.length=0;
    live.combat.objects[1].hp=0;
    labels.length=0;
    hud.draw(live,camera,true,{},60);
    expect(labels).toContain('DOMINION 00');
    expect(labels).not.toContain('SWIFT 07');
    expect(labels).not.toContain('INCOMING  /  SEEKER');
  } finally {
    names.forEach((n,i)=>saved[i]?Object.defineProperty(globalThis,n,saved[i]):delete globalThis[n]);
  }
});
