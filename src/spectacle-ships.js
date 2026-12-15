// SPDX-License-Identifier: Apache-2.0
// Read model transforms after the original view has resolved chase clearance.
// These two batches have no colliders, system IDs, ownership or simulation tick.
import * as T from '../vendor/three/three.module.min.js';
import {HULLS} from './capital-hulls.js';
import {FRAMES,CAPTAIN_ENVELOPES} from './fleet-geometry.js';
import {industrialTraffic} from './industry-traffic.js';
import {presentation} from './presentation.js';
import {shipSheet,PLATE,CHEVRON,LOUVRE,DRIVE,BEARING,BREACH,COIL,WINDOWS,REGISTRY} from './spectacle-ships-atlas.js';

const plates=[0,384,768,1536],lights=[0,64,128,256],ranges=[0,16,26,38];
const sides=[-1,1],red=0xff3237,green=0x38ffc4,amber=0xffad37,ice=0x68deff;
const cornerX=[-1,1,1,-1],cornerY=[-1,-1,1,1],zero=new T.Vector3(),up=new T.Vector3(0,1,0);
const legacyDrives=[[1.97,0,5.97,.81]];
const port=sign=>sign<0?red:green;
const V=T.Vector3;

// One indexed mesh for all opaque markings. A second, instanced quad draws
// soft lamp coronas with a borrowed radial texture. No per-ship GPU objects.
function allocate(scene,glow){
  const geometry=new T.BufferGeometry(),indices=new Uint16Array(plates[3]*6);
  for(let i=0,n=0;i<indices.length;i+=6,n+=4)indices.set([n,n+1,n+2,n,n+2,n+3],i);
  geometry.setIndex(new T.BufferAttribute(indices,1));
  for(const [name,n] of [['position',3],['color',3],['uv',2]]){
    const attr=new T.BufferAttribute(new Float32Array(plates[3]*4*n),n);
    geometry.setAttribute(name,attr.setUsage(T.DynamicDrawUsage));
  }
  const map=shipSheet();
  const markings=new T.Mesh(geometry,new T.MeshBasicMaterial({
    map,side:T.DoubleSide,vertexColors:true,alphaTest:.5,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
  }));
  const lamps=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,map:glow
  }),lights[3]);
  lamps.instanceMatrix.setUsage(T.DynamicDrawUsage);
  lamps.setColorAt(0,new T.Color());
  lamps.instanceColor.setUsage(T.DynamicDrawUsage);
  markings.name='Hull inscriptions';
  lamps.name='Running lights';
  markings.renderOrder=2;
  for(const mesh of [markings,lamps]){
    mesh.visible=false;
    mesh.frustumCulled=false;
    mesh.raycast=()=>{};
    scene.add(mesh);
  }
  return {markings,lamps,geometry,map};
}

export function createShipDetail(scene,glow){
  let batch,profile,camera,time,tier=0,disposed=false;
  let count=0,actors=0,damaged=0,bearings=0;
  const frame=new T.Object3D(),tint=new T.Color(),at=new V(),size=new V(),course=new T.Matrix4();
  const matrix=new T.Matrix4(),velocity=new V(),frustum=new T.Frustum(),sphere=new T.Sphere();
  const finishes=new Map();
  let pass=0;
  // Keep the base alloy's engraved texture. A raking key light picks out
  // its existing fasteners, while the broad satin highlights remain cool.
  function finish(group,large){
    if(!group?.children)return;
    for(const child of group.children){
      const m=child.material;
      if(!m?.isMeshPhongMaterial||!m.vertexColors)continue;
      let base=finishes.get(m);
      if(!base){
        base={shine:m.shininess,rgb:m.specular.clone(),bump:m.bumpMap,scale:m.bumpScale};
        finishes.set(m,base);
      }
      base.pass=pass;
      m.shininess=(large?29:37)+tier*9;
      m.specular.setHex(large?0x778697:0x657891);
      const bump=tier>=2&&m.map?m.map:base.bump;
      if(m.bumpMap!==bump){m.bumpMap=bump;m.needsUpdate=true;}
      m.bumpScale=bump===base.bump?base.scale:large ? .12 : .029;
    }
  }
  function restore(){
    for(const [m,b] of finishes)if(b.pass!==pass){
      m.shininess=b.shine;
      m.specular.copy(b.rgb);
      if(m.bumpMap!==b.bump){m.bumpMap=b.bump;m.needsUpdate=true;}
      m.bumpScale=b.scale;
      finishes.delete(m);
    }
  }

  // axis 0 is a flank, 1 a deck and 2 the aft face. The deck's stencilled
  // arrow turns towards [sin(yaw),0,-cos(yaw)] with its admitted mount.
  function stamp(tile,x,y,z,w,h,axis=2,colour=0xffffff,yaw=0,gain=1){
    if(count>=plates[tier])return;
    const {position,color,uv}=batch.geometry.attributes;
    tint.setHex(colour).multiplyScalar(gain);
    const c=Math.cos(yaw),s=Math.sin(yaw),u0=(tile%4)*64+32,v0=(tile>>2)*64+32;
    for(let j=0;j<4;j++){
      const i=count*4+j;
      const a=cornerX[j]*w*.5,b=cornerY[j]*h*.5;
      const u=a*c+b*s,v=b*c-a*s;
      if(axis===1)at.set(x+u,y,z-v);
      else if(axis===0)at.set(x,y+v,z+u);
      else at.set(x+u,y+v,z);
      at.applyMatrix4(frame.matrix);
      position.setXYZ(i,at.x,at.y,at.z);
      color.setXYZ(i,tint.r,tint.g,tint.b);
      uv.setXY(i,(u0+31.5*cornerX[j])/256,(v0+31.5*cornerY[j])/256);
    }
    count++;
  }
  function lamp(x,y,z,d,colour,gain=1){
    const {lamps}=batch;
    if(!profile.lights||!profile.engineGlow||!glow||lamps.count>=lights[tier])return;
    at.set(x,y,z).applyMatrix4(frame.matrix);
    d*=frame.scale.x;
    matrix.compose(at,camera.quaternion,size.set(d,d,1));
    lamps.setMatrixAt(lamps.count,matrix);
    lamps.setColorAt(lamps.count++,tint.setHex(colour).multiplyScalar(gain));
  }
  function nav(side,x,y,z,d){
    const gain=profile.flashes ? .84+.16*Math.cos(time*3.3) : .84;
    lamp(x,y,z,d,port(side),gain);
  }
  function drive(x,y,z,w,h,health,boost,hot=ice){
    if(health<=0||!profile.lights)return;
    const gain=(boost?1.42:1)*(.63+.37*health);
    stamp(DRIVE,x,y,z,w,h,2,health<.5?0xffaf72:0xffffff,0,gain);
    lamp(x,y,z,Math.min(w,h)*1.66,health<.5?amber:hot,.54*gain);
  }
  function fighter(id,health,boost,fine){
    const config=FRAMES[id];
    for(const side of sides){
      for(const [offset,,z,r] of config?.engines??legacyDrives){
        const x=side*offset;
        drive(x,0,z,r*1.38,r*1.38,health,boost);
        if(health<.56){
          stamp(BREACH,x,0,z,1.32*r,1.32*r,2);
          damaged++;
        }
      }
      if(config){
        for(const wing of config.wings){
          const [x,z,Z,y,Y]=wing[wing.length-1];
          nav(side,x*side,(y+Y)*.5,(z+Z)*.5,1.61);
          if(profile.lights)stamp(PLATE,x*side,(y+Y)*.5,(z+Z)*.5,(Z-z)*.72,(y-Y)*.49,0,port(side));
        }
        if(fine&&config.crates)for(const [z] of config.crates){
          stamp(CHEVRON,side*3.42,1.57,z+1.84,1.68,.24,1,amber);
          stamp(LOUVRE,side*3.42,1.57,z+2.39,1.65,.27,1);
        }
        if(config.cutter){
          const [x,z,,r]=config.cutter;
          lamp(side*x,0,z,r*3.4,amber);
        }
      }else{
        const sweep=id==='swift'?7.28-3.6:0;
        const x=side*(7.28-.25*sweep),y=.36-.118*7.28+.03*sweep,z=4.68-.2*sweep;
        if(profile.lights)stamp(PLATE,x,y,z,.78,.12,0,port(side));
        nav(side,x,y,z,1.66);
      }
    }
  }
  function capital(s,h,fine){
    const hostile=s.side==='hostile',registry=REGISTRY[s.hull],accent=hostile?0xff6746:h.paint;
    for(const {min,max,role,system} of h.boxes){
      const w=max[0]-min[0],a=max[1]-min[1],d=max[2]-min[2];
      const x=min[0]+w/2,y=min[1]+a/2,z=min[2]+d/2;
      const side=x<0?-1:1,flank=side<0?min[0]:max[0],top=y<0?min[1]:max[1];
      const module=s.systems?.[role==='drive'?'engine':system];
      const health=module?module.hp/module.max:1;
      if(role==='engine'||role==='drive'){
        drive(x,y,max[2],w*.87,a*.87,health,s.boosting,hostile?red:ice);
      }
      if(health<1){
        damaged++;
        const scar=.22+.72*(1-health);
        stamp(BREACH,x,top,z,w*scar,d*scar,1);
        stamp(BREACH,x,y,max[2],w*scar,a*scar);
        if(fine)for(const sign of sides)stamp(BREACH,x+sign*.5*w,y,z,d*scar,a*scar,0);
        if(health<=0)continue;
      }
      switch(role){
        case 'reactor':
        case 'shield':{
          if(!profile.lights)break;
          const c=role==='reactor'?amber:ice;
          const gain=health*(profile.flashes ? .85+.12*Math.sin(time*2) : .85);
          stamp(COIL,x,top,z,.82*w,.79*d,1,c,0,gain);
          for(const sign of sides){
            stamp(COIL,x+sign*w*.5,y,z,.8*d,.76*a,0,c,0,gain);
            lamp(x+sign*w*.5,y,z,2*a,c,gain*.58);
          }
          break;
        }
        case 'turret':{
          const mount=s.turrets?.find(t=>t.id===system);
          if(mount){
            const span=Math.min(w,d)*.7;
            stamp(BEARING,x,top,z,span,span,1,0xffffff,mount.yaw);
            bearings++;
          }else stamp(LOUVRE,x,top,z,w*.67,d*.67,1);
          break;
        }
        case 'battery':
        case 'spine':
          if(role==='battery')nav(side,x,max[1],max[2],w*1.62);
          stamp(registry,x,y-a*.14,max[2],Math.min(w*.72,a*.56),a*.36);
          if(!fine)break;
          for(const dir of sides){
            const X=x+dir*.5*w;
            stamp(registry,X,y-a*.18,z-d*.27,-dir*Math.min(d*.31,a*.44),a*.29,0);
            stamp(LOUVRE,X,y-a*.18,z+d*.28,d*.21,a*.31,0);
          }
          stamp(CHEVRON,x,max[1],z-.36*d,.51*w,.048*d,1,accent);
          break;
        case 'bridge':
          if(profile.lights){
            stamp(WINDOWS,x,y,max[2],.87*w,.76*a);
            for(const sign of sides)stamp(WINDOWS,x+sign*w*.5,y,z,.83*d,.58*a,0);
          }
          break;
        case 'visor':
          if(s.hull!=='berth')for(const sign of sides)nav(sign,x+sign*w*.5,y,max[2],a*2.3);
          break;
        case 'freight':
        case 'cargo':
          stamp(CHEVRON,flank,y+.23*a,z,.83*d,.1*a,0,amber);
          if(fine)stamp(LOUVRE,flank,y-.1*a,z,.83*d,.41*a,0);
          if(y>0&&tier===3)stamp(LOUVRE,x,top,z,.76*w,.72*d,1);
          break;
        case 'girder':
        case 'rib':
        case 'armour':
        case 'deck':
          if(s.hull==='berth'){
            stamp(CHEVRON,x,y,min[2],-.8*w,.24*a,2,amber);
            stamp(CHEVRON,x,y,max[2],.8*w,.24*a,2,amber);
          }
          if(!fine)break;
          stamp(LOUVRE,x,max[1],z+.11*d,.26*w,.26*d,1);
          stamp(registry,x,max[1],z-.24*d,Math.min(.35*w,.31*d),Math.min(.28*w,.26*d),1);
          if(tier===3&&x!==0){
            stamp(CHEVRON,flank,y+.24*a,z,d*.86,a*.058,0,accent);
            if(profile.lights)stamp(WINDOWS,flank,y-.1*a,z,d*.82,a*.27,0);
          }
          break;
        case 'vent':
        case 'turbine':
          if(fine)stamp(LOUVRE,x,max[1],z,w*.71,d*.79,1);
          break;
      }
    }
  }
  function inView(radius){
    sphere.center.copy(frame.position);
    sphere.radius=radius;
    return frustum.intersectsSphere(sphere)&&frame.position.distanceToSquared(camera.position)<(radius*ranges[tier])**2;
  }
  function drawShip(s,visual,surface=false){
    const group=visual?.group;
    if(!s||s.retired||s.hp<=0||group?.visible===false)return;
    if(group){
      frame.position.copy(group.position);
      frame.quaternion.copy(group.quaternion);
    }else{
      if(!s.pos)return;
      frame.position.fromArray(s.pos);
      frame.quaternion.fromArray(s.q??[0,0,0,1]);
      if(camera.position.equals(frame.position))return;
    }
    const id=surface?(s.menu?'kestrel':s.career?.hull):s.airframe??s.hull;
    const heavy=!surface&&s.hull!=='fighter'&&HULLS[s.hull];
    const radius=heavy?.radius??CAPTAIN_ENVELOPES[id]?.radius??9.3;
    if(!inView(radius))return;
    frame.scale.setScalar(1);
    frame.updateMatrix();
    actors++;
    finish(group,heavy);
    const fine=tier>=2&&frame.position.distanceToSquared(camera.position)<(radius*(tier===3?18:11))**2;
    if(heavy)capital(s,heavy,fine);
    else{
      const health=surface&&s.career&&s.combat?.maxHull?s.combat.hull/s.combat.maxHull:
        s.maxHp?s.hp/s.maxHp:1;
      fighter(id,health,s.boosting,fine);
    }
  }
  function commercial(g){
    if(g.career&&g.prospect&&g.captain?.industry)for(const row of industrialTraffic(g)){
      frame.position.fromArray(row.pos);
      const tug=row.role==='assay';
      if(!inView(tug?13:24)||Math.hypot(row.pos[0]-g.pos[0],row.pos[1]-g.pos[1],row.pos[2]-g.pos[2])>4600)continue;
      frame.lookAt(...row.target);
      if(tug)frame.rotateZ(row.phase*.46);
      frame.scale.setScalar(tug?.52:1);
      frame.updateMatrix();
      for(const sign of sides){
        nav(-sign,sign*11,0,-11,7);
        drive(sign*8,0,-14,3.6,3.6,1,false);
        stamp(CHEVRON,sign*8,3,0,4,16,1,amber);
      }
    }
    for(const t of g.combat?.freighters??[]){
      if(!t.air||t.hp!==undefined||t.kind!=='cargo'||['research','explorer','salvage'].includes(t.service))continue;
      frame.position.fromArray(t.pos);
      if(!inView(t.radius))continue;
      frame.quaternion.setFromRotationMatrix(course.lookAt(zero,velocity.fromArray(t.vel),up));
      frame.scale.setScalar(t.radius/100);
      frame.updateMatrix();
      for(const sign of sides){
        nav(sign,sign*38,4,40,36);
        drive(sign*17,0,79,20,20,1,false);
        for(let i=0;i<3;i++)stamp(CHEVRON,sign*24,17,-26+i*28,14,4,1,amber);
      }
    }
  }

  function reset(){
    pass++;
    restore();
    tier=count=actors=damaged=bearings=0;
    if(!batch)return;
    batch.geometry.setDrawRange(0,0);
    batch.markings.visible=batch.lamps.visible=false;
    batch.lamps.count=0;
  }
  function draw(g,view,opts,kind,seconds,models){
    if(disposed)return;
    profile=presentation(opts);
    if(!profile.detail){reset();return;}
    batch??=allocate(scene,glow);
    pass++;
    tier=profile.level;
    camera=view;
    time=profile.motion?seconds:0;
    count=actors=damaged=bearings=0;
    const {markings,geometry,lamps}=batch;
    lamps.count=0;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(kind==='surface'){
      drawShip(g,models,true);
      if(!g.menu)commercial(g);
    }else if(kind==='jump'){
      drawShip(g.player,models?.get?.('pilot'));
      if(g.phase!=='transit'){
        drawShip(g.convoy,models?.get?.('convoy'));
        drawShip(g.raider,models?.get?.('raider'));
      }
    }else{
      drawShip(g.player,models?.get?.(g.player));
      for(const s of g.ships??[])if(s!==g.player)drawShip(s,models?.get?.(s));
    }
    restore();
    geometry.setDrawRange(0,count*6);
    markings.visible=count>0;
    lamps.visible=lamps.count>0;
    if(markings.visible)for(const attr of Object.values(geometry.attributes)){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,count*4*attr.itemSize);
      attr.needsUpdate=true;
    }
    if(lamps.visible)for(const attr of [lamps.instanceMatrix,lamps.instanceColor]){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,lamps.count*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  function dispose(){
    if(disposed)return;
    reset();
    disposed=true;
    if(!batch)return;
    for(const mesh of [batch.markings,batch.lamps]){
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    batch.lamps.dispose();
    batch.map.dispose();
    batch=null;
  }
  function stats(){
    return {actors,damaged,bearings,plates:count,plateLimit:plates[tier],
      lamps:batch?.lamps.count??0,lampLimit:lights[tier],materials:finishes.size,
      calls:Number(count>0)+Number(batch?.lamps.visible??false)};
  }
  return {draw,reset,dispose,stats};
}
