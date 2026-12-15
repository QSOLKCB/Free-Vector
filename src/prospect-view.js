// SPDX-License-Identifier: Apache-2.0
// Mineral faces and tools use flight coordinates in metres. These facets,
// halos and arcs are cosmetic. They never decide range or line of sight.
import * as T from '../vendor/three/three.module.min.js';

const ore={iron:0xff9759,ice:0x77faff,cobalt:0x779aff,crystal:0xef7bff};
const tint=s=>s.scanned?(s.remaining?ore[s.mineral]:0x645c5c):0xffcb76;
const zAxis=new T.Vector3(0,0,1);
const up=new T.Vector3(0,1,0);
const tau=Math.PI*2;

export function prospectView(scene,g,glow){
  const root=new T.Group();
  root.name='Prospector';
  const {sites}=g.prospect;
  scene.add(root);
  const transform=new T.Object3D(),normal=new T.Vector3(),point=new T.Vector3();
  const q=new T.Quaternion(),color=new T.Color();
  function batch(geometry,material,n){
    const mesh=new T.InstancedMesh(geometry,material,n);
    mesh.frustumCulled=false;
    root.add(mesh);
    return mesh;
  }
  // Nine varied facets and a small fault line fit inside a single physical
  // triangle or exposed box face. Leave the terrain mesh itself unchanged.
  const veins=batch(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({
    roughness:.37,metalness:.27,flatShading:true,emissive:0x241914
  }),sites.length*9);
  const halos=batch(new T.RingGeometry(.89,1,6),new T.MeshBasicMaterial({
    transparent:true,opacity:.83,depthWrite:false
  }),sites.length);
  const bases=sites.map(s=>{
    const radius=s.domain==='orbit'?15:8.5;
    const basis=new T.Quaternion().setFromUnitVectors(zAxis,normal.fromArray(s.normal));
    const plane=new T.Matrix4().makeRotationFromQuaternion(basis).setPosition(...s.pos);
    const facets=[];
    for(let i=0;i<9;i++){
      const u=(i-4)*.19;
      transform.position.set(u*radius,Math.sin(i*5)*radius*.125,.23);
      transform.rotation.set(0,0,.35+Math.sin(i*7)*.6);
      transform.scale.set(radius*(.24-.09*Math.abs(u)),radius*(i%2?.24:.13),i%3*.29+.31);
      transform.updateMatrix();
      facets.push(new T.Matrix4().multiplyMatrices(plane,transform.matrix));
    }
    transform.position.set(0,0,.35);
    transform.rotation.set(0,0,0);
    transform.scale.setScalar(radius);
    transform.updateMatrix();
    return {facets,ring:new T.Matrix4().multiplyMatrices(plane,transform.matrix)};
  });
  function paint(camera,markers){
    let n=0;
    for(let i=0;i<sites.length;i++){
      const site=sites[i];
      if(camera.position.distanceToSquared(point.fromArray(site.pos))>4100**2)continue;
      const {facets,ring}=bases[i];
      const shade=tint(site);
      for(let j=0;j<9;j++){
        veins.setMatrixAt(n*9+j,facets[j]);
        veins.setColorAt(n*9+j,color.setHex(shade).multiplyScalar(.55+.31*(j%4)));
      }
      halos.setMatrixAt(n,ring);
      halos.setColorAt(n,color.setHex(shade));
      n++;
    }
    veins.count=n*9;
    halos.count=markers?n:0;
    for(const mesh of [veins,halos]){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  }

  const fragment=new T.Group(),collector=new T.Group(),beam=new T.Group();
  root.add(fragment,collector,beam);
  function add(group,geometry,material,x=0,y=0,z=0){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
  }
  function light(group,size){
    const sprite=new T.Sprite(new T.SpriteMaterial({
      map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }));
    sprite.scale.setScalar(size);
    group.add(sprite);
    return sprite;
  }
  const gem=new T.MeshStandardMaterial({flatShading:true,roughness:.3,metalness:.26,emissiveIntensity:.42});
  add(fragment,new T.DodecahedronGeometry(3),gem).scale.set(1,.83,1.4);
  const aura=light(fragment,19);
  const collar=add(fragment,new T.TorusGeometry(5,.26,4,24),
    new T.MeshBasicMaterial({color:0xfff0b2}));
  const shell=new T.MeshStandardMaterial({color:0xff932b,roughness:.48,metalness:.4});
  const eye=new T.MeshBasicMaterial({color:0x93ffff});
  add(collector,new T.OctahedronGeometry(2.7),shell).scale.set(1,.82,1.35);
  add(collector,new T.BoxGeometry(9,.95,1.15),shell);
  const pod=new T.CylinderGeometry(.68,.81,3,8),lens=new T.CylinderGeometry(.84,.84,.57,8);
  for(const side of [-1,1]){
    add(collector,pod,shell,side*4).rotation.x=Math.PI/2;
    add(collector,lens,eye,side*4,0,-1.45).rotation.x=Math.PI/2;
  }
  const tube=new T.CylinderGeometry(1,1,1,6);
  const shaft=opacity=>add(beam,tube,new T.MeshBasicMaterial({
    transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false
  }));
  const core=shaft(.94),sheath=shaft(.34);
  const contact=light(root,28);
  const pulse=add(root,new T.RingGeometry(.94,1,40),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
  }));
  const swarf=batch(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffae55}),18);
  const origin=new T.Vector3(),direction=new T.Vector3();
  function illuminate(g,flow,effects){
    const p=g.prospect;
    beam.visible=!!p.beam;
    contact.visible=pulse.visible=swarf.visible=false;
    if(!beam.visible)return;
    const cutting=p.mode==='cut',scanning=p.mode==='scan';
    const shade=cutting?0xff8138:scanning?0x62d7ff:0x75ffb4;
    // A narrow nacelle offset keeps the beam visible from the cockpit.
    origin.set(2.5,-1.7,0).applyQuaternion(q.fromArray(g.q)).add(point.fromArray(g.pos));
    point.fromArray(p.beam);
    direction.subVectors(point,origin);
    const length=direction.length();
    beam.position.lerpVectors(origin,point,.5);
    beam.quaternion.setFromUnitVectors(up,direction.normalize());
    const r=Math.min(.67,.002*length)*(scanning?.53:1);
    core.scale.set(r,length,r);
    core.material.color.setHex(cutting?0xffeed7:shade);
    sheath.scale.set(r*3,length,r*3);
    sheath.material.color.setHex(shade);
    sheath.visible=effects;
    if(!effects)return;
    contact.visible=pulse.visible=true;
    contact.material.color.setHex(shade);
    contact.position.copy(point);
    contact.scale.setScalar(27+Math.sin(flow*21)*4);
    pulse.material.color.setHex(shade);
    const phase=(flow*1.4)%1;
    pulse.scale.setScalar((scanning?76:26)*(phase+.1));
    pulse.material.opacity=.85*(1-phase);
    if(scanning||cutting)normal.fromArray(p.target.normal);
    else normal.copy(direction).negate();
    pulse.position.copy(point).addScaledVector(normal,1.5);
    pulse.quaternion.setFromUnitVectors(zAxis,normal);
    if(!cutting)return;
    swarf.visible=true;
    for(let i=0;i<swarf.count;i++){
      const t=(flow*1.9+i/swarf.count)%1;
      const a=tau*i*.618;
      transform.position.set(Math.cos(a)*14*t,Math.sin(a)*14*t,19*t)
        .applyQuaternion(pulse.quaternion).add(point);
      transform.rotation.set(a,t*4,a+t*9);
      transform.scale.set(.52,.52,2).multiplyScalar(1-t);
      transform.updateMatrix();
      swarf.setMatrixAt(i,transform.matrix);
    }
    swarf.instanceMatrix.needsUpdate=true;
  }
  return {
    update(camera,flow,opts,g){
      paint(camera,opts.markers!==false);
      const {fragment:f,drone}=g.prospect;
      fragment.visible=!!f;
      if(f){
        fragment.position.fromArray(f.pos);
        fragment.scale.setScalar(.72+.12*f.qty);
        fragment.rotation.set(.4,flow*.91,flow*.46);
        collar.rotation.y=flow*1.17;
        gem.color.setHex(ore[f.mineral]);
        gem.emissive.copy(gem.color);
        aura.material.color.copy(gem.color);
        aura.visible=!!opts.effects;
      }
      collector.visible=!!drone;
      if(drone){
        collector.position.fromArray(drone.pos);
        collector.lookAt(point.fromArray(f?.pos??g.pos));
        collector.rotateZ(.23*Math.sin(flow*2));
      }
      illuminate(g,flow,opts.effects);
    },
    dispose(){
      root.removeFromParent();
      const owned=new Set();
      root.traverse(mesh=>{
        if(mesh.geometry&&!mesh.isSprite)owned.add(mesh.geometry);
        if(mesh.material)owned.add(mesh.material);
        if(mesh.isInstancedMesh)owned.add(mesh);
      });
      // Sprite quads and the glow texture are shared with unrelated views.
      for(const resource of owned)resource.dispose();
      root.clear();
    }
  };
}
