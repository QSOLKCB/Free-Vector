// SPDX-License-Identifier: Apache-2.0
// The flight scene owns no gameplay state. Both the observation probes and
// the renderer compile these same full-size, ship-local plate triangles.
import {spectacleLayer} from './spectacle-layer.js';
import {viewPreferences} from './presentation.js';
import * as T from '../vendor/three/three.module.min.js';
import {HULLS,segmentHit} from './capital-hulls.js';
import {operationSector} from './sovereign-sector.js';
import {createShip} from './ship.js';
import {createSky} from './sky.js';
import {createWorld} from './terrain.js';
import {WORLDS} from './worlds.js';
import {PLANETS} from './planets.js';
import {point} from './carrier.js';
import {CAPTAIN_ENVELOPES} from './fleet-geometry.js';

const V=T.Vector3;
const white=0xf8f3db, dark=0x1e293c, trim=0x607285, plate=0xd2d6da, steel=0x8d9aab;
const live=s=>s.hp>0&&!s.retired;
const Z=new V(0,0,1);
const orient=v=>new T.Quaternion().setFromUnitVectors(Z,v.clone().normalize());

// Shared panel atlas. Use metre-scaled UVs so plating density reads
// consistently from a corvette alongside a carrier.
function plating(){
  const c=document.createElement('canvas');
  c.width=c.height=512;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#484e5a';ctx.fillRect(0,0,512,512);
  for(let j=0;j<8;j++)for(let i=0;i<5;i++){
    const x=[0,80,150,278,458][i],y=64*j,w=[80,70,128,180,54][i];
    const v=248-(13*i+31*j)%36;
    ctx.fillStyle='#fffffe';ctx.fillRect(x+1,y+1,w-2,62);
    ctx.fillStyle='rgb('+[v,v,v]+')';ctx.fillRect(x+2,y+2,w-3,61);
    ctx.fillStyle='#8f9599';
    ctx.fillRect(x+5,y+5,4,4);
    ctx.fillRect(x+w-9,y+55,4,4);
    if((i+j)%4===0){
      ctx.fillStyle='#6e7784';
      for(let k=0;k<5;k++)ctx.fillRect(x+12,y+15+k*6,w*.48,3);
    }
    if(i===3){
      ctx.fillStyle='#8c9297';
      ctx.fillRect(x+37,y+34,68,2);
      ctx.fillRect(x+37,y+39,42,2);
      for(let k=0;k<6;k++)ctx.fillRect(x+120+k*6,y+24,4,17);
    }
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

function panels(){
  const position=[],color=[],uv=[],index=[],modules=new Map();
  function quad(corners,paint,u=1,v=1,system){
    const n=position.length/3;
    const col=new T.Color(paint);
    for(const p of corners){
      position.push(...p);
      color.push(col.r,col.g,col.b);
      if(system){
        if(!modules.has(system))modules.set(system,[]);
        modules.get(system).push(color.length/3-1);
      }
    }
    uv.push(0,0,u,0,u,v,0,v);
    index.push(n,n+1,n+2,n,n+2,n+3);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return {geometry:g,modules};
  }
  return {quad,finish};
}

// Only markings use polygon offset. The base rectangles cover all six
// faces, including the undersides of cantilevers and the inside of the bay.
export function capitalSkin(h,hostile=false){
  const metal=panels(),light=panels(),jets=[];
  const accent=hostile?0xff3c36:h.paint;
  const lit=hostile?0xff7446:0x61f6ff;
  const finish={spine:steel,deck:plate,keel:trim,armour:plate,fin:accent,
    stripe:accent,turbine:dark,engine:trim,drive:trim,reactor:0xcd8b53,
    battery:trim,barrel:dark,bridge:plate,visor:dark,mast:steel,sensor:accent,
    shield:0x30899e,socket:dark,turret:white,cargo:accent,freight:trim,
    rib:plate,girder:trim,vent:dark,hangar:trim,bay:accent};
  for(const {min,max,role,system} of h.boxes){
    const size=max.map((a,i)=>a-min[i]);
    const shade=finish[role]??steel;
    for(let k=0;k<3;k++)for(const sign of [-1,1]){
      const u=(k+1)%3,v=(k+2)%3;
      const w=size[u],d=size[v];
      function rect(x,y,a,b){
        const vertices=[[x,y],[x+a,y],[x+a,y+b],[x,y+b]];
        if(sign<0)vertices.reverse();
        return vertices.map(([r,s])=>{
          const p=min.slice();p[k]=sign>0?max[k]:min[k];
          p[u]+=r*w;p[v]+=s*d;
          return p;
        });
      }
      // A hard rim and a narrow dark reveal around an inset service plate.
      const stroke=Math.min(1.25,.065*w,.065*d),du=stroke/w,dv=stroke/d;
      const panel=(x,y,a,b,col)=>metal.quad(rect(x,y,a,b),col,a*w/32,b*d/32,system);
      const lamp=(x,y,a,b,col=lit)=>light.quad(rect(x,y,a,b),col,1,1,system);
      panel(0,0,1,dv,trim);panel(0,1-dv,1,dv,steel);
      panel(0,dv,du,1-2*dv,trim);panel(1-du,dv,du,1-2*dv,dark);
      // Distinct dorsal racing bands, shaded flank armour and access strips.
      if(k===1&&sign===1&&['armour','deck','spine','battery','rib'].includes(role)){
        const trim=role==='battery'?lit:accent;
        for(const [x,width,tone] of [[du,.15-du,shade],[.15,.026,dark],[.176,.13,trim],
          [.306,.036,white],[.342,.36,shade],[.702,.045,trim],[.747,.253-du,shade]])
          panel(x,dv,width,1-2*dv,tone);
        for(const x of [.12,.45,.64,.8])lamp(x,.85,.024,.055,lit);
      }else if(k===2&&sign===1&&['spine','armour','deck','rib','bridge','battery'].includes(role)){
        panel(du,dv,1-2*du,.63-dv,trim);
        panel(du,.63,1-2*du,.17,accent);
        panel(du,.8,1-2*du,.2-dv,shade);
        for(let i=0;i<6;i++)lamp(.095+i*.145,.68,.072,.045,white);
      }else panel(du,dv,1-2*du,1-2*dv,shade);
      if((role==='drive'||role==='engine')&&k===2&&sign===1){
        jets.push({pos:[(max[0]+min[0])/2,(max[1]+min[1])/2,max[2]],size:Math.min(w,d),system:'engine'});
        // The nozzle rings are inlaid in the charged face of each drive.
        function at(i,r){
          return [min[0]+w*(.5+r*Math.cos(i*Math.PI/8)),min[1]+d*(.5+r*Math.sin(i*Math.PI/8)),max[2]];
        }
        for(let i=0;i<16;i++){
          const band=(r,R,col)=>light.quad([at(i,r),at(i,R),at(i+1,R),at(i+1,r)],col,1,1,system);
          band(0,.22,white);
          band(.22,.31,lit);
          if(i%4)band(.38,.43,lit);
        }
      }else if(role==='visor'&&k!==1){
        for(let i=0;i<12;i++){
          if(k===2)lamp(.036+i*.08,.38,.05,.27);
          else lamp(.38,.036+i*.08,.27,.05);
        }
      }else if(['reactor','sensor','shield'].includes(role)){
        for(let i=0;i<4;i++)lamp(.13,.15+.2*i,.74,.069,role==='reactor'?0xffbb4d:lit);
      }else if(role==='hangar'&&k===1&&sign===1){
        for(const x of [.26,.73]){
          lamp(.03,x,.94,.011);
          for(let i=0;i<32;i++)lamp(.038+.029*i,x-.028,.009,.064,i%4?white:0xffb725);
        }
        for(let i=0;i<45;i++)lamp(.02+.021*i,.49,.011,.02,white);
      }else if(role==='spine'&&k===0){
        for(let j=0;j<3;j++)for(let i=0;i<24;i++)
          if((i+j)%4)lamp(.61+j*.052,.046+i*.038,.021,.027,j===0?lit:white);
        lamp(.24,.09,.022,.82,lit);
      }else if(role==='barrel'&&k===0){
        lamp(.18,.29,.64,.42,0xffae45);
      }else if(role==='bay'||role==='stripe'&&k===2&&sign===-1){
        for(let i=0;i<5;i++)lamp(.12+i*.16,.18,.076,.64,role==='bay'?lit:white);
      }else if(role==='battery'&&k===0){
        lamp(.82,.063,.037,.87);
      }else if(role==='rib'&&k===2){
        lamp(.18,.65,.64,.04,lit);
      }
    }
  }
  return {metal:metal.finish(),light:light.finish(),jets};
}

// An instanced buffer is rewritten in place. A visual burst at capacity can
// drop a spark, never a projectile or a salvage record in the simulation.
function pool(scene,geometry,material,count){
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  const matrix=new T.Matrix4(),color=new T.Color(),scale=new V();
  function add(pos,q,x,y,z,c,intensity=1){
    if(mesh.count>=count)return;
    const n=mesh.count++;
    mesh.setMatrixAt(n,matrix.compose(pos,q,scale.set(x,y,z)));
    mesh.setColorAt(n,color.set(c).multiplyScalar(intensity));
  }
  return {
    add,reset(){mesh.count=0;},
    end(){
      mesh.visible=!!mesh.count;
      if(mesh.count)mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){mesh.dispose();geometry.dispose();material.dispose();mesh.removeFromParent();}
  };
}

function capital(scene,s,alloy,lamps){
  const skin=capitalSkin(HULLS[s.hull],s.side==='hostile');
  const group=new T.Group(),damaged=new Set();
  group.add(new T.Mesh(skin.metal.geometry,alloy),new T.Mesh(skin.light.geometry,lamps));
  scene.add(group);
  function damage(id){
    if(damaged.has(id))return;
    damaged.add(id);
    for(const section of [skin.metal,skin.light]){
      const attr=section.geometry.getAttribute('color');
      for(const i of section.modules.get(id)??[])attr.setXYZ(i,.086,.022,.012);
      attr.needsUpdate=true;
    }
  }
  return {group,damage,jets:skin.jets,dispose(){
    group.removeFromParent();
    skin.metal.geometry.dispose();skin.light.geometry.dispose();
  }};
}

export function createCapitalView(renderer,camera,glow){
  const scene=new T.Scene();
  scene.fog=new T.FogExp2(0x06112b,.000051);
  const sky=createSky(scene),sun=new T.DirectionalLight(0xffecd4,3.25),rim=new T.DirectionalLight(0x70c2ff,2.1);
  sun.position.set(-.58,.81,.33);rim.position.set(.63,.47,-.9);
  scene.add(sun,rim,new T.HemisphereLight(0xcbf0ff,0x614849,1.12));
  const alloy=new T.MeshPhongMaterial({map:plating(),vertexColors:true,shininess:32,specular:0x56657a});
  const lamps=new T.MeshBasicMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const actors=new Map();
  const lit=()=>new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const metal=pool(scene,new T.BoxGeometry(),new T.MeshPhongMaterial(),512);
  const signal=pool(scene,new T.BoxGeometry(),new T.MeshBasicMaterial(),512);
  const plume=pool(scene,new T.SphereGeometry(.5,8,6),lit(),256);
  const flash=pool(scene,new T.PlaneGeometry(),new T.MeshBasicMaterial({
    transparent:true,map:glow,blending:T.AdditiveBlending,depthWrite:false}),768);
  const bands=pool(scene,new T.TorusGeometry(1,.016,6,64),lit(),64);
  const pools=[metal,signal,plume,flash,bands];
  const spark=(p,diameter,c,bright=1)=>flash.add(p,camera.quaternion,diameter,diameter,1,c,bright);
  const position=(s,p)=>new V(...point(s,p));
  const bolt=(p,dir,length,width,c)=>{
    const mid=p.clone().addScaledVector(dir,-length/2);
    signal.add(mid,orient(dir),width,width,length,c);
    plume.add(mid,orient(dir),width*2.5,width*2.5,length,c,.32);
  };

  let terrain,planet,sector;
  function update(b,s,time,opts,hidden){
    let visual=actors.get(s);
    if(!visual){
      if(s.hull==='fighter'){
        visual=createShip(s.airframe??'kestrel');
        scene.add(visual.group);
      }else visual=capital(scene,s,alloy,lamps);
      actors.set(s,visual);
    }
    const node=visual.group;
    node.visible=!hidden;
    if(hidden)return;
    node.position.fromArray(s.pos);
    node.quaternion.fromArray(s.q);
    const q=node.quaternion;
    const hostile=s.side==='hostile';
    const color=hostile?0xff4927:0x53ddff;
    if(s.hull==='fighter'){
      visual.update(time,s.boosting,s.speed,opts.bloom,s.hp/s.maxHp);
      if(s!==b.player)spark(node.position,26,color);
      return;
    }
    for(const sys of Object.values(s.systems)){
      if(sys.hp>0)continue;
      visual.damage(sys.id);
      const pos=position(s,sys.pos);
      spark(pos,55+12*Math.cos(time*14),0xff662b,1.7);
      for(let i=0;i<5;i++){
        const phase=(time*1.6+i*.2)%1;
        const d=new V(Math.sin(i*37),Math.cos(i*27),.4).multiplyScalar(27*phase);
        spark(pos.clone().add(d),10*(1-phase),0xffb422);
      }
    }
    for(const t of s.turrets){
      if(!s.systems[t.id].hp)continue;
      const aim=new V(...t.dir).applyQuaternion(q);
      const pos=position(s,t.pos);
      const length=Math.min(8,Math.max(5,HULLS[s.hull].radius*.045));
      const frame=orient(aim);
      metal.add(pos.clone().addScaledVector(aim,-length*.65),frame,length*.72,length*.62,length*.77,0x394853);
      signal.add(pos,frame,length*.48,length*.18,.3,color);
      for(const side of [-1,1]){
        const centre=new V(length*.22*side,0,-length*.5).applyQuaternion(frame).add(pos);
        metal.add(centre,frame,length*.17,length*.17,length,0x1f2432);
        signal.add(centre.addScaledVector(aim,.5*length),frame,length*.2,length*.2,.24,color);
      }
    }
    const z=Z.clone().applyQuaternion(q);
    if(s.systems.engine?.hp>0)for(const jet of visual.jets){
      const p=position(s,jet.pos),d=jet.size;
      const l=d*(.8+s.speed*.005)*(1+.05*Math.sin(time*37));
      plume.add(p.clone().addScaledVector(z,.27*l),q,d*.74,d*.61,l,color,.66);
      if(opts.bloom)spark(p,d*3,color,1.45);
    }
    if(s.deflectUntil>b.tick){
      const r=HULLS[s.hull].radius;
      plume.add(node.position,q,r*1.6,r*1.25,r*2.15,color,.22);
    }
    const gate=HULLS[s.hull].gate;
    if(gate){
      const p=position(s,gate.pos),r=gate.radius;
      // Only the assigned opening can accept the pilot. Cut the lamp
      // count on the spare as well as changing its colour. A diversion
      // switches the lights on the same frame as the destination.
      const inactive=!hostile&&s!==b.home;
      const guidance=hostile||s.systems.launch?.hp===0?0xff3652:inactive?0xffad45:0x46f6c8;
      bands.add(p,q,r,r,r,guidance,inactive?.34:.93);
      for(let i=0;i<12;i+=inactive?3:1){
        const a=i*Math.PI/6;
        const marker=new V(Math.sin(a)*r,Math.cos(a)*r,0).applyQuaternion(q).add(p);
        spark(marker,r*(inactive?.12:.26),guidance,inactive?.65:1.3);
      }
    }
  }
  const deck=spectacleLayer(scene,renderer,glow,'fleet',sun,rim);
  function draw(b,opts,cockpit){
    opts=viewPreferences(opts);
    if(terrain?.worldId!==b.world||terrain?.seed!==b.seed){
      terrain=createWorld(b.seed,64000,b.world);
      planet=PLANETS[WORLDS[b.world].sky];
    }
    const time=opts.motion?b.tick/120:0,p=b.player;
    camera.position.fromArray(p.pos);
    camera.quaternion.fromArray(p.q);
    camera.fov=opts.fov??62;
    const size=CAPTAIN_ENVELOPES[p.airframe]?.radius??HULLS[p.hull].radius;
    const follow=(p.hull==='fighter'?3.45:2.76)*size*.61/Math.tan(camera.fov*Math.PI/360);
    const offset=new V(0,follow*(p.hull==='fighter'?.258:.209),follow).applyQuaternion(camera.quaternion);
    const chase=camera.position.clone().add(offset).toArray();
    const inside=cockpit||(b.assignment?.surface&&chase[1]<3)||b.ships.some(s=>s!==p&&live(s)&&segmentHit(s,p.pos,chase,1));
    if(!inside)camera.position.add(offset);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for(const batch of pools)batch.reset();
    for(const [s,visual] of actors)if(!live(s)||!b.ships.includes(s)){
      visual.dispose();actors.delete(s);
    }
    for(const s of b.ships)if(live(s))update(b,s,time,opts,s===p&&inside);
    for(const shot of b.shots){
      const at=new V(...shot.pos),v=new V(...shot.vel);
      const width=shot.weapon==='Torpedo'?3.8:shot.weapon==='Pulse'?.75:1.45;
      const length=v.length()*.018;
      bolt(at,v.normalize(),length,width,shot.color);
      spark(at,width*15,shot.color);
    }
    for(const e of b.effects){
      const age=(b.tick-e.start)/(e.until-e.start),p=new V(...e.pos);
      const radius=e.type==='hit'?42:e.type==='disabled'?95:255;
      spark(p,radius*(.4+age),e.color,(opts.flashes?2.7:.22)*(1-age));
      const r=radius*Math.max(.01,age*.54);
      bands.add(p,camera.quaternion,r,r,r,e.color,1-age);
      if(opts.particles&&e.type!=='hit')for(let j=0;j<9;j++){
        const dir=new V(Math.sin(57*j),Math.cos(37*j),Math.sin(21*j)).normalize();
        const q=orient(dir);
        signal.add(p.clone().addScaledVector(dir,r),q,1,1,11*(1-age),e.color);
      }
    }
    for(const w of b.wrecks){
      if(w.taken||w.claimed)continue;
      const p=new V(...w.pos);
      for(let i=0;i<16;i++){
        const a=time*.1+2.4*i;
        const q=new T.Quaternion().setFromEuler(new T.Euler(a,i,time*.32));
        const v=p.clone().add(new V(Math.sin(a),.45*Math.cos(a*4),Math.cos(a)).multiplyScalar(i*1.5));
        metal.add(v,q,2,4,8,i%3?0x647482:0xde8f32);
        if(!(i%3))spark(v,12,0xff9237);
      }
      bands.add(p,camera.quaternion,31,31,31,0xffbf39);
      spark(p,72,0xffad3d);
    }
    if(b.assignment){
      sector??=operationSector(scene,b.assignment,planet,{metal,signal,plume,spark});
      sector.draw(b.assignment,opts.reducedMotion?0:time,camera.position);
    }
    for(const batch of pools)batch.end();
    sky.update(camera,opts.quality,time,renderer,true,b.assignment?.surface?0:1,false,sector?.planet??planet,undefined,true,terrain);
    deck.draw(b,camera,opts,opts.motion?b.tick/120:0,actors);
  }
  function dispose(){
    deck.dispose();
    sector?.dispose();
    for(const visual of actors.values())visual.dispose();
    actors.clear();
    for(const batch of pools)batch.dispose();
    alloy.map.dispose();alloy.dispose();lamps.dispose();sky.dispose();
  }
  function stats(){
    const {memory,render}=renderer.info;
    return {...memory,actors:actors.size,...deck.stats()};
  }
  return {draw,event:deck.event,dispose,stats};
}
