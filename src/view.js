import * as T from '../vendor/three/three.module.min.js';
import { createLandscape } from './landscape.js';
import { createSky } from './sky.js';
import { PULSE, HZ } from './sim.js';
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
    update(tick,camera,effects) {
      for(const {group,flash,wave,debris,big,tick:start} of bursts) {
        if(!group.visible) continue;
        const t=(tick-start)/(big?112:43);
        if(t>=1) {group.visible=false;continue;}
        const radius=big?142:43;
        const r=radius*(1-(1-t)**2);
        flash.scale.setScalar(radius*(1.9+t));
        flash.material.opacity=(1-t)**3;
        wave.quaternion.copy(camera.quaternion);
        wave.scale.setScalar(r+.01);
        wave.material.opacity=(1-t)*.7;
        debris.count=effects ? (big?32:10) : 0;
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

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'});
  const camera = new T.PerspectiveCamera(62,1,.45,18000);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xf1bda0,.00024);
  const sun = new T.DirectionalLight(0xffead0,2.1);
  sun.position.set(.55,.42,-.72);
  const fill = new T.DirectionalLight(0xffcfb4,1.15);
  fill.position.set(-.45,.6,.4);
  scene.add(new T.HemisphereLight(0xd2efff,0x806050,1.75),sun,fill);
  const sky=createSky(scene);
  const ship=createShip();
  const glow=glowMap();
  scene.add(ship.group);
  const bursts=burstPool(scene,glow);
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
  let terrain,seed,flashAt=-100,impactAt=-100,layout;
  const offset = new V(), direction = new V(), base = new V();
  function resize(quality) {
    const key=[quality,innerWidth,innerHeight,devicePixelRatio].join('-');
    if(layout===key) return;
    layout=key;
    const limit={retro:320,classic:720,high:1080,ultra:1800}[quality];
    const scale=Math.min(devicePixelRatio,limit/innerHeight);
    renderer.setSize(innerWidth*scale,innerHeight*scale,false);
    canvas.style.imageRendering=quality==='retro'?'pixelated':'auto';
    camera.aspect=innerWidth/innerHeight;
  }
  function reset(){
    bursts.clear();
    flashAt=impactAt=-100;
    light.intensity=0;
  }
  function event(e,tick){
    if(e.type==='impact') impactAt=tick;
    if(e.type==='hit'||e.type==='destroy'){
      bursts.add(e.pos,tick,e.type==='destroy');
      light.position.fromArray(e.pos);
      flashAt=tick;
    }
  }
  function draw(g,opts,menu,time,cockpit) {
    const {quality,motion,bloom,effects}=opts;
    resize(quality);
    if(seed!==g.seed){
      terrain?.dispose();
      terrain=createLandscape(scene,g.terrain);
      seed=g.seed;
    }
    const model=ship.group;
    model.visible=menu||!cockpit;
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
      camera.fov=opts.fov + (motion ? Math.max(0,(g.speed-330)/32) : 0);
      camera.quaternion.copy(model.quaternion);
      camera.position.copy(model.position);
      if(opts.shake&&motion&&g.tick-impactAt<36) {
        camera.rotateZ(.026*Math.sin(g.tick*1.11)*(1-(g.tick-impactAt)/36));
      }
      if(!cockpit){
        offset.set(0,9.2,30).multiplyScalar(1/Math.tan(camera.fov*Math.PI/360)*.61)
          .applyQuaternion(model.quaternion);
        const back=base.copy(camera.position).add(offset);
        const t=g.terrain.sweep(g.pos,back.toArray(),1);
        if(t!==null) {
          // Never allow a ridge to lie between the pilot and the camera.
          model.visible=false;
        } else camera.position.add(offset);
      }
    }
    ship.update(flow, !menu&&g.boosting, menu?190:g.speed,bloom);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    drones.forEach((m,i)=>{
      const target=g.targets[i];
      m.visible=!menu&&target?.hp>0;
      if(!m.visible) return;
      m.position.fromArray(target.pos);
      m.rotation.set(.22*Math.sin(flow*1.8+i),.32*Math.sin(flow+i),flow*(i%2?.51:-.51));
    });
    bolts.forEach((m,i)=>{
      const shot=g.shots[i];
      m.visible=!menu&&!!shot;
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
    light.intensity=effects?Math.max(0,950-(g.tick-flashAt)*33):0;
    bursts.update(g.tick,camera,effects);
    terrain.update(camera,quality,flow);
    sky.update(camera,quality,flow);
    renderer.render(scene,camera);
  }
  return { draw, camera, reset, event, stats:()=>({...renderer.info.memory, calls:renderer.info.render.calls}) };
}
