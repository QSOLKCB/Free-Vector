// SPDX-License-Identifier: Apache-2.0
import * as T from '../vendor/three/three.module.min.js';
import {presentation} from './presentation.js';
import {environmentSky} from './spectacle-environment-sky.js';
import {limbSine} from './orbit-sky.js';
import {PLANETS,SKY_STYLE} from './planets.js';
import {WORLDS} from './worlds.js';

// Indexed by SKY_STYLE. The wind here only advects the cosmetic motes.
const climates=[
  // shadow, mote colour, east drift, vertical drift, streak, storm, sunlight, night
  [0x644561,0xffc081,12,-1,1,.15,1,0],
  [0x27508e,0xd2f8ff,4,-8,1.4,.31,.46,.52],
  [0x472960,0xffcce4,-5,2,1,.16,.65,.08],
  [0x86374c,0xffad54,26,-3,.65,.27,0,0],
  [0x0b415b,0x9ef2ff,8,-38,8,.71,.6,.05],
  [0x461938,0xff7431,5,14,2,.53,0,.04],
  [0x131e47,0x7bdeff,-3,1,1,.09,0,1]
];
const regions={
  reach:[0,0x58c7ff,0x7434b0],
  lyra:[1,0xffb054,0xb34d8a],
  veil:[2,0xcb86ff,0x187a99]
};
const limits=[0,80,176,304];
const {smoothstep,euclideanModulo}=T.MathUtils;

// Vary ore seams and inclusions without displacing the qualified hull.
export function rockSurface(geometry){
  const p=geometry.getAttribute('position');
  const colour=new T.Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const seam=Math.sin(x*7.3+y*9.8+z*3.1);
    const ash=.69+.28*Math.cos(29*x-12*y+37*z);
    const copper=smoothstep(seam,.63,.99);
    colour.setXYZ(i,ash+.42*copper,ash+.06*copper,ash*(1-.39*copper));
  }
  geometry.setAttribute('color',colour);
  return geometry;
}

export function createEnvironment(scene,glow){
  const sky=environmentSky(scene),u=sky.u;
  const batch=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,map:glow??null
  }),limits[3]);
  batch.name='Spectacle / work lights and drift';
  batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.setColorAt(0,new T.Color());
  batch.instanceColor.setUsage(T.DynamicDrawUsage);
  scene.add(batch);
  const matrix=new T.Matrix4(),size=new T.Vector3(),at=new T.Vector3(),v=new T.Vector3();
  const colour=new T.Color(),q=new T.Quaternion();
  let disposed=false,capacity=0,particles=0,profile=null,entry=0,lamps=0;
  function reset(){
    batch.visible=false;
    batch.count=particles=capacity=entry=lamps=0;
    profile=null;
    sky.clear();
  }
  reset();

  function light(camera,x,y,z,w,h,tint,energy,extent=.14){
    if(batch.count>=capacity||energy<=.0001)return;
    at.set(x,y,z);
    const distance=at.distanceTo(camera.position);
    if(distance<2)return;
    const scale=Math.min(1,distance*extent/Math.max(w,h));
    matrix.compose(at,camera.quaternion,size.set(w*scale,h*scale,1));
    batch.setMatrixAt(batch.count,matrix);
    batch.setColorAt(batch.count++,colour.setHex(tint).multiplyScalar(energy));
  }

  function worksite(camera,under,t){
    const {near,facilities,hazards}=under;
    const pulse=.66+.18*Math.sin(t*3);
    for(const b of hazards??[]){
      if(b.facility!==near)continue;
      const {min:a,max:b1}=b;
      for(const x of [a[0]+4,b1[0]-4]){
        const y=b.sign===1?a[1]+4:b1[1]-4;
        for(const z of [a[2]-1,b1[2]+1]){
          light(camera,x,y,z,54,44,0xff6724,pulse);
          light(camera,x,y,z,12,12,0xffed88,1);
        }
      }
    }
    // Paired overhead lamps follow real void spans. Leave the centre open.
    for(const {min:a,max:b} of facilities?.[near]?.voids??[]){
      const x=(a[0]+b[0])*.5,y=b[1]-6,z=(a[2]+b[2])*.5;
      if(at.set(x,y,z).distanceToSquared(camera.position)>1600**2)continue;
      const alongX=b[0]-a[0]>b[2]-a[2];
      for(const side of [-1,1]){
        const xx=alongX?x:x+side*(b[0]-a[0])*.39;
        const zz=alongX?z+side*(b[2]-a[2])*.39:z;
        const hue=side===1?0xffb552:0x6ddfff;
        light(camera,xx,y,zz,38,10,hue,1);
        light(camera,xx,y-16,zz,106,174,hue,.13);
      }
    }
  }

  function port(camera,station,t){
    for(const {min:a,max:b,role} of station?.boxes??[]){
      if(!['mast','habitat','gantry','array','fin'].includes(role))continue;
      const y=b[1]+2,z=(a[2]+b[2])*.5;
      const dist=at.set((a[0]+b[0])*.5,y,z).distanceTo(camera.position);
      if(dist>18000)continue;
      const r=20+dist*.012;
      for(const x of [a[0],b[0]]){
        light(camera,x,y,z,r,r,role==='mast'?0xff6c35:0x55dbff,.53+.22*Math.cos(t*2));
        light(camera,x,y,z,r*.6,r*.23,0xffe4bf,.88);
      }
    }
  }

  function traffic(camera,contact,t){
    if(!contact?.pos||contact.hp<=0||contact.arrived)return;
    const [x,y,z]=contact.pos;
    const d=at.set(x,y,z).distanceTo(camera.position);
    if(d<170||d>5800)return;
    const s=14+.015*d;
    light(camera,x,y,z,s,s,0xffbf61,.34+.17*Math.sin(t*2));
  }

  function drift(camera,t,climate,indoor,storm,density){
    const count=Math.floor((capacity-batch.count)*density);
    const span=indoor?54:116;
    const wrap=x=>euclideanModulo(x+span,2*span)-span;
    const {x,y,z}=camera.position;
    const [,tone,wind,fall,streak]=climate;
    for(let i=0;i<count;i++){
      // A fixed periodic lattice in scene coordinates. Advect by absolute
      // presentation time so discarded frames leave no simulation residue.
      const a=wrap(span*1.41421356*i+(indoor?.37:wind)*t-x);
      const b=wrap(span*1.61803399*i+(indoor?.53:fall)*t-y);
      const c=wrap(span*1.73205081*i+(indoor?-.2:3)*t-z);
      const edge=1-smoothstep(Math.max(Math.abs(a),Math.abs(b),Math.abs(c))/span,.72,1);
      const width=(.62+.27*(i%4))*(indoor?.45:1);
      const energy=(indoor?.2:.14+storm*.14)*edge;
      light(camera,x+a,y+b,z+c,width,width*(indoor?1:streak),indoor?0xffdf98:tone,energy);
    }
  }

  function draw(g,camera,opts,kind,time=0){
    reset();
    const p=presentation(opts);
    if(disposed||!p.effects||!p.level)return;
    const jump=kind==='jump',fleet=kind==='fleet',inside=g.under?.inside;
    const space=jump||fleet&&!g.assignment?.surface;
    const transit=jump&&g.phase==='transit';
    if(transit&&!p.motion)return;
    capacity=limits[p.level];
    const planet=PLANETS[g.career?.planet]??PLANETS[WORLDS[g.worldId??g.world]?.sky]??PLANETS.pad;
    const field=SKY_STYLE[planet.style],climate=climates[field];
    const [shade,,,,,weather,day,night]=climate;
    const region=regions[g.system??g.assignment?.system]??regions.reach;
    const t=p.motion?time:0,y=camera.position.y;
    const upper=space?1:smoothstep(y,4500,13200);
    const storm=g.showcase==='storm'?1:weather;
    profile=inside?'underground':space?g.system??g.assignment?.system??'reach':planet.name;
    if(!inside&&(p.weather||space||upper===1)){
      u.t.value=t;
      u.field.value=field;
      u.high.value=+(p.level>=2);
      u.fade.value=[0,.65,.87,1][p.level];
      u.upper.value=upper;
      u.limb.value=limbSine(y,g.orbit?.station||space?smoothstep(y,10000,15500):0);
      u.storm.value=storm;
      u.arc.value=p.flashes&&p.motion?storm*Math.max(0,Math.cos(t*.62))**24:0;
      u.sunrise.value=+(g.showcase==='sunrise');
      u.night.value=night;
      u.day.value=day;
      u.systemId.value=jump?region[0]:-1;
      u.fold.value=transit?.34+.59*Math.sin(Math.PI*(g.tick-g.transitTick)/g.transitDuration):0;
      u.shade.value.setHex(shade).convertLinearToSRGB();
      u.dawn.value.set(planet.horizon).convertLinearToSRGB();
      u.vein.value.set(planet.accent).convertLinearToSRGB();
      u.cloud.value.setHex(region[1]).convertLinearToSRGB();
      u.deep.value.setHex(region[2]).convertLinearToSRGB();
      sky.show();
    }
    if(transit)return;
    if(jump){
      const gate=g.phase==='arrival'?g.exit:g.gate;
      if(gate){
        const distance=at.fromArray(gate.pos).distanceTo(camera.position);
        const charge=.22+.64*(1-smoothstep(distance,gate.radius,4200));
        sky.aperture(gate,charge,t,region[1]);
      }
    }
    if(p.lights){
      if(inside)worksite(camera,g.under,t);
      else{
        traffic(camera,g.convoy,t);
        for(const ship of g.combat?.freighters??[])traffic(camera,ship,t);
        for(const ally of g.combat?.allies??[])if(ally.service)traffic(camera,ally,t);
        if(y>8500){
          port(camera,g.orbit?.station,t);
          for(const station of g.network?.stations??[])port(camera,station,t);
        }
      }
    }
    lamps=batch.count;
    if(p.weather&&p.motion&&!space&&!inside&&g.q&&g.speed>240&&upper>0&&upper<1){
      const down=-v.set(0,0,-1).applyQuaternion(q.fromArray(g.q)).y;
      entry=smoothstep(down,.06,.43)*smoothstep(g.speed,240,370)*4*upper*(1-upper);
      for(const side of [-1,1]){
        const rim=12*camera.aspect*Math.tan(camera.fov*Math.PI/360);
        v.set(rim*side,0,-12).applyQuaternion(camera.quaternion).add(camera.position);
        light(camera,v.x,v.y,v.z,rim*.68,28,0xff692e,.32*entry,2.5);
      }
    }
    const before=batch.count;
    if(p.particles&&p.weather&&!space&&(inside||upper<1)){
      drift(camera,t,climate,inside,storm,inside?1:(1-upper)*(.52+.48*storm));
    }
    particles=batch.count-before;
    batch.visible=batch.count>0;
    if(batch.visible){
      batch.instanceColor.needsUpdate=batch.instanceMatrix.needsUpdate=true;
    }
  }

  function stats(){
    return {...sky.stats(),profile,particles,entry,lights:lamps,
      instances:batch.count,capacity,textures:disposed?0:1,textureBytes:disposed?0:65536,
      geometries:disposed?0:3};
  }
  function dispose(){
    if(disposed)return;
    reset();
    disposed=true;
    batch.removeFromParent();
    batch.dispose();
    batch.geometry.dispose();
    batch.material.dispose();
    sky.dispose();
  }
  return {draw,reset,stats,dispose};
}
