// Presentation only. Each frame is reconstructed from the tick and two short
// event histories. No visual callback can hit a target or finish a mission.
import * as T from '../vendor/three/three.module.min.js';
import { ARSENAL, EMITTERS } from './armoury.js';
import { CELL } from './terrain.js';
import { createTrafficView } from './traffic-view.js';
import { onStation } from './combat-instruments.js';
import { obstacle } from './expedition.js';

const TAU=Math.PI*2, HZ=120, clamp=x=>Math.min(1,Math.max(0,x));
const white=0xfffdec, iron=0x273141, gold=0xff9a32;
const pickupColors={ammo:0xffd252,weapon:0xadff50,fuel:0xff842d,shield:0x4effef,guard:0x57acff,power:0xd985ff};
const streak=[0,44,32,62,95,85,78,88,44,280,58,82,114,96], size=[0,1.3,1.15,4.3,2.8,2.1,4,6,1.45,1.8,3.8,1.85,5.3,3.4];
const transparent={transparent:true,depthWrite:false};
const additive={...transparent,blending:T.AdditiveBlending};
const forward=new T.Vector3(0,0,1), identity=new T.Quaternion();

// Seeded, billowing opacity with a broken edge. The same texture supplies
// charcoal on the ground, glowing plasma in a blast and drifting ash.
function clouds(){
  const n=128, bytes=new Uint8Array(n*n*4);
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    const hash=(a,b)=>((Math.imul(a,12345)^Math.imul(b,654321)) * 2654435761 >>> 0)/4294967296;
    const mix=(a,b,u)=>a+(b-a)*u*u*(3-2*u);
    return mix(mix(hash(i,j),hash(i+1,j),x-i),mix(hash(i,j+1),hash(i+1,j+1),x-i),y-j);
  }
  for(let k=0;k<n*n;k++){
    const x=k%n/n-.5, y=Math.floor(k/n)/n-.5;
    let f=0;
    for(let j=0;j<6;j++){
      const s=7*2**j;
      f+=noise(x*s+21.3,y*s+56.7)*(.45*.56**j);
    }
    const r=Math.hypot(x,y);
    const shade=255*clamp(.34+.69*f-y*.48);
    bytes.set([shade,shade,shade,255*clamp((.38-r+.3*(f-.5))*6)*clamp((.5-r)*15)],4*k);
  }
  const tex=new T.DataTexture(bytes,n,n);
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

function shields(){
  // A brief radial ripple in the illuminated rim on a confirmed impact.
  return new T.ShaderMaterial({...transparent,
    vertexShader:`
      attribute float impulse;
      varying vec3 tint, normalV, eye, local;
      varying float kick;
      void main(){
        kick=impulse;
        local=position;
        tint=instanceColor;
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        eye=-p.xyz;
        normalV=normalMatrix*mat3(instanceMatrix)*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 tint, normalV, eye, local;
      varying float kick;
      void main(){
        float facing=clamp(dot(normalize(eye),normalize(normalV)),0.,1.);
        float wave=kick*sin(facing*38.+kick*21.);
        float rim=pow(1.-clamp(facing+.09*wave,0.,1.),2.);
        float band=smoothstep(.93,1.,cos(28.*local.y));
        float a=.055+.61*rim+.12*band+.34*kick+.16*wave;
        gl_FragColor=vec4(mix(tint,vec3(1.),clamp(kick+.31*wave,0.,1.)),a);
        #include <colorspace_fragment>
      }`
  });
}

// Decals follow the same vertex lattice and diagonals as the near surface.
// The renderer owns this buffer. It never changes the terrain or depth tests.
function burnMark(map){
  const g=new T.PlaneGeometry(1,1,10,10);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({
    ...transparent,map,color:0x201c23,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3
  }));
  m.frustumCulled=false;
  m.visible=false;
  m.renderOrder=1;
  return m;
}
function projectMark(mesh,terrain,e){
  const [x,,z]=e.pos, a=mesh.geometry.attributes;
  const cx=Math.round(x/CELL),cz=Math.round(z/CELL);
  for(let v=0;v<121;v++){
    const i=cx+v%11-5, j=cz+Math.floor(v/11)-5;
    a.position.setXYZ(v,i*CELL,terrain.knot(i,j)+.12,j*CELL);
    a.uv.setXY(v,.5+(i*CELL-x)/340,.5+(j*CELL-z)/340);
  }
  a.position.needsUpdate=a.uv.needsUpdate=true;
}

export function createCombatView(scene,glow){
  const root=new T.Group(), cloud=clouds(), batches=[], impacts=[], wrecks=[];
  root.name='Combat';
  scene.add(root);
  const light=new T.PointLight(gold,0,570,1.35);
  root.add(light);
  function batch(name,geometry,material,capacity,order=0){
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.count=0;
    mesh.renderOrder=order;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(mesh);
    root.add(mesh);
    return mesh;
  }
  const metal=new T.MeshPhongMaterial({shininess:28});
  const lit=new T.MeshBasicMaterial();
  const panel=batch('Panels',new T.BoxGeometry(),metal,1450);
  const shard=batch('Prisms',new T.OctahedronGeometry(1),lit,768);
  const strip=batch('Neon',new T.BoxGeometry(),lit,1152);
  const loop=batch('Bands',new T.TorusGeometry(1,.055,5,28),lit,450);
  const veil=batch('Shields',new T.SphereGeometry(1,24,16),shields(),32,3);
  const impulse=new T.InstancedBufferAttribute(new Float32Array(32),1);
  veil.geometry.setAttribute('impulse',impulse);
  const beam=batch('Trails',new T.CylinderGeometry(1,.025,1,7).rotateX(Math.PI/2),
    new T.MeshBasicMaterial({...additive,opacity:.55}),400,6);
  const wave=batch('Waves',new T.RingGeometry(.978,1,64),
    new T.MeshBasicMaterial({...transparent,opacity:.66,side:T.DoubleSide}),144,6);
  const flare=batch('Glow',new T.PlaneGeometry(),
    new T.MeshBasicMaterial({...additive,map:glow}),500,7);
  const plume=batch('Smoke',new T.PlaneGeometry(),
    new T.MeshBasicMaterial({...transparent,opacity:.71,map:cloud}),620,4);
  const flame=batch('Fire',new T.PlaneGeometry(),
    new T.MeshBasicMaterial({...additive,opacity:.75,map:cloud}),240,5);
  const marks=Array.from({length:12},()=>burnMark(cloud));
  const traffic=createTrafficView({batch,origin,part,strip,panel,flare,beam,shard,loop});
  root.add(...marks);
  let disposed=false;
  const temp=new T.Object3D(), offset=new T.Vector3(), anchor=new T.Vector3();
  const direction=new T.Vector3(), rotation=new T.Quaternion(), rgb=new T.Color();
  let attitude=identity, lens, fx, flashes, dust, tick, time;
  function origin(pos,q=identity){
    anchor.fromArray(pos);
    attitude=q;
  }
  function part(mesh,color,x,y,z,sx,sy=sx,sz=sx,rx=0,ry=0,rz=0){
    if(mesh.count>=mesh.instanceMatrix.count)return;
    temp.position.set(x,y,z).applyQuaternion(attitude).add(anchor);
    temp.rotation.set(rx,ry,rz);
    temp.quaternion.premultiply(mesh===flare||mesh===plume||mesh===flame ? lens : attitude);
    temp.scale.set(sx,sy,sz);
    temp.updateMatrix();
    mesh.setColorAt(mesh.count,rgb.setHex(color));
    mesh.setMatrixAt(mesh.count++,temp.matrix);
  }
  function ring(color,r,roll,tilt=0){
    part(loop,color,0,0,0,r,r,r,tilt,roll);
  }
  function facingRing(color,r){
    const q=attitude;
    attitude=lens;
    part(wave,color,0,0,0,r,r,1);
    attitude=q;
  }
  function projectile(s,camera,player){
    const w=s.weapon, c=(s.emitter?EMITTERS[s.emitter]:ARSENAL[w]).color;
    direction.fromArray(s.vel).normalize();
    origin(s.pos,rotation.setFromUnitVectors(forward,direction));
    // Clip the luminous volumes to avoid a near-camera whiteout on launch.
    const range=anchor.distanceTo(camera.position), clearance=anchor.distanceTo(offset.fromArray(player));
    if(clearance<10||range<20)return;
    const r=size[w]*clamp(range/96), len=Math.min(s.emitter==='daystar'?168:streak[w],clearance-9);
    part(beam,c,0,0,-len/2,r*1.15,r*1.15,len);
    if(w!==7)part(shard,white,0,0,0,r,r,w<3?r*6:r*1.7);
    // A dark core reads through the Singularity's displaced halo.
    part(flare,c,0,0,w===7?-3*r:-r,8*r,8*r,1);
    if(w===1){
      if(s.emitter==='daystar')ring(c,1.7*r,time*4);
      part(beam,c,0,0,-len*.35,2*r,2*r,len*.7);
    }else if(w===2){
      for(const side of [-1,1]){
        part(beam,c,side*2.2*r,0,-len/2,r,r,len);
        part(shard,c,side*2.2*r,0,-3*r,r,r,5*r);
      }
    }else if(w===3){
      for(let i=0;i<3;i++)ring(c,1.45*r,time*7+i,1.6*i);
      for(let i=0;i<7;i++){
        const a=i*1.2+time*24;
        part(shard,c,Math.cos(a)*r,Math.sin(a)*r,-len*i/7,.5*r,.5*r,r);
      }
    }else if(w===4||w===5){
      // Chunky orange exhaust or four golden fins with split light traces.
      const n=w===4?3:4;
      for(let i=0;i<n;i++){
        const a=TAU*i/n+time*(w===4?3:9);
        part(panel,iron,Math.cos(a)*r,Math.sin(a)*r,-r,1.3*r,.54*r,4*r,0,0,a);
        part(strip,c,1.6*Math.cos(a)*r,1.6*Math.sin(a)*r,-r,.32*r,.6*r,3*r,0,0,a);
        if(w===5)part(beam,c,1.6*r*Math.cos(a),1.6*r*Math.sin(a),-len/2,.52*r,.52*r,len);
      }
      if(w===4&&fx)for(let i=1;i<=6;i++){
        const d=(i+time*14%1)/7;
        part(plume,0xa49087,0,0,-len*d,r*(3+d*3),r*(3+d*3),1,0,0,i);
      }
    }else if(w===6){
      for(let i=0;i<4;i++){
        const u=(time*3+i/4)%1, r0=r*(1+u*2.5);
        part(loop,c,0,0,-len*u,r0,r0,r);
      }
    }else if(w===7){
      part(shard,0x09021a,0,0,0,r,r,r,time,time*4);
      ring(c,1.3*r,time*4,.8);
      ring(white,1.9*r,-time*4,-.8);
      facingRing(c,r*2.1);
    }else if(w===8){
      part(shard,c,0,0,-2*r,4*r,.5*r,5*r,0,0,time*6);
    }else if(w===9){
      part(beam,white,0,0,-len/2,.62*r,.62*r,len);
      for(let i=1;i<=3;i++)part(loop,c,0,0,-i*len/4,r*2,r*2,r);
    }else if(w===10){
      for(const side of [-1,1])ring(c,r*2.2,side*.8,time*16);
      facingRing(white,r*(1.6+.48*Math.sin(time*32)));
    }else if(w===11){
      for(let i=0;i<3;i++){
        const a=TAU*i/3+time*10;
        part(strip,c,2*r*Math.cos(a),2*r*Math.sin(a),-2*r,3*r,.4*r,5*r,0,0,a);
      }
    }else if(w===12){
      // A tightening spiral marks the remaining lifetime of each bloom.
      for(let i=0;i<5;i++){
        const a=TAU*i/5+time*6,d=r*(.8+2*s.life/ARSENAL[w].life);
        part(shard,c,d*Math.cos(a),d*Math.sin(a),-r,r,r*.46,r*2,0,0,a);
      }
      facingRing(c,3*r);
    }else if(w===13){
      for(const side of [-1,1]){
        part(shard,c,side*r*2,0,-len*.41,1.5*r,.65*r,4*r,0,0,time*8);
        part(beam,c,side*r*2,0,-len*.7,.6*r,.6*r,.6*len);
      }
    }
  }

  // The Sentinel's double helix, Inferno's rotary heat sinks and the
  // containment cage share existing fixed-size combat batches. A paired
  // blue halo tracks an actual shield, independent of impact ripples.
  function powerhouse(obj,kick){
    const helix=obj.design==='helix',reactor=obj.design==='reactor';
    const red=obj.hp<=obj.maxHp/2,hot=red?0xff370c:helix?0xe653ff:0xff870b;
    const r=obj.radius,phase=time*(red?2:1);
    origin(obj.pos);
    if(obj.shielded||kick){
      part(veil,obj.shielded?0x40faff:hot,0,0,0,r);
      if(obj.shielded)for(const sign of [-1,1])ring(0x45f3ff,r*.915,sign*.49,phase*sign);
    }
    part(shard,hot,0,0,0,.28*r,.38*r,.29*r,phase,phase);
    if(reactor){
      for(const s of [-1,1]){
        part(loop,iron,0,s*r*.49,0,.68*r,.68*r,1.64*r,Math.PI/2);
        part(loop,hot,0,s*r*.56,0,.68*r,.68*r,.68*r,Math.PI/2);
        part(panel,iron,0,s*r*.63,0,.89*r,.12*r,.89*r);
        part(strip,hot,0,s*r*.7,0,.85*r,.04*r,.85*r);
      }
      for(let i=0;i<12;i++){
        const a=TAU*i/12+phase*.14,x=.65*r*Math.cos(a),z=.65*r*Math.sin(a);
        part(panel,iron,x,0,z,.09*r,.99*r,.13*r,0,-a);
        part(strip,hot,x*1.06,0,z*1.06,.06*r,.76*r,.056*r,0,-a);
      }
      part(strip,0xfff8b5,0,0,0,.3*r,r,.3*r,0,time);
    }else if(helix){
      for(let i=0;i<10;i++)for(const s of [-1,1]){
        const a=phase+i*.35,x=.59*r*Math.cos(a)*s,z=.59*r*Math.sin(a)*s;
        const y=(i-4.5)*r*.136;
        part(panel,i%3?0x3a3a6c:0xc6c5ed,x,y,z,.28*r,.12*r,.34*r,0,-a,.38*s);
        part(strip,hot,x*1.23,y,z*1.23,.05*r,.063*r,.3*r,0,-a,.38*s);
        if(i%3===0)part(shard,white,x*1.24,y,z*1.24,.086*r,.09*r,.086*r);
      }
      part(shard,white,0,0,0,.25*r,.92*r,.25*r,0,phase);
      ring(hot,r*.44,.56,phase);
    }else{
      for(let i=0;i<12;i++){
        const a=TAU*i/12+phase*.27,x=.61*r*Math.cos(a),y=.61*r*Math.sin(a);
        part(panel,iron,x,y,0,.54*r,.21*r,.71*r,.12,.15,a+.29);
        part(strip,i%2?hot:0xffca42,x,y,0,.48*r,.076*r,.78*r,0,.15,a+.29);
        part(panel,0xa13925,x*1.36,y*1.36,0,.16*r,.28*r,.54*r,0,0,a);
      }
      ring(hot,r*.874,0);
      ring(white,r*.34,0);
      part(shard,white,0,0,0,.24*r,.24*r,.47*r,.14,phase);
    }
    if(fx)for(const s of [-1,1])part(flare,hot,0,0,s*r*.52,2.41*r,2.41*r,1);
  }

  function target(obj){
    const red=obj.hp<=obj.maxHp/2;
    const c=red?0xff3314:obj.required?0xff8326:0xffbb61;
    const r=obj.radius, core=r*(obj.site?.47:.88);
    const spin=time*(obj.kind==='relay'?1.3:.54);
    origin(obj.pos,rotation.setFromAxisAngle(forward,spin));
    const recent=impacts.findLast(e=>e.type==='hit'&&e.id===obj.id);
    const kick=recent?clamp(1-(tick-recent.tick)/40):0;
    impulse.setX(veil.count,kick);
    if(obj.design==='helix'||obj.design==='inferno'||obj.design==='reactor'){
      powerhouse(obj,kick);
      return;
    }
    if(obj.air){
      // HP includes shield. The last point of shield still gives a ripple,
      // while a follow-up hit on bare hull only sparks and vents smoke.
      if(kick&&obj.hp+recent.amount>obj.maxHp-obj.maxShield)part(veil,obj.ally?0x48eaff:0xff486a,0,0,0,r);
      if(obj.design==='prototype')ring(0x54ffca,.76*r,time,1.12);
      traffic.ship(obj,time,fx);
      if(fx&&red)for(let i=0;i<7;i++){
        const t=(time+i/7)%1, d=r*.8*Math.sin(t*Math.PI);
        part(plume,0x51474e,0,0,r*(.56+3*t),d,d,1,0,0,i+t);
      }
      return;
    }
    part(veil,c,0,0,0,r);
    part(shard,iron,0,0,0,.58*core,.58*core,.52*core,.35,time);
    ring(c,.6*core,0);
    ring(0x5c7181,.77*core,0,1.2);
    ring(c,.8*core,.6*Math.sin(time),.44);
    const n=obj.kind==='drone'?4:6;
    for(let i=0;i<n;i++){
      const a=TAU*i/n, x=core*Math.cos(a), y=core*Math.sin(a);
      part(panel,iron,x*.61,y*.61,0,.66*core,.24*core,.31*core,0,0,a);
      part(panel,red?0x803514:0xc8c6bb,x*.83,y*.83,0,.25*core,.46*core,.35*core,0,0,a);
      part(strip,c,x*.96,y*.96,0,.055*core,.4*core,.33*core,0,0,a);
    }
    part(shard,white,0,0,0,.32*core,.32*core,.68*core);
    part(flare,c,0,0,.55*core,2.8*core,2.8*core,1);
    if(obj.hp<obj.maxHp&&fx){
      for(let i=0;i<(red?8:3);i++){
        const t=(time*.46+i/8)%1, d=core*Math.sin(Math.PI*t);
        part(plume,red?0x423b41:0x8b8181,t*core+Math.sin(i)*d*.35,core*(.43+3*t),0,d,d,1,0,0,i+t);
      }
    }
    if(obj.role)traffic.crown(obj,time);
  }

  // Pickup glyphs are real geometry. Their camera-facing strokes remain
  // legible from either side while the small orbital plates move in 3D.
  function pickup(p,camera){
    const c=pickupColors[p.kind];
    origin(p.pos,lens);
    const range=anchor.distanceTo(cameraPos), r=Math.min(p.radius,range);
    // Keep the mouth of the ring full size. Cap the raised glyph and
    // orbital plates in screen space so close passes leave traffic visible.
    const d=Math.min(r,.24*range*Math.tan(camera.fov*Math.PI/360));
    const k=d*.55;
    const line=(x,y,u,v,w=.085)=>part(strip,c,k*(x+u)/2,k*(y+v)/2,0,
      k*(Math.hypot(x-u,y-v)+.04),k*w,.04*k,0,0,Math.atan2(v-y,u-x));
    facingRing(c,.79*r);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+time, x=r*Math.sin(a), y=r*Math.cos(a);
      part(panel,0x536480,x*.79,y*.79,0,d*.29,d*.095,d*.08,0,0,-a);
      part(strip,c,x*.79,y*.79,d*.046,d*.21,d*.04,d*.02,0,0,-a);
    }
    anchor.add(offset.set(0,.45*r,0).applyQuaternion(lens));
    if(p.kind==='shield'){
      line(-.36,0,.36,0,.17); line(0,-.36,0,.36,.17);
    }else if(p.kind==='ammo'){
      for(let i=-1;i<=1;i++)line(.23*i,-.32,.23*i,.34-Math.abs(i)*.14,.14);
    }else if(p.kind==='guard'){
      for(const side of [-.34,.34]){
        line(0,.4,side,.26); line(side,.26,side,-.12); line(side,-.12,0,-.4);
      }
    }else if(p.kind==='fuel'){
      for(const side of [-.34,.34])for(const y of [-.33,.04])line(side,y,0,y+.27,.11);
    }else if(p.kind==='power'){
      line(.18,.4,-.2,0,.12); line(-.2,0,.2,0,.12); line(.2,0,-.18,-.4,.12);
    }else{
      ring(c,k*.27,0);
      for(const s of [-1,1]){line(.2*s,0,.45*s,0);line(0,.2*s,0,.45*s);}
    }
    part(flare,c,0,0,0,k*1.15,k*1.15,1);
  }

  const cameraPos=new T.Vector3();
  const inFrame={union:0,dominion:0,cargo:0};
  // Count unobstructed centre projections, not blips on the radar. The
  // reticle layer reuses this small list so it can't tag craft behind rock.
  function sighting(g,camera,t){
    const {x,y,z}=direction.fromArray(t.pos).project(camera);
    if(!(Math.abs(x)<=1&&Math.abs(y)<=1&&Math.abs(z)<=1))return;
    const eye=cameraPos.toArray();
    if(obstacle(g,eye,t.pos)!==null)return;
    const team=t.kind==='cargo'?'cargo':t.ally?'union':'dominion';
    inFrame[team]++;
    camera.userData.contacts.push({id:t.id,team,x,y,size:t.radius/Math.sqrt(distance(t))});
  }
  function detonate(e,drop=0){
    const age=(tick-e.tick)/HZ;
    const dead=e.type==='destroy', big=dead||e.type==='blast';
    const energy=e.kind==='power'||e.kind==='relay', fuel=e.kind==='fuel';
    const color=e.type==='pickup'?pickupColors[e.kind]:(ARSENAL[e.weapon]?.color??gold);
    const scale=dead?Math.max(55,e.radius*1.9):e.type==='blast'?109:e.type==='pickup'?20:
      [22,22,13,42,66,50,105,125,20,36,52,42,112,64][e.weapon??0];
    const c=big?(energy?0x64dfff:e.kind==='crystal'?0xfb60ff:0xff791c):color;
    const t=age/(big?1.6:.48);
    origin(e.pos);
    if(t<0||anchor.distanceToSquared(cameraPos)>6000**2)return;
    if(t<1){
      const expansion=1-(1-t)**3;
      const s=scale*(1-t), radius=scale*expansion;
      if(fx&&flashes&&t<.46){
        const power=(big?38000:2600)*(1-t/.46);
        if(light.intensity<power){
          light.intensity=power;
          light.position.copy(anchor);
          light.color.setHex(c);
        }
      }
      const span=e.type==='pickup'?1.6*s:4.5*s;
      part(flare,c,0,0,0,span,span,1);
      if(e.type!=='pickup')part(flare,white,0,0,0,4*s,1.36*s,1);
      if(t<.8){
        const outer=(e.weapon===7&&!big?1-expansion:expansion)*scale;
        facingRing(c,outer*1.42+1);
        if(e.weapon===6||e.weapon===12||energy)facingRing(white,outer+1);
        if(big)part(wave,c,0,0,0,radius*1.8+1,radius*1.8+1,1,1.3);
      }
      if(!fx||!dust||e.type==='pickup')return;
      // The hot centre disperses into overlapping flame sheets, while
      // individual panels separate, tumble and fall on ballistic arcs.
      if(big){
        for(let i=0;i<12;i++){
          const a=i*2.4+e.phase;
          const f=(.48+.47*Math.sin(i*31)**2);
          const d=f*radius*.81;
          const span=(.94-.25*f)*s;
          part(flame,i%3===0?white:c,d*Math.cos(a),d*Math.sin(a)+radius*(fuel?.6:.23),
            d*Math.sin(i*6),span,span,1,0,0,a-t*4);
        }
      }
      for(let i=0;i<(big?30:9);i++){
        const a=i*2.4+e.phase;
        const f=.4+Math.sin(i*9+e.phase)**2;
        const x=radius*f*Math.cos(a),z=radius*Math.sin(i*4);
        const y=radius*(Math.sin(a)*f+.39)-t*t*scale*1.26;
        const d=s*(big?.034:.023);
        part(shard,i%3?c:white,x,y,z,d,d*3,d,.24,a*.3,i+t*7);
        if(big){
          part(panel,i%3?iron:0x916252,x*.76,y*.9,z*.76,d*3,d,d*4,
            i+8*t,-7*t+i*.4,i-3*t);
          if(i%2===0)part(flare,c,x,y,z,d*10,d*10,1);
        }
      }
    }
    if(!dead||!fx||!dust)return;
    // Re-evaluate long-lived plumes directly from flight time. Fast forward,
    // frame skipping and a stationary photo frame all give the same result.
    const lifetime=(fuel?27:energy?16:20);
    if(age>=lifetime)return;
    const alpha=clamp((lifetime-age)/4);
    const floor=drop||e.site&&e.ground>0?e.ground-e.pos[1]:0;
    // A broken wing and two nacelles fall beneath the original contact.
    // Only the renderer owns these fragments. Each event keeps a single
    // centre sample of terrain height and expires with the smoke pool.
    let base=floor;
    if(drop){
      const t=Math.min(age,drop), r=e.radius*alpha;
      base=floor*(t/drop)**2;
      const roll=e.phase+2.2*t;
      part(panel,iron,0,base,0,r*.8,r*.16,r*.4,roll,roll*.8,.23);
      for(const s of [-1,1]){
        const a=e.phase+s*.5;
        const x=s*r*.58*Math.cos(a),z=s*r*.58*Math.sin(a);
        part(panel,0x7a6161,x,base,z,r*.21,r*.22,r*.5,roll,t*s,roll*.4);
        part(flare,0xf26615,x,base+r*.13,z,r*.6,r*.7,1);
      }
    }
    for(let i=0;i<13;i++){
      const phase=(age*.21+i/13)%1;
      if(phase>age*.21)continue;
      const a=e.phase+i*3.41;
      const r=scale*(.63+phase)*alpha*Math.sin(Math.PI*phase)**.5;
      const y=phase*scale*(fuel?3.8:2.7);
      part(plume,energy?0x5c586e:fuel?0x393337:0x625e5f,
        y*.35+scale*.25*Math.cos(a),base+y,scale*.4*Math.sin(a),r*1.15,r,1,0,0,a+phase);
    }
    if(floor){
      const r=scale*alpha;
      part(flare,c,0,base+27,0,r*2,r,1);
      for(let i=0;i<5;i++){
        const a=i*2.4+e.phase;
        const rise=(age*1.34+i*.2)%1;
        const d=r*(1-rise)*.58;
        part(flame,energy?0x448bff:0xfe530e,Math.cos(a)*r*.46,base+rise*r*.72,
          Math.sin(a)*r*.46,d,d*1.3,1,0,0,a-rise);
      }
    }
  }
  function event(e,stamp){
    if(disposed||!['hit','destroy','blast','miss','pickup'].includes(e.type))return;
    if(e.type==='destroy'&&wrecks.some(w=>w.id===e.id))return;
    const item={...e,tick:stamp,pos:e.pos.slice(),phase:stamp*.193};
    if(e.type==='destroy'){
      item.mark=wrecks.length<marks.length?marks[wrecks.length]:wrecks.shift().mark;
      item.mark.visible=false;
      item.projected=false;
      wrecks.push(item);
    }else{
      if(impacts.length>=16)impacts.shift();
      impacts.push(item);
    }
  }

  function distance(p){return cameraPos.distanceToSquared(offset.fromArray(p.pos));}
  function nearby(items,present){
    return items.filter(x=>present(x)&&distance(x)<6000**2)
      .sort((a,b)=>distance(a)-distance(b)).slice(0,32);
  }
  function begin(camera,opts,frameTick){
    camera.userData.contacts=[];
    inFrame.union=inFrame.dominion=inFrame.cargo=0;
    tick=frameTick;
    time=tick/HZ;
    lens=camera.quaternion;
    cameraPos.copy(camera.position);
    fx=opts.effects;
    flashes=opts.flashes!==false;
    dust=opts.particles!==false;
    root.visible=true;
    light.intensity=0;
    for(const mesh of batches)mesh.count=0;
  }
  function flush(){
    impulse.needsUpdate=true;
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  }
  // Presentation clock only. No simulation, encounters, or mission events
  // are produced while the Kestrel poses for the title.
  function flyby(camera,opts,seconds){
    if(disposed)return;
    begin(camera,opts,seconds*HZ);
    const x=1940-(seconds*183+1380)%3880;
    for(let i=0;i<3;i++){
      const dx=i?124:0;
      const z=850+(i-1)*86;
      traffic.ship({kind:'escort',radius:33,vel:[-183,8,39],
        pos:[x+dx,746+i*39+11*Math.sin(seconds*.6),camera.position.z-z-x*.12]},time,fx);
    }
    const u=(seconds*116+2770)%5400-2700;
    traffic.ship({kind:'cargo',radius:72,vel:[116,-2,21],
      pos:[u,667,camera.position.z-1590+u*.18]},time,fx);
    flush();
  }
  // Vent past the arena apron. Reuse the existing blast sprites so ambient
  // steam yields to real combat in heavily loaded frames.
  function vents(u){
    const f=u.facilities[u.near];
    const hot=f.id==='ash'||u.alarm;
    if(!hot&&f.id!=='verdant')return;
    origin(f.nodes.arena);
    if(anchor.distanceToSquared(cameraPos)>2100**2)return;
    for(const sign of [-1,1])for(const z of [-500,520])for(let i=0;i<9;i++){
      const age=(time*.32+i/9+Math.sin(z)+1)%1;
      const size=(70+age*170)*Math.sin(Math.PI*age);
      const x=sign*(505+27*Math.sin(age*4+i));
      part(plume,hot?0x7d4b51:0x94bdc3,x,-441+age*312,z,size,size,1,0,0,age+i);
      if(hot&&i<3)part(flame,0xfd560f,x,-448+age*120,z,size*.58,size,1,0,0,i-age);
    }
  }
  function draw(g,camera,opts){
    if(disposed)return;
    begin(camera,opts,g.tick);
    for(const s of g.combat.incoming??[])traffic.incoming(s);
    for(const s of g.shots)projectile(s,camera,g.pos);
    for(const obj of nearby(g.combat.objects,o=>o.hp>0&&!o.air))target(obj);
    for(const group of [g.combat.objects,g.combat.allies??[],g.combat.freighters??[]]){
      for(const t of group){
        if(!t.air||t.hp!==undefined&&!onStation(g,t)||distance(t)>7200**2)continue;
        if(t.hp===undefined)traffic.ship(t,time,fx);
        else target(t);
        sighting(g,camera,t);
      }
    }
    for(const p of nearby(g.combat.pickups,o=>!o.taken))pickup(p,camera);
    for(const e of wrecks){
      const age=(tick-e.tick)/HZ;
      const aircraft=g.living&&['cargo','scout','interceptor','guardian','heavy'].includes(e.kind);
      const drop=aircraft&&e.pos[1]>e.ground?Math.sqrt((e.pos[1]-e.ground)/42):0;
      e.mark.visible=!!(fx&&(e.site||drop&&age>=drop)&&e.ground>0&&age<48&&distance(e)<1900**2);
      if(e.mark.visible){
        if(!e.projected){projectMark(e.mark,g.terrain,e);e.projected=true;}
        e.mark.material.opacity=.87*clamp((48-age)/4);
      }
      detonate(e,drop);
    }
    for(const e of impacts)detonate(e);
    if(fx&&dust&&g.under?.inside&&opts.motion&&['high','ultra'].includes(opts.quality))vents(g.under);
    flush();
  }
  function reset(){
    inFrame.union=inFrame.dominion=inFrame.cargo=0;
    root.visible=false;
    impacts.length=wrecks.length=light.intensity=0;
    for(const mesh of batches)mesh.count=0;
    for(const mark of marks)mark.visible=false;
  }
  reset();
  return {
    event,draw,reset,flyby,
    stats:()=>({impacts:impacts.length,wrecks:wrecks.length,inFrame:{...inFrame},
      marks:marks.filter(m=>m.visible).length,
      instances:Object.fromEntries(batches.map(m=>[m.name,m.count]))}),
    dispose(){
      if(disposed)return;
      disposed=true;
      reset();
      root.removeFromParent();
      const materials=new Set();
      for(const m of [...batches,...marks]){
        m.dispose?.();
        m.geometry.dispose();
        materials.add(m.material);
      }
      for(const m of materials)m.dispose();
      cloud.dispose();
      root.clear();
    },
  };
}
