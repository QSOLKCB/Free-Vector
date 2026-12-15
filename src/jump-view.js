// SPDX-License-Identifier: Apache-2.0
// A local passage is a separate scene. The planets and distant lights are a
// directional backdrop and never participate in queries in patch metres.
import {rockSurface} from './spectacle-environment.js';
import {spectacleLayer} from './spectacle-layer.js';
import {viewPreferences} from './presentation.js';
import * as T from '../vendor/three/three.module.min.js';
import {SYSTEMS} from './stellar.js';
import {createShip} from './ship.js';
import {capitalSkin} from './capital-view.js';
import {HULLS} from './capital-hulls.js';
import {rimHit} from './jump-verify.js';

const V=T.Vector3,Q=T.Quaternion,TAU=2*Math.PI;
const front=new V(0,0,1);
const pos=p=>new V().fromArray(p);
const orient=normal=>new Q().setFromUnitVectors(front,pos(normal));
const ink=0x1b2033,iron=0x566581,porcelain=0xe1edf7,gold=0xffaf46;
const corona=0x93d9ff,violet=0xb977ff,mint=0x4affc7;
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);

function backdrop(scene){
  // A tile of seeded noise feeds the nebulae, planetary features and transit
  // wake. Keep stellar samples steady under roll and at wide fields of view.
  const bytes=new Uint8Array(256*256);
  let state=78479;
  for(let i=0;i<bytes.length;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    bytes[i]=state>>>24;
  }
  const noise=new T.DataTexture(bytes,256,256,T.RedFormat);
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true;
  const uniforms={
    grid:{value:noise},dye:{value:new T.Color()},hue:{value:new T.Color()},
    system:{value:0},fold:{value:0},time:{value:0}
  };
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      varying vec2 screen;
      void main(){
        screen=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        ray=(vec4(screen,-1.,0.)*viewMatrix).xyz;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      varying vec2 screen;
      varying vec3 ray;
      uniform sampler2D grid;
      uniform vec3 dye,hue;
      uniform float system,fold,time;
      float n(vec2 p){return texture2D(grid,p).r;}
      float dust(vec2 p){
        return n(p)*.46+n(-p.yx*2.4)*.28+n(p*5.)*.16+n(-p.yx*11.)*.1;
      }
      float stars(vec2 v){
        vec2 cell=floor(v);
        float k=n((cell+.5)/256.);
        vec2 d=fract(v)-.5;
        return smoothstep(.93,.998,k)*max(0.,1.-length(d)*5.);
      }
      vec3 body(vec3 col,vec3 v,vec3 axis,float r,vec3 day,vec3 light){
        float t=dot(v,axis);
        if(t<=0.)return col;
        vec3 lateral=v-axis*t;
        float d=length(lateral)/r;
        if(d>1.23)return col;
        float falloff=max(0.,1.-abs(d-1.)*4.35);
        vec3 lit=mix(day,vec3(.8,.94,1.),.58);
        float sun=clamp(dot(lateral/r,light)+.23,0.,1.);
        if(d>1.)return col+lit*(.03+.5*sun)*pow(falloff,7.);
        vec3 normal=lateral/r-axis*sqrt(max(0.,1.-d*d));
        vec2 uv=normal.xy*.055+normal.z*.026+system*.1;
        float shape=dust(uv);
        float cloud=dust(uv*2.+.26);
        float belts=.5+.5*sin(70.*normal.y+shape*6.+normal.x*11.);
        float l=max(0.,dot(light,normal));
        vec3 terrain=mix(day*.37,day,smoothstep(.39,.49,shape));
        if(system>1.5)terrain=mix(day*.55,lit,belts*.55+shape*.31);
        vec3 clouds=mix(terrain,lit,smoothstep(.47,.72,cloud)*.82);
        vec3 dark=vec3(.012,.023,.065)+day*.045*shape;
        float limb=pow(d,13.);
        return dark+clouds*sqrt(l)+lit*(sun+.13)*(.47*limb+.44*pow(d,130.));
      }
      void main(){
        vec3 v=normalize(ray);
        vec2 uv=v.xy+v.z*vec2(.39,.16)+system*.23;
        float neb=dust(uv*.024);
        float band=abs(v.y-v.x*.32+.31*(neb-.5)-.14);
        float glow=max(0.,1.-band*1.77);
        vec3 col=vec3(.013,.021,.063)+mix(hue,dye,neb)*(.14+.64*glow*glow)*neb*neb;
        col+=vec3(.14,.12,.24)*smoothstep(.48,.75,neb)*glow;
        float star=stars(uv*89.)+stars(uv.yx*157.+71.)*.7;
        col+=mix(vec3(.75,.85,1.),vec3(1.,.86,.7),neb)*star;
        vec3 light=normalize(vec3(.49,.32,.87));
        float d=length(v-light);
        col+=vec3(1.,.78,.57)*(.16/(.27+d*14.)+2./(1.+13000.*d*d));
        col=body(col,v,normalize(vec3(-.72,-.58,-1.)),.5,dye,light);
        col=body(col,v,normalize(vec3(-.86,.48,1.)),.32,hue,light);
        col=body(col,v,normalize(vec3(.64,.31,-1.)),.07,hue,light);
        if(fold<0.){
          // A quiet, static veil replaces the entire radial tunnel.
          float glow=1./(1.+dot(screen,screen)*4.);
          col=col*.44+vec3(.12,.15,.34)*glow;
        }else if(fold>0.){
          float radius=length(screen);
          float angle=atan(screen.y,screen.x);
          float w=log(radius+.025);
          vec2 p=vec2(angle*.49,w*.044-time*.31);
          float filament=n(p)*n(p*vec2(2.,.53));
          float wave=.5+.5*cos(w*12.-time*18.+angle*3.);
          vec3 colour=mix(vec3(.29,.12,.72),vec3(.18,.8,1.),.5+.5*sin(angle*3.+w));
          vec3 path=colour*(filament*.92+wave*.19)+vec3(.06,.032,.18);
          col=path+vec3(.29,.47,.63)/(1.+radius*24.);
        }
        gl_FragColor=vec4(col,1.);
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);
  mesh.frustumCulled=false;mesh.renderOrder=-1000;
  scene.add(mesh);
  return function update(b,time,fold){
    const k={reach:0,lyra:1,veil:2}[b.system];
    uniforms.system.value=k;
    uniforms.dye.value.set([0x4370bf,0x3cc3af,0xe37735][k]).convertLinearToSRGB();
    uniforms.hue.value.set([0xe97a48,0x8873f4,0x9533ba][k]).convertLinearToSRGB();
    uniforms.time.value=time;uniforms.fold.value=fold;
  };
}

// Place the same brass, panel and light modules in the two local frames.
// Batches are rebuilt in place. The scene never keeps the previous system.
function batch(scene,geometry,material,count){
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;scene.add(mesh);
  const matrix=new T.Matrix4(),colour=new T.Color(),size=new V();
  return {
    mesh,
    add(p,q,x,y,z,c,k=1){
      if(mesh.count>=count)return;
      const i=mesh.count++;
      mesh.setMatrixAt(i,matrix.compose(p,q,size.set(x,y,z)));
      mesh.setColorAt(i,colour.set(c).multiplyScalar(k));
    },
    finish(){
      mesh.visible=!!mesh.count;
      if(!mesh.count)return;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  };
}

// The casting occupies the collision annulus. Its two open ends remain
// visible in both directions. Lamp bars are inset into each face.
function casting(){
  const data=[],index=[];
  for(let i=0;i<96;i++){
    const start=TAU*i/96,end=TAU*(i+1)/96;
    for(const [r,z] of [[0,-35],[75,-35],[75,35],[0,35]]){
      for(const a of [start,end])data.push(Math.cos(a),Math.sin(a),z,r);
    }
    for(let k=0;k<4;k++){
      const a=i*8+k*2,b=i*8+(k+1)%4*2;
      index.push(a,b,a+1,b,b+1,a+1);
    }
  }
  return radius=>{
    const xyz=[];
    for(let i=0;i<data.length;i+=4){
      const r=radius+data[i+3];
      xyz.push(data[i]*r,data[i+1]*r,data[i+2]);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setIndex(index);g.computeVertexNormals();
    return g;
  };
}

function lens(){
  return new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
    uniforms:{time:{value:0},charge:{value:0}},
    vertexShader:`
      varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 p;
      uniform float time,charge;
      void main(){
        float r=length(p),a=atan(p.y,p.x);
        float petals=cos(6.*a-3.*time+r*4.);
        float ink=cos(48.*r-4.*time+petals*4.);
        float eddy=max(0.,1.-abs(.69-r+petals*.11)*6.);
        vec3 colour=mix(vec3(.25,.03,.8),vec3(.075,.74,1.),.5+.5*ink);
        float light=pow(r,5.)*(.34+ink*.2)+eddy*eddy*.19+pow(r,47.);
        gl_FragColor=vec4(colour,light*charge);
      }
    `
  });
}

function vessel(scene,hull){
  if(!HULLS[hull]||hull==='fighter'){
    const ship=createShip(hull==='fighter'?'kestrel':hull);
    scene.add(ship.group);
    return ship;
  }
  const skin=capitalSkin(HULLS[hull]);
  const group=new T.Group();
  scene.add(group);
  group.add(new T.Mesh(skin.metal.geometry,new T.MeshPhongMaterial({vertexColors:true,shininess:27})),
    new T.Mesh(skin.light.geometry,new T.MeshBasicMaterial({
      vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    })));
  return {group,jets:skin.jets};
}

// Test the chase arm as well as the pilot. When the camera would pass
// through a rock or an aperture casing, switch to a clear cockpit view.
export function jumpCameraBlocked(system,a,z){
  const arm=z.clone().sub(a),len=arm.lengthSq();
  for(const rock of system.rocks){
    const p=pos(rock.pos).sub(a);
    const t=T.MathUtils.clamp(p.dot(arm)/(len||1),0,1);
    if(p.addScaledVector(arm,-t).length()<rock.radius+2)return true;
  }
  const from=a.toArray(),to=z.toArray();
  return [system.station,...system.gates].some(g=>rimHit(g,from,to,2));
}

export function createJumpView(renderer,camera,glow){
  const scene=new T.Scene(),sky=backdrop(scene),hulls=new Map();
  const key=new T.DirectionalLight(0xffecd6,3.1),fill=new T.DirectionalLight(0x8dadff,2.14);
  key.position.set(.52,.75,.8);fill.position.set(-.43,.19,-.77);
  scene.add(key,fill,new T.HemisphereLight(0xb9dfff,0x7663ad,1.2));
  const pools=[];
  function batchFor(geometry,material,max){
    const pool=batch(scene,geometry,material,max);
    pools.push(pool);return pool.add;
  }
  const paint=()=>new T.MeshPhongMaterial({shininess:18,specular:0x414264});
  const plate=batchFor(new T.BoxGeometry(),paint(),1024);
  const bar=batchFor(new T.BoxGeometry(),new T.MeshBasicMaterial(),1024);
  const glint=batchFor(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    transparent:true,map:glow,blending:T.AdditiveBlending,depthWrite:false
  }),320);
  const rock=batchFor(rockSurface(new T.IcosahedronGeometry(1,1)),
    new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:8}),128);
  const guide=batchFor(new T.TorusGeometry(1,.017,4,64),new T.MeshBasicMaterial(),64);
  const light=(p,r,c,k=1)=>glint(p,camera.quaternion,r,r,1,c,k);
  const shell=casting(),rings=[];
  let system=null;
  function setSystem(next){
    if(system===next)return;
    system=next;
    for(const {rim,field} of rings){
      for(const part of [rim,field])if(part){
        part.geometry.dispose();part.material.dispose();part.removeFromParent();
      }
    }
    rings.length=0;
    for(const gate of [system.station,...system.gates]){
      const station=gate===system.station;
      const rim=new T.Mesh(shell(gate.radius),new T.MeshPhongMaterial({
        color:station?iron:0x473e6e,side:T.DoubleSide,shininess:32
      }));
      const q=orient(gate.normal),p=pos(gate.pos);
      rim.position.copy(p);rim.quaternion.copy(q);scene.add(rim);
      let field;
      if(!station){
        field=new T.Mesh(new T.CircleGeometry(1,80),lens());
        field.scale.setScalar(gate.radius);field.position.copy(p);
        field.quaternion.copy(q);scene.add(field);
      }
      rings.push({rim,field,gate,station,p,q});
    }
  }

  function structure(item,b,time,fold){
    const {gate,p,q,field,rim,station}=item;
    const active=station?b.phase==='arrival':b.phase==='departure'&&gate.id===b.gate.id;
    const r=gate.radius;
    const wake=dist(gate.pos,b.player.pos);
    const charge=active?1-.48*T.MathUtils.smoothstep(wake,260,3750):.12;
    rim.visible=!fold;
    if(field){
      field.material.uniforms.time.value=time;
      field.material.uniforms.charge.value=charge;
      field.visible=rim.visible;
    }
    if(!rim.visible)return;
    // Segment groups distinguish a six-pole jump rotor from a four-way dock.
    // All heavy stock lies within the shared casing. The light fins, route
    // pulses and approach markers are non-solid navigational projections.
    const tint=active?(station?mint:violet):0x976952;
    const poles=station?4:6,steps=poles*6;
    const halfWidth=(r+34)*Math.sin(Math.PI/steps);
    const face=camera.position.clone().sub(p).dot(pos(gate.normal))>0?1:-1;
    for(let i=0;i<steps;i++){
      const a=i*TAU/steps;
      const basis=q.clone().multiply(new Q().setFromAxisAngle(front,a));
      const at=(x,y,z)=>new V(x,y,z).applyQuaternion(basis).add(p);
      const w=halfWidth*1.91;
      const major=i%6===0;
      const shade=major?(station?gold:porcelain):i%3===0?iron:ink;
      plate(at(0,r+39,35.1*face),basis,w,51,2,shade);
      bar(at(0,r+5,35.3*face),basis,w*.91,5,2,tint,active?1.3:.64);
      if(major){
        plate(at(0,r+41,36.5*face),basis,w*.7,49,2,ink);
        for(const side of [-1,1]){
          bar(at(side*w*.235,r+41,38*face),basis,w*.11,36,2,active?corona:tint);
        }
        const beacon=at(0,r+24,39*face);
        bar(beacon,basis,w*.19,11,2,porcelain);
        light(beacon,active?145:62,active?corona:tint,charge*1.38);
      }else{
        for(let j=-2;j<=2;j++){
          const point=at(w*.145*j,r+51,37*face);
          if(station)bar(point,basis,w*.091,5,2,j===0?tint:porcelain,.85);
          else plate(point,basis,w*.08,16,2,iron);
        }
        const k=.56+.43*Math.cos(i*TAU/6-time*4);
        const emitter=at(0,r+22,37*face);
        bar(emitter,basis,w*.81,9,2,tint,k);
        if(active)light(emitter,75,tint,k);
      }
    }
    if(active&&!station){
      // Six radial tips mark the fold. They float in the field, in contrast
      // to the stable green docking circle and unpowered bronze gates.
      for(let i=0;i<6;i++){
        const a=TAU*(i+.5)/6;
        const basis=q.clone().multiply(new Q().setFromAxisAngle(front,a));
        const at=(x,y,z)=>new V(x,y,z).applyQuaternion(basis).add(p);
        const f=1-((time*.36+i/6)%1);
        const end=r*(.84+.09*f);
        // A broken hexagonal halo repeats the symbol on the charts.
        const reach=r+89+f*7;
        const beam=reach/Math.sqrt(3);
        for(const side of [-1,1]){
          const turn=basis.clone().multiply(new Q().setFromAxisAngle(front,side*.79));
          bar(at(side*.055*r,end,.10*r*face),turn,r*.16,5,3,corona);
          bar(at(side*.74*beam,reach,0),basis,.46*beam,3,2,violet,charge);
          light(at(side*.5*beam,reach,0),44,violet,charge);
        }
      }
    }
    if(!active)return;
    const approach=pos(gate.normal).multiplyScalar(station?1:-1);
    const colour=station?mint:corona;
    for(let k=1;k<=5;k++){
      const arm=p.clone().addScaledVector(approach,185*k);
      const phase=.67+.32*Math.sin(k*1.19+time*5);
      for(const side of [-1,1]){
        const lamp=new V(.54*r*side,-.63*r,0).applyQuaternion(q).add(arm);
        bar(lamp,q,5,5,24,colour,phase);
        light(lamp,43,colour,phase);
      }
    }
  }

  function contact(id,s,opts,time,hide=false){
    let model=hulls.get(id);
    if(!s||s.hp<=0){
      if(model)model.group.visible=false;
      return;
    }
    if(!model){
      model=vessel(scene,s.hull==='fighter'?s.airframe||'fighter':s.hull);
      hulls.set(id,model);
    }
    const {group}=model;
    group.visible=!hide;
    if(hide)return;
    group.position.fromArray(s.pos);
    group.quaternion.fromArray(s.q);
    model.update?.(time,!!s.boosting,s.speed||0,opts.bloom,s.hp/(s.maxHp||s.hp));
    for(const jet of model.jets??[]){
      const v=pos(jet.pos).applyQuaternion(group.quaternion).add(group.position);
      bar(v,group.quaternion,jet.size*.6,jet.size*.6,jet.size*.35,corona);
      if(opts.bloom)light(v,jet.size*3,corona,1.42);
    }
    if(id!=='pilot')light(group.position,id==='raider'?55:88,id==='raider'?0xff5340:gold);
  }
  function siteMark(site,b,time){
    const p=pos(site.pos),found=b.discoveries.includes(site.id)||b.known.includes(site.id);
    const tone=found?mint:site.kind==='distress'?0xff8860:gold;
    // Encounters are non-solid survey signals. Each has its own transmitter
    // silhouette and a clear volume centred on the measured position.
    const basis=new Q().setFromAxisAngle(front,site.kind==='wreck'?.61:0);
    const at=(x,y,z)=>new V(x,y,z).applyQuaternion(basis).add(p);
    const paint=found?0x718a95:porcelain;
    if(site.kind==='deposit'){
      for(let k=0;k<7;k++){
        const a=k*2.4,v=at(36*Math.sin(a),28*Math.cos(a),18*Math.cos(3*a));
        bar(v,new Q().setFromAxisAngle(front,a),4,28,4,tone);
      }
    }else if(site.kind==='wreck'||site.kind==='distress'){
      plate(at(0,0,0),basis,71,13,17,paint);
      plate(at(24,0,0),basis,11,39,15,iron);
      plate(at(-20,0,0),basis,18,23,14,iron);
      for(const side of [-1,1]){
        plate(at(19,side*21,0),basis,32,8,10,paint);
        bar(at(3,side*21,0),basis,3,8,8,tone);
      }
    }else{
      plate(p,basis,9,29,9,paint);
      for(const sign of [-1,1]){
        plate(at(sign*17,0,0),basis,27,3,3,iron);
        plate(at(sign*27,0,0),basis,24,15,3,0x2465a1);
        bar(at(sign*27,0,2),basis,23,2,1,tone);
      }
    }
    const strength=found?.45:.78+.2*Math.sin(time*3);
    light(p,80,tone,strength);
    guide(p,camera.quaternion,57,57,57,tone,strength);
  }

  const deck=spectacleLayer(scene,renderer,glow,'jump',key,fill);
  function draw(b,opts,cockpit){
    opts=viewPreferences(opts);
    const p=b.player,animated=opts.motion!==false&&!opts.reducedMotion;
    const time=animated?b.tick/120:0;
    const fold=b.phase==='transit';
    setSystem(SYSTEMS[b.system]);
    camera.position.fromArray(p.pos);camera.quaternion.fromArray(p.q);
    camera.fov=opts.fov??62;
    const length=(b.heavy?3:3.65)*p.radius*.61/Math.tan(camera.fov*Math.PI/360);
    const chase=new V(0,length*(b.heavy?.225:.26),length)
      .applyQuaternion(camera.quaternion).add(camera.position);
    const interior=cockpit||(!fold&&jumpCameraBlocked(system,camera.position,chase));
    if(!interior)camera.position.copy(chase);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    sky(b,time,fold?(animated?1:-1):0);
    for(const pool of pools)pool.mesh.count=0;
    for(const ring of rings)structure(ring,b,time,fold);
    contact('pilot',p,opts,time,interior);
    contact('convoy',b.convoy,opts,time,fold||b.convoy?.retired);
    contact('raider',b.raider,opts,time,fold);
    if(!fold){
      for(const site of system.sites)siteMark(site,b,time);
      system.rocks.forEach(({pos:at,radius},i)=>{
        const q=new Q().setFromEuler(new T.Euler(i*.78,1.63*i,i*7));
        const p=pos(at);
        rock(p,q,radius,radius,radius,[0x79695b,0x706981,0x928e8e][i%3]);
        if(i%4===2){
          const mineral=p.clone().add(new V(0,radius*.95,0).applyQuaternion(q));
          bar(mineral,q,radius*.31,radius*.09,radius*.2,0xa17650);
        }
      });
      for(const e of b.effects){
        const at=pos(e.pos),v=pos(e.to).sub(at),age=(b.tick-e.tick)/40;
        if(e.type==='shot'){
          const len=v.length();
          if(len>0)bar(at.clone().addScaledVector(v,.5),new Q().setFromUnitVectors(front,v.normalize()),
            1.9,1.9,len,0xff6861,Math.max(.1,1-age));
        }
        if(opts.flashes)light(at,e.type==='burst'?260:55,gold,Math.max(0,1-age));
      }
    }
    for(const pool of pools)pool.finish();
    deck.draw(b,camera,opts,opts.motion?b.tick/120:0,hulls);
  }
  function dispose(){
    deck.dispose();
    for(const model of hulls.values())model.dispose?.();
    hulls.clear();
    scene.traverse(node=>{
      if(node.isInstancedMesh)node.dispose();
      node.geometry?.dispose();
      node.material?.uniforms?.grid?.value.dispose();
      node.material?.dispose();
    });
    scene.clear();rings.length=0;
  }
  function stats(){
    const {memory,render}=renderer.info;
    return {...memory,...deck.stats(),actors:hulls.size};
  }
  return {draw,event:deck.event,dispose,stats};
}
