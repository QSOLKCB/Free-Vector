// SPDX-License-Identifier: Apache-2.0
// Inspection is independent of the atmospheric camera. All visits share
// one offscreen WebGL context. Each change disposes the previous model.
import * as T from '../vendor/three/three.module.min.js';
import { createShip } from './ship.js';

// An orthographic inspection stand tilted above the horizontal by atan(2/3).
// During any yaw the radial coordinate bounds the horizontal extent.
// Combine the same radius with the vertex height to bound screen Y.
export function inspectionBounds(group){
  const bounds=new T.Box3(),v=new T.Vector3();
  for(const m of group.children)if(m.isMesh)bounds.expandByObject(m,true);
  const centre=bounds.getCenter(new T.Vector3());
  let width=0,height=0;
  for(const m of group.children)if(m.isMesh){
    const pos=m.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).sub(centre);
      const r=Math.hypot(v.x,v.z);
      width=Math.max(width,r);
      height=Math.max(height,(2*r+3*Math.abs(v.y))/Math.sqrt(13));
    }
  }
  return {centre,width,height};
}

let renderer, close;
export function mountPreview(canvas,id){
  close?.();
  renderer??=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  const ctx=canvas.getContext('2d'),scene=new T.Scene(),camera=new T.OrthographicCamera();
  const model=createShip(id);
  scene.add(model.group,new T.HemisphereLight(0xeaf8ff,0x708ba8,1.69));
  const key=new T.DirectionalLight(0xffe7ca,2.22),rim=new T.DirectionalLight(0x58ccff,3.02);
  key.position.set(-7,8,-4);
  rim.position.set(4,3,5);
  scene.add(key,rim);
  // Measure only rigid panels. Jets are additive, with no mass or bounds.
  const {centre,width,height}=inspectionBounds(model.group);
  camera.position.set(0,28,-42);
  camera.lookAt(0,0,0);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let dirty=true,angle=-.83,drag=0,pointer=null,frame,last=-Infinity,stopped=false;
  const controller=new AbortController();
  const listen=(event,fn)=>canvas.addEventListener(event,fn,{signal:controller.signal});
  listen('pointerdown',e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag=e.clientX;
    pointer=e.pointerId;
  });
  listen('pointermove',e=>{
    if(pointer!==e.pointerId)return;
    angle+=(e.clientX-drag)*.017;
    drag=e.clientX;
    dirty=true;
  });
  listen('lostpointercapture',()=>{pointer=null;});
  function render(now){
    if(stopped)return;
    if(!canvas.isConnected)return stop();
    frame=requestAnimationFrame(render);
    if(document.hidden||now-last<1000/25||!canvas.clientWidth||!canvas.clientHeight)return;
    const scale=Math.min(devicePixelRatio,900/canvas.clientWidth,540/canvas.clientHeight);
    const w=Math.max(1,Math.round(canvas.clientWidth*scale)),h=Math.max(1,Math.round(canvas.clientHeight*scale));
    if(last<0||canvas.width!==w||canvas.height!==h||renderer.domElement.width!==w||renderer.domElement.height!==h){
      canvas.width=w;
      canvas.height=h;
      renderer.setSize(w,h,false);
      const half=1.12*Math.max(height,width*h/w);
      Object.assign(camera,{left:-half*w/h,right:half*w/h,bottom:-half,top:half});
      camera.updateProjectionMatrix();
    }else if(!dirty&&(reduced||pointer!==null))return;
    dirty=false;
    if(!reduced&&pointer===null&&last>=0)angle+=.00028*Math.min(now-last,100);
    last=now;
    model.group.rotation.y=angle;
    model.group.position.copy(centre).negate().applyQuaternion(model.group.quaternion);
    model.update(now*.001,false,35,true,1);
    renderer.render(scene,camera);
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(renderer.domElement,0,0);
  }
  function stop(){
    if(stopped)return;
    stopped=true;
    controller.abort();
    cancelAnimationFrame(frame);
    model.dispose();
    scene.clear();
    renderer.renderLists.dispose();
    if(close===stop)close=null;
  }
  close=stop;
  frame=requestAnimationFrame(render);
  return stop;
}
