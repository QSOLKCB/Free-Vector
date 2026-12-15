// SPDX-License-Identifier: Apache-2.0
// Survey tenders and contracted freight are visual contacts like the
// civilian timetable. One instanced draw, including running lights.
import * as T from '../vendor/three/three.module.min.js';
import {industrialTraffic} from './industry-traffic.js';

export function industryTrafficView(scene){
  const geometry=new T.BoxGeometry(),material=new T.MeshStandardMaterial({roughness:.48,metalness:.32});
  const hulls=new T.InstancedMesh(geometry,material,(16+6)*9);
  hulls.frustumCulled=false;
  hulls.name='Works tenders and industrial freight';
  scene.add(hulls);
  const ship=new T.Object3D(),segment=new T.Object3D(),paint=new T.Color();
  function part(x,y,z,w,h,d,tint){
    segment.position.set(x,y,z);
    segment.scale.set(w,h,d);
    segment.updateMatrix();
    segment.matrix.premultiply(ship.matrix);
    hulls.setMatrixAt(hulls.count,segment.matrix);
    hulls.setColorAt(hulls.count++,paint.setHex(tint));
  }
  function update(g){
    hulls.count=0;
    for(const {role,pos,target,phase,qty} of industrialTraffic(g)){
      if(Math.hypot(pos[0]-g.pos[0],pos[1]-g.pos[1],pos[2]-g.pos[2])>4600)continue;
      const tug=role==='assay';
      ship.position.fromArray(pos);
      ship.lookAt(...target);
      if(tug)ship.rotateZ(phase*.46);
      ship.scale.setScalar(tug?.52:1);
      ship.updateMatrix();
      part(0,0,0,9,7,29,0x354653);
      part(0,2,13,7,4,7,0x59cef4);
      for(const sign of [-1,1]){
        part(sign*8,0,0,6,6,24,0xe99a30);
        part(sign*8,0,-13,4,4,2,0x95faff);
        if(tug)part(sign*8,0,15,2,2,12,0xe8dec1);
      }
      if(!tug)for(let n=0;n<qty;n++)part(0,6,5-n*8,13,6,7,0xb86c41);
    }
    hulls.visible=hulls.count>0;
    if(hulls.visible){
      hulls.instanceMatrix.needsUpdate=true;
      hulls.instanceColor.needsUpdate=true;
    }
  }
  function dispose(){
    hulls.removeFromParent();
    hulls.dispose();
    geometry.dispose();
    material.dispose();
  }
  return {update,dispose};
}
