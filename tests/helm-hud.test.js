// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {PerspectiveCamera} from '../vendor/three/three.core.min.js';
import {defaults} from '../src/controls.js';
import {capitalHud} from '../src/capital-hud.js';
import {createBattle,battleTick,dockingInfo} from '../src/capital.js';

const flight=hull=>createBattle({scenario:'recovery',difficulty:'peaceful',hull});
function instruments(check){
  const before=[globalThis.document,globalThis.innerWidth,globalThis.innerHeight,globalThis.devicePixelRatio];
  try{
    globalThis.document=new EventTarget();
    globalThis.innerWidth=1220;
    globalThis.innerHeight=710;
    globalThis.devicePixelRatio=1;
    const canvas=new EventTarget(),words=[];
    const context=new Proxy({clearRect(){words.length=0;},fillText(text){words.push(text);}},
      {get:(o,k)=>o[k]??(()=>{})});
    Object.assign(canvas,{style:{},getContext:()=>context,setAttribute(){}});
    const opts={keys:{...defaults,dock:'KeyH',hud:'KeyL',brake:'KeyZ',salvage:'KeyU'}};
    const hud=capitalHud(canvas,opts,()=>{throw Error('unexpected order');});
    const camera=new PerspectiveCamera(60,1220/710,.1,5000);
    check((b,pad=false)=>{
      document.body={classList:{contains:name=>pad&&name==='pad-active'}};
      const snapshot=JSON.stringify(b);
      camera.position.fromArray(b.player.pos);
      camera.quaternion.fromArray(b.player.q);
      camera.updateMatrixWorld();
      hud.draw(b,camera);
      expect(JSON.stringify(b)).toBe(snapshot);
      const text=words.join('\n');
      expect(text).not.toMatch(/undefined|NaN|Infinity/);
      return text;
    });
  }finally{
    [globalThis.document,globalThis.innerWidth,globalThis.innerHeight,globalThis.devicePixelRatio]=before;
  }
}

test('the assigned slip shows clearance, fine control, docking and override prompts without issuing orders',()=>
  instruments(draw=>{
    for(const hull of ['shrike','longhaul','resolute']){
      const b=flight(hull);
      const start=draw(b);
      expect(start).toContain('EXTERNAL SLIP');
      expect(start).toContain('Launch range  72 / 400 m');
      expect(start).toContain('OUTBOUND');
      expect(start).toContain('H AUTO DOCK');
      expect(start).toContain('HOLD Z FINE');
      expect(start).toContain('0.0 / <'+dockingInfo(b).limit.toFixed(1)+' m');
      battleTick(b,{brake:true});
      const fine=draw(b,true);
      expect(fine).toContain('L3 AUTO DOCK');
      expect(fine).toContain('HOLD LB+RB FINE');
      expect(fine).toContain('FINE 100');
      battleTick(b,{fleet:['dock']});
      battleTick(b,{dx:.024});
      expect(draw(b)).toContain('H CANCEL');
      expect(draw(b,true)).toContain('L3 CANCEL');
      while((!b.inbound||dockingInfo(b).closing<=0)&&b.tick<3000&&b.status==='flying')battleTick(b);
      const final=draw(b);
      expect(final).toContain('Final approach');
      expect(final).toContain('CLOSING');
      expect(final).toContain('/ 200 m/s');
      expect(final).toContain('/ <45°');
      battleTick(b,{dx:.16});
      expect(draw(b)).toContain('Guidance off');
    }
  })
);

test('an overspeed crossing keeps its rejection visible as the ship leaves the plane',()=>
  instruments(draw=>{
    const b=flight('shrike');
    b.tick=150;b.cleared=true;
    b.player.pos=b.gate.slice();b.player.pos[2]-=.5;
    b.player.q=[0,1,0,0];b.player.speed=250;b.player.throttle=1;
    for(let i=0;i<10;i++)battleTick(b);
    expect(b.status).toBe('flying');
    const text=draw(b);
    expect(text).toContain('REJECTED');
    expect(text).toContain('Close at 200 m/s or less');
    expect(text).toContain('OUTER MARKER');
  })
);

test('manual approach instruments distinguish drift, off-centre, wrong direction and the wrong berth',()=>
  instruments(draw=>{
    const b=flight('resolute'),p=b.player;
    b.tick=150;b.cleared=true;
    p.pos=b.gate.slice();p.pos[2]-=500;
    expect(draw(b)).toContain('Cross from marker side');
    p.vel=[90,0,50];
    expect(draw(b)).toContain('Reduce sideways drift');
    p.vel=[0,0,100];p.pos[0]+=150;
    expect(draw(b)).toContain('Centre the hull inside gate');
    p.pos=b.carrier.pos.slice();
    expect(draw(b)).toContain('Use external slip instead');
    const fighter=flight('fighter');
    fighter.cleared=true;fighter.player.pos=fighter.berth.pos.slice();
    const text=draw(fighter);
    expect(text).toContain('Use Dawn Ark instead');
    expect(text).not.toContain('FINE');
  })
);
