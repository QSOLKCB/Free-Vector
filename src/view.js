import {spectacleLayer} from './spectacle-layer.js';
import {viewPreferences,displayScale} from './presentation.js';
import * as T from '../vendor/three/three.module.min.js';
import { createLandscape } from './landscape.js';
import { createSettlements } from './settlements.js';
import { obstacle } from './expedition.js';
import { labEnabled, REFERENCE } from './lab.js';
import { textureBytes } from './diagnostics.js';
import { PLANETS } from './planets.js';
import { createSky } from './sky.js';
import { CLOUD_BASE, UPPER, CEILING } from './atmosphere.js';
import { PULSE, HZ } from './sim.js';
import { createCombatView } from './combat-view.js';
import { createDepthView } from './depth-view.js';
import { orbitalView } from './orbit-view.js';
import { merchantView } from './merchant-view.js';
import { industryTrafficView } from './industry-traffic-view.js';
import { prospectView } from './prospect-view.js';
import { networkView } from './network-view.js';
import { createPortView } from './port-view.js';
import { CAPTAIN_ENVELOPES, chaseDistance } from './fleet-geometry.js';
import { createShip } from './ship.js';

const V = T.Vector3;
const zAxis = new V(0, 0, 1);
const pools = { bolts: 16, drones: 5, bursts: 12, fragments: 32 };

function glowMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(48,48,0,48,48,48);
  for (const [stop, alpha] of [[0,1],[.12,.88],[.32,.33],[.6,.08],[1,0]]) {
    gradient.addColorStop(stop, 'rgba(255,255,255,' + alpha + ')');
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,96,96);
  return new T.CanvasTexture(canvas);
}

// A projected training sphere is the collision surface. The inner rings are decorative.
function makeDrone(glow) {
  const root = new T.Group();
  const orange = new T.MeshBasicMaterial({color:0xff4518});
  const alloy = new T.MeshStandardMaterial({color:0x343e50, metalness:.55, roughness:.46});
  const add = (geo, mat) => {
    const m = new T.Mesh(geo,mat);
    root.add(m);
    return m;
  };
  add(new T.SphereGeometry(31,32,18), new T.MeshBasicMaterial({
    color:0xff5328, transparent:true, opacity:.19, depthWrite:false
  }));
  add(new T.IcosahedronGeometry(14,0),alloy);
  add(new T.SphereGeometry(10,16,10),new T.MeshBasicMaterial({color:0xffe4a2})).position.z = 10;
  for (const r of [18,25,29]) {
    const ring = add(new T.TorusGeometry(r, r===25?3.3:1.2,6,48), r===25?alloy:orange);
    if(r===18) ring.rotation.x=.76;
  }
  for(let i=0;i<4;i++){
    const a = i*Math.PI/2;
    const tab=add(new T.BoxGeometry(6,10,9),orange);
    tab.rotation.z=a;
    tab.position.set(-22*Math.sin(a),22*Math.cos(a),0);
  }
  const core = new T.Sprite(new T.SpriteMaterial({
    map:glow,color:0xff7040,blending:T.AdditiveBlending,depthWrite:false
  }));
  core.scale.setScalar(75);
  core.position.z=21;
  root.add(core);
  return root;
}

function makeBolt(glow) {
  const root = new T.Group();
  for (const [r,opacity] of [[1,.95],[2.7,.3]]) {
    const m = new T.Mesh(new T.CylinderGeometry(r,r*.36,34,7), new T.MeshBasicMaterial({
      color:r===1?0xddffff:0x23faff, transparent:true,opacity,
      blending:T.AdditiveBlending,depthWrite:false
    }));
    m.rotation.x=Math.PI/2;
    m.position.z=-17;
    root.add(m);
  }
  const spark = new T.Sprite(new T.SpriteMaterial({
    map:glow,color:0x45ffff,blending:T.AdditiveBlending,depthWrite:false
  }));
  spark.scale.setScalar(20);
  root.add(spark);
  return root;
}

function burstPool(scene, glow) {
  const geometry = new T.OctahedronGeometry(1);
  const material = new T.MeshBasicMaterial({ color:0xffb052 });
  const matrix = new T.Object3D();
  const bursts = Array.from({ length:pools.bursts }, () => {
    const group = new T.Group();
    const debris = new T.InstancedMesh(geometry, material, pools.fragments);
    debris.frustumCulled = false;
    const flash = new T.Sprite(new T.SpriteMaterial({
      color:0xff7426,map:glow,blending:T.AdditiveBlending,depthWrite:false
    }));
    const wave = new T.Mesh(new T.RingGeometry(.966,1,48), new T.MeshBasicMaterial({
      color:0xffca70,transparent:true,depthWrite:false,side:T.DoubleSide
    }));
    group.add(flash,wave,debris);
    scene.add(group);
    group.visible=false;
    return {group,flash,wave,debris};
  });
  let cursor = 0;
  return {
    add(pos,tick,big) {
      const b=bursts[cursor++ % bursts.length];
      b.group.position.fromArray(pos);
      b.tick=tick;
      b.big=big;
      b.group.visible=true;
    },
    clear() { for(const b of bursts) b.group.visible=false; cursor=0; },
    update(tick,camera,particles,flashes) {
      for(const {group,flash,wave,debris,big,tick:start} of bursts) {
        if(!group.visible) continue;
        const t=(tick-start)/(big?112:43);
        if(t>=1) {group.visible=false;continue;}
        const radius=big?142:43;
        const r=radius*(1-(1-t)**2);
        flash.scale.setScalar(radius*(1.9+t));
        flash.material.opacity=(1-t)**3*(flashes?1:.1);
        wave.quaternion.copy(camera.quaternion);
        wave.scale.setScalar(r+.01);
        wave.material.opacity=(1-t)*.7;
        debris.count=particles ? (big?32:10) : 0;
        for(let i=0;i<debris.count;i++){
          const angle=i*2.39996;
          const d=(.43+.56*Math.sin(2*i)**2)*r;
          matrix.position.set(d*Math.cos(angle), d*Math.sin(angle)-45*t*t, d*Math.sin(4*i));
          matrix.scale.set(1,1,3).multiplyScalar((big?3:1.5)*(1-t));
          matrix.rotation.set(i+t*6,i*3-t*7,i-t*8);
          matrix.updateMatrix();
          debris.setMatrixAt(i,matrix.matrix);
        }
        debris.instanceMatrix.needsUpdate=true;
      }
    }
  };
}

import {createJumpView} from './jump-view.js';
import {createCapitalView} from './capital-view.js';

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'});
  const camera = new T.PerspectiveCamera(62,1,.45,18000);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xf1bda0,.00024);
  const sun = new T.DirectionalLight(0xffead0,2.1);
  sun.position.set(.55,.42,-.72);
  const fill = new T.DirectionalLight(0xffcfb4,1.15);
  fill.position.set(-.45,.6,.4);
  const ambient=new T.HemisphereLight(0xd2efff,0x806050,1.75);
  scene.add(ambient,sun,fill);
  let planet=PLANETS.pad,heading;
  const horizon=new T.Color(),skyTint=new T.Color();
  const sky=createSky(scene);
  let ship=createShip(),hull='kestrel',leg,port,outpost,seenStation,network,prospect,industrial,merchants;
  const glow=glowMap();
  const deck=spectacleLayer(scene,renderer,glow,'surface',sun,fill);
  scene.add(ship.group);
  const bursts=burstPool(scene,glow);
  let arsenal;
  const arm=()=>arsenal??=createCombatView(scene,glow);
  function pool(template,n) {
    return Array.from({length:n},()=>{
      const m=template.clone();
      scene.add(m);
      return m;
    });
  }
  const drones=pool(makeDrone(glow),pools.drones);
  const bolts=pool(makeBolt(glow),pools.bolts);
  const light = new T.PointLight(0xff6630,0,360,1.35);
  scene.add(light);
  let terrain,world,depth,settlements,flashAt=-100,impactAt=-100,layout;
  const palette=[0xe9916f,0xc1c0ce,0x9cddd2,0xffdaa3].map(c=>new T.Color(c));
  const rim=new T.Color(0x9dcaed);
  const peach=new T.Color(0xf1bda0), tint=new T.Color(), trail=new V();
  const directionRotation=new T.Quaternion();
  const orbitAngles=new T.Euler(0,0,0,'YXZ');
  let previousTime,previousView,boxes,sites,enterprise;
  let recoilAt=-100,recoil=0;
  const gates=Array.from({length:3},(_,i)=>{
    const group=new T.Group();
    const rim=new T.MeshBasicMaterial({transparent:true,depthWrite:false});
    const ring=new T.Mesh(new T.TorusGeometry(1,.017,6,72),rim);
    const beacon=new T.Mesh(new T.TorusGeometry(1.045,.009,5,32,Math.PI*.46),rim);
    group.add(ring,beacon);
    const field=new T.Mesh(new T.SphereGeometry(1,28,18),new T.MeshBasicMaterial({
      transparent:true,depthWrite:false,opacity:.1,color:0x32f5ff
    }));
    group.add(field);
    scene.add(group);
    return {group,rim,field,beacon};
  });
  const offset = new V(), direction = new V(), base = new V();
  function resize(opts) {
    const {quality,resolution}=opts;
    const key=[quality,resolution,innerWidth,innerHeight,devicePixelRatio].join('-');
    if(layout===key) return;
    layout=key;
    const scale=displayScale(opts,innerHeight,devicePixelRatio);
    renderer.setSize(innerWidth*scale,innerHeight*scale,false);
    canvas.style.imageRendering=quality==='retro'?'pixelated':'auto';
    camera.aspect=innerWidth/innerHeight;
  }
  // Keep the complete near plane on the same side of the wall as the pilot,
  // including the corners at wide photo FOVs.
  function clearance(){
    return depth?Math.max(1,camera.near*Math.hypot(1,
      Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect))):1;
  }
  let fleet,passage;
  function drawPassage(b,opts,cockpit){
    resize(opts);
    passage??=createJumpView(renderer,camera,glow);
    passage.draw(b,opts,cockpit);
  }
  function drawFleet(b,opts,cockpit){
    resize(opts);
    fleet??=createCapitalView(renderer,camera,glow);
    fleet.draw(b,opts,cockpit);
  }
  function reset(){
    if(passage){
      passage.dispose();
      passage=null;
      camera.near=.45;
      camera.far=18000;
    }
    if(fleet){
      fleet.dispose();
      fleet=null;
      camera.near=.45;
      camera.far=18000;
    }
    deck.reset();
    bursts.clear();
    arsenal?.reset();
    recoilAt=-100;
    recoil=0;
    previousTime=undefined;
    flashAt=impactAt=-100;
    light.intensity=0;
  }
  function stream(b,kind,opts){
    if(!b.events?.length)return;
    const target=kind==='jump'?(passage??=createJumpView(renderer,camera,glow)):
      (fleet??=createCapitalView(renderer,camera,glow));
    for(const e of b.events)target.event(e,b.tick,b,opts);
  }
  function event(e,tick,g,opts={}){
    deck.event(e,tick,g,opts);
    if(e.type==='impact') impactAt=tick;
    if(g.combat){
      arm().event(e,tick);
      if(e.type==='fire'||e.type==='destroy'||e.type==='blast'){
        const kick=e.type==='fire'?[0,.1,.08,.38,.5,.32,.66,.92,.14,.47,.21,.5,.27,.77][e.weapon]:
          Math.max(0,1-base.fromArray(e.pos).distanceTo(direction.fromArray(g.pos))/950);
        if(kick>recoil*(1-(tick-recoilAt)/30)) {recoil=kick;recoilAt=tick;}
      }
      return;
    }
    if(e.type==='hit'||e.type==='destroy'){
      bursts.add(e.pos,tick,e.type==='destroy');
      light.position.fromArray(e.pos);
      flashAt=tick;
    }
  }
  function draw(g,opts,menu,time,cockpit,cinematic=false,photo=null) {
    opts=viewPreferences(opts);
    const {quality,motion,bloom,effects}=opts;
    resize(opts);
    if(world!==g.terrain){
      depth?.dispose();
      terrain?.dispose();
      terrain=createLandscape(scene,g.terrain);
      world=g.terrain;
      depth=g.under?createDepthView(scene,g.under.facilities,terrain.stone):null;
    }
    // A site can vanish while the underlying terrain stays resident.
    const registry=menu?undefined:g.captain?.enterprise;
    if(boxes!==g.boxes||sites!==g.sites||registry!==enterprise){
      boxes=g.boxes;
      sites=g.sites;
      enterprise=registry;
      settlements?.dispose();
      settlements=sites?createSettlements(scene,g.terrain,sites,boxes,enterprise):null;
    }
    if(!menu&&!g.combat&&arsenal){
      arsenal.dispose();
      arsenal=undefined;
    }
    const p=g.profile??REFERENCE;
    const activeLeg=menu?undefined:g.career;
    const station=menu?undefined:g.orbit?.station;
    if(leg!==activeLeg||station!==seenStation){
      seenStation=station;
      port?.dispose();
      leg=activeLeg;
      port=leg?createPortView(scene,leg,enterprise):null;
      planet=PLANETS[leg?.planet]??PLANETS.pad;
      outpost?.dispose();
      outpost=station?orbitalView(scene,station,glow,planet):null;
      network?.dispose();
      network=station&&g.network?networkView(scene,g.network,glow,planet,enterprise):null;
      merchants?.dispose();
      merchants=leg&&g.captain?.merchant&&g.network?merchantView(scene):null;
      industrial?.dispose();
      industrial=leg&&g.prospect?industryTrafficView(scene):null;
      prospect?.dispose();
      prospect=leg&&g.prospect?prospectView(scene,g,glow):null;
      heading=leg?.departureNormal??leg?.gates.find(gate=>gate.port===leg.planet)?.normal;
      if(heading?.[1]){
        const h=Math.hypot(heading[0],heading[2]);
        heading=h>1e-6?[heading[0]/h,0,heading[2]/h]:[0,0,-1];
      }
      horizon.set(planet.horizon);
      skyTint.set(planet.sky).convertLinearToSRGB();
      // Use bounced light to tie the airframe to the new environment.
      // Restore all three lights on return to a historical mode.
      const original=planet===PLANETS.pad;
      ambient.color.set(0xd2efff);
      ambient.groundColor.set(0x806050);
      fill.color.set(0xffcfb4);
      sun.color.set(0xffead0);
      if(!original){
        ambient.color.lerp(horizon,.48);
        ambient.groundColor.lerp(tint.set(planet.land),.46);
        fill.color.lerp(tint.set(planet.sky),.55);
        sun.color.lerp(tint.set(planet.cloud),.53);
      }
      deck.baseTint();
      const next=leg?.hull??'kestrel';
      if(hull!==next){
        ship.dispose();
        hull=next;
        ship=createShip(hull);
        scene.add(ship.group);
      }
    }
    const model=ship.group;
    const size=CAPTAIN_ENVELOPES[hull]?.radius??9.1;
    model.visible=menu||!!photo||!cockpit;
    const activeView=menu?'title':photo?'photo':cockpit?'cockpit':cinematic?'cinematic':'chase';
    if(activeView!==previousView) previousTime=undefined;
    previousView=activeView;
    const flow=motion?time:0;
    if(menu){
      camera.fov=60;
      camera.position.set(-20,620,3120);
      camera.rotation.set(-.033,0,0);
      const tall=camera.aspect<1;
      const z=31/Math.min(camera.aspect,2.2);
      // Compose the airframe in camera space without changing its scale.
      const sway=.23*Math.sin(flow*.58);
      offset.set(tall?0:6.35,(tall?.255:-.034)*z+sway,-z);
      model.position.copy(offset.applyQuaternion(camera.quaternion)).add(camera.position);
      model.rotation.set(-.26,2.39+.07*Math.sin(flow*.22),-.22+.04*Math.sin(flow*.47),'YXZ');
    } else {
      model.position.fromArray(g.pos);
      model.quaternion.fromArray(g.q);
      camera.fov=(labEnabled&&g.profile?p.fov:opts.fov) + (motion ? p.speedFx*Math.max(0,(g.speed-p.max)/32) : 0);
      camera.quaternion.copy(model.quaternion);
      camera.position.copy(model.position);
      if(photo){
        // The pilot's local frame makes orbit usable during inverted flight.
        const rad=Math.PI/180;
        camera.fov=photo.fov;
        camera.quaternion.multiply(directionRotation.setFromEuler(
          orbitAngles.set(-photo.pitch*rad,photo.yaw*rad,0,'YXZ')));
        offset.set(0,0,photo.distance).applyQuaternion(camera.quaternion);
        const t=obstacle(g,g.pos,base.copy(camera.position).add(offset).toArray(),clearance());
        const distance=t===null?photo.distance:Math.max(0,t*photo.distance-.25);
        if(distance<Math.max(11,size+1.5)){
          model.visible=false;
        }else{
          camera.position.addScaledVector(offset,distance/photo.distance);
          // Frame the ship below centre with room for effects and sky.
          camera.rotateX(photo.fov*rad*.14);
        }
      }else{
        if(opts.shake&&motion){
          if(g.tick-impactAt<36) camera.rotateZ(.026*Math.sin(g.tick*1.11)*(1-(g.tick-impactAt)/36));
          if(g.tick-recoilAt<30){
            const age=g.tick-recoilAt;
            const amount=recoil*(1-age/30)**2;
            camera.rotateZ(.021*amount*Math.sin(age*1.7));
            camera.rotateX(.011*amount*Math.cos(age*.56));
          }
        }
        if(!cockpit){
          const shoulder=cinematic&&motion ? -g.axes[1]*4+g.axes[2]*2 : 0;
          const distance=chaseDistance(hull,cinematic?p.chase*1.44:p.chase);
          offset.set(shoulder,distance*(cinematic?.255:9.2/30),distance)
            .multiplyScalar(1/Math.tan(camera.fov*Math.PI/360)*.61).applyQuaternion(model.quaternion);
          // Ease the offset, keeping steering and the sight on the pilot's heading.
          const damping=cinematic?Math.max(p.damping,.095):p.damping;
          if(previousTime===undefined||!motion||!damping) trail.copy(offset);
          else trail.lerp(offset,1-Math.exp(-Math.max(0,time-previousTime)/damping));
          previousTime=time;
          if(trail.dot(offset)<.5*offset.lengthSq())trail.copy(offset);
          const back=base.copy(camera.position).add(trail);
          if(obstacle(g,g.pos,back.toArray(),clearance())!==null) model.visible=false;
          else camera.position.add(trail);
        }
      }
    }
    const thin=station?T.MathUtils.smoothstep(camera.position.y,10200,16000):0;
    // A broader plume in thin air, without touching indicated speed.
    ship.update(flow, !menu&&g.boosting, menu?190:g.speed*(1+.42*thin),bloom&&p.glow,
      activeLeg ? g.combat.hull/g.combat.maxHull : 1);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    port?.update(camera,flow);
    outpost?.update(camera,flow);
    network?.update(camera,flow,g);
    merchants?.update(g,opts);
    industrial?.update(g);
    prospect?.update(camera,flow,opts,g);
    drones.forEach((m,i)=>{
      const target=g.targets[i];
      m.visible=!menu&&target?.hp>0;
      if(!m.visible) return;
      m.position.fromArray(target.pos);
      m.rotation.set(.22*Math.sin(flow*1.8+i),.32*Math.sin(flow+i),flow*(i%2?.51:-.51));
    });
    bolts.forEach((m,i)=>{
      const shot=g.shots[i];
      m.visible=!menu&&!g.combat&&!!shot;
      if(!m.visible) return;
      m.position.fromArray(shot.pos);
      m.quaternion.setFromUnitVectors(zAxis,direction.fromArray(shot.vel).normalize());
      // Keep the sight clear of near-camera glow, particularly in the cockpit.
      const dist=m.position.distanceTo(camera.position);
      const size=Math.min(1,dist/(model.visible?125:460));
      // Clip the luminous tail to the distance clear of the nose.
      const travel=(PULSE.lifetime-shot.life)*(PULSE.speed-g.speed)/HZ;
      m.scale.set(size,size,Math.min(1,Math.max(0,travel-8)/34));
      if(travel<=8) m.visible=false;
      if(!model.visible&&dist<70) m.visible=false;
    });
    light.intensity=opts.lights&&opts.flashes?Math.max(0,950-(g.tick-flashAt)*33):0;
    if(menu)arm().flyby(camera,opts,flow);
    else if(g.combat)arm().draw(g,camera,opts);
    else bursts.update(g.tick,camera,opts.particles,opts.flashes);
    gates.forEach(({group,rim,field,beacon},i)=>{
      const mark=g.under&&!g.career&&i===0?g.living?.mark:null;
      const gate=mark?.pos&&mark.hp===undefined&&mark.radius ? mark : g.route?.[g.progress+i];
      group.visible=!!gate&&!menu&&opts.markers!==false;
      if(!group.visible)return;
      group.position.fromArray(gate.pos);
      group.scale.setScalar(gate.radius);
      field.visible=!gate.normal&&i===0;
      if(gate.normal)group.quaternion.setFromUnitVectors(zAxis,direction.fromArray(gate.normal));
      else group.quaternion.copy(camera.quaternion);
      rim.color.setHex(gate.normal?0xffad39:0x58ffff);
      rim.opacity=[.98,.35,.17][i];
      beacon.rotation.z=flow*1.4;
    });
    const w=world.weights?.(camera.position.x,camera.position.z)??[0,0,0,0];
    scene.fog.color.copy(peach).multiplyScalar(1-w.reduce((a,b)=>a+b,0));
    w.forEach((v,i)=>scene.fog.color.add(tint.copy(palette[i]).multiplyScalar(v)));
    const velocity=direction.set(0,0,menu?0:-g.speed).applyQuaternion(model.quaternion);
    const air=!menu&&!!g.atmosphere;
    const y=camera.position.y;
    const strato=air ? .75*T.MathUtils.smoothstep(y,CLOUD_BASE,UPPER+1300)
      +.25*T.MathUtils.smoothstep(y,UPPER,CEILING) : 0;
    if(planet===PLANETS.pad)scene.fog.color.lerp(rim,strato);
    else scene.fog.color.lerp(horizon,.95).lerp(tint.set(planet.sky),strato*.62);
    scene.fog.density=(.00024-.00014*strato)*(1-.91*thin);
    scene.fog.color.multiplyScalar(1-.95*thin);
    sun.intensity=2.1+1.18*thin;
    ambient.intensity=1.75-.56*thin;
    fill.intensity=1.15-.22*thin;
    terrain.update(camera,quality,flow,velocity.toArray(),air,planet,heading,!!leg?.departureNormal,!!station);
    const airTint=planet===PLANETS.pad?null:skyTint;
    settlements?.update(camera,quality,flow,airTint,!!leg?.departureNormal,!!station);
    const closed=depth?.update(g,camera,opts,flow,airTint)??false;
    sky.update(camera,quality,flow,renderer,air,strato,closed,planet,heading,
      !!leg?.departureNormal,station?world:undefined);
    deck.draw(g,camera,opts,flow,ship,menu);
  }
  function stats(){
    const clouds=sky.stats(), under=depth?.stats(), extra=clouds?.visible&&!under?.closed?1:0;
    // renderer.info.render resets on each pass. Include the offscreen triangle.
    const metrics=deck.stats();
    return {
      ...renderer.info.memory,...metrics, calls:metrics.calls+extra,
      triangles:metrics.triangles+extra,clouds,under,
      textureBytes:textureBytes(scene)+(clouds?.noiseBytes??0)+metrics.presentation.post.rgbaBytes,
      orbital:outpost?.stats(),network:network?.stats(),surveyBytes:sky.surveyBytes(),
      terrain:terrain?.stats(),structures:settlements?.stats(),combat:arsenal?.stats()
    };
  }
  return { rendererForLab:()=>renderer, draw, camera, reset, event, stream, stats, drawPassage, passageStats:()=>passage?.stats(), drawFleet, fleetStats:()=>fleet?.stats() };
}
