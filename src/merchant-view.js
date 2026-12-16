// SPDX-License-Identifier: Apache-2.0
// A single bounded batch, two opposite services. The pilot drones beside
// the pods indicate formation and carry no separate manifest or salvage.
import * as T from '../vendor/three/three.module.min.js';
import {merchantTraffic,wingTraffic} from './merchant-traffic.js';

export function merchantView(scene){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),64);
  mesh.frustumCulled=false;
  mesh.name='Manifest carriers and pilot drones';
  mesh.count=0;
  scene.add(mesh);
  const m=new T.Matrix4(),paint=new T.Color();
  const amber=0xfca34e,blue=0x8effed,base=0x243242,metal=0x98aabb;
  function update(g,opts){
    mesh.count=0;
    for(const s of merchantTraffic(g)){
      const [x,y,z]=s.pos;
      function box(a,b,c,w,h,d,tint){
        m.makeScale(w,h,d).setPosition(x+s.axis*a,y+b,z+c);
        mesh.setMatrixAt(mesh.count,m);
        mesh.setColorAt(mesh.count++,paint.setHex(tint));
      }
      if(s.phase==='lost'){
        // Brief debris at the recorded loss. No additional world objects.
        if(s.age>=96||!opts.effects||opts.particles===false)continue;
        for(let i=0;i<8;i++){
          const k=(96-s.age)/12,r=12+(opts.reducedMotion||!opts.motion?0:s.age*.65);
          box(Math.cos(i)*r,Math.sin(i)*r,i%2?r:-r,k,k,k,i%2?amber:metal);
        }
        continue;
      }
      box(0,0,0,82,15,27,s.operator?0x47fbd0:base);
      box(26,10,0,25,9,21,metal);
      box(39,11,0,2,4,15,blue);
      for(let i=0;i<4;i++)box(28-i*19,0,0,17,20,32,i%2?amber:0xb76327);
      for(const sign of [-1,1]){
        box(-6,-5,sign*17,66,9,5,metal);
        box(-36,0,sign*17,20,14,11,base);
        box(-47,0,sign*17,3,9,9,blue);
        box(27,-4,sign*20,5,4,3,sign>0?0xff565b:blue);
        if(s.phase!=='moored'){
          box(-93,0,sign*60,24,5,8,metal);
          box(-96,0,sign*60,8,3,23,amber);
          box(-106,0,sign*60,3,4,6,blue);
        }
      }
    }
    for(const {pos:[x,y,z],heavy} of wingTraffic(g)){
      const scale=heavy?2:1;
      for(const [w,h,d,offset,tint] of [[34,9,9,0,metal],[12,4,34,-3,blue],[6,5,7,-18,amber]]){
        m.makeScale(w*scale,h*scale,d*scale).setPosition(x+offset*scale,y,z);
        mesh.setMatrixAt(mesh.count,m);
        mesh.setColorAt(mesh.count++,paint.setHex(tint));
      }
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible){
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  }
  function dispose(){
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.dispose();
  }
  return {update,dispose};
}
