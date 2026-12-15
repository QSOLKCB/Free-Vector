// SPDX-License-Identifier: Apache-2.0
// The operation plots a sample volume with survey lights. They carry no mass
// and grant no credit. Only the simulation may sample, dock or recover a ship.
import * as T from '../vendor/three/three.module.min.js';
import {PLANETS} from './planets.js';

const V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0),forward=new V(0,0,1);
const palette={
  lyra:{...PLANETS.outpost,land:'#a8e7da',rock:'#396aa4',sea:'#16767a',accent:'#a2f7da'},
  veil:{...PLANETS.yard,land:'#ea9468',rock:'#6c365a',sea:'#693482',accent:'#cc96ff'}
};
const mint=0x57ffc3,gold=0xffbf52,ice=0xabffff,ink=0x374256,clay=0xb35f39;
const blue=0x6cb5ff;
const phase=2*Math.PI;

// The navigable patch is the plane y=0. Hills and the lift works lie wholly
// beyond the 4200 x 5000 m restricted range. No fake obstacles on the course.
function surveyPlateau(scene){
  scene.fog=new T.FogExp2(0xf2bb98,.000112);
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=1024;
  const c=sheet.getContext('2d');
  let word=47132;
  function noise(){return (word=Math.imul(1664525,word)+1013904223>>>0)/4294967296;}
  c.fillStyle='#473f45';c.fillRect(0,0,1024,1024);
  for(let i=0;i<16;i++)for(let j=0;j<16;j++){
    const x=i*64,z=j*64,t=Math.floor(noise()*18);
    c.fillStyle='rgb('+(149+t)+','+(98+t)+','+(76+t)+')';
    c.fillRect(x+1,z+1,63,63);
    c.fillStyle='#704e42';c.fillRect(x+3,z+2,58,1);
    if(!(i%3)&&j%3===1){
      c.fillStyle='#e3b284';
      for(let k=0;k<4;k++)c.fillRect(x+3+5*k,z+53,3,7);
    }
  }
  // Concrete repair patches, asphalt haul roads, chevrons and lane lights.
  for(let r=0;r<1300;r++){
    c.fillStyle=r%2?'#45293124':'#ecc69623';
    c.fillRect(noise()*1024,noise()*1024,18+noise()*90,1+noise()*5);
  }
  for(let i=0;i<2;i++){
    c.translate(1024,0);c.rotate(Math.PI/2);
    c.fillStyle='#484958';c.fillRect(463,0,98,1024);
    c.fillStyle='#f8c579';c.fillRect(465,0,3,1024);c.fillRect(556,0,3,1024);
    for(let j=0;j<32;j++){
      c.fillStyle='#e7dcc2';c.fillRect(511,j*32,2,16);
      c.fillStyle='#a4f6ff';c.fillRect(457,32*j,4,4);c.fillRect(563,j*32,4,4);
    }
    c.lineWidth=4;c.strokeStyle='#edb86b';
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(475,278+j*16);c.lineTo(512,294+j*16);
      c.lineTo(549,278+j*16);c.stroke();
    }
  }
  const map=new T.CanvasTexture(sheet);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(28,28);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  const pad=new T.Mesh(new T.PlaneGeometry(28672,28672),new T.MeshBasicMaterial({map}));
  pad.rotation.x=-Math.PI/2;
  scene.add(pad);
  const strata=document.createElement('canvas');
  strata.width=strata.height=256;
  const rock=strata.getContext('2d');
  for(let y=0;y<256;){
    const h=2+Math.floor(noise()*19);
    const tone=Math.floor(100+noise()*80+(1-y/256)*60);
    rock.fillStyle='rgb('+tone+','+tone+','+tone+')';
    rock.fillRect(0,y,256,h);
    for(let i=0;i<100;i++){
      rock.fillStyle=i%3?'#ffe9b428':'#47232b22';
      rock.fillRect(noise()*256,y+noise()*h,1+noise()*20,noise()*3);
    }
    y+=h;
  }
  const stone=new T.CanvasTexture(strata);
  const mesa=new T.InstancedMesh(new T.CylinderGeometry(.52,1,1,7),new T.MeshLambertMaterial({map:stone}),176);
  const matrix=new T.Matrix4();
  for(let i=0;i<mesa.count;i++){
    const a=i*2.4,d=7850+noise()*3550,r=360+noise()*800;
    const h=460+noise()*1500+Math.sin(a*4)*345;
    const p=new V(Math.sin(a)*d,h*.48,Math.cos(a)*d);
    mesa.setMatrixAt(i,matrix.compose(p,new Q().setFromAxisAngle(up,a),new V(r,h,r)));
    mesa.setColorAt(i,new T.Color([0x984a38,0xe9955c,0xaa5647,0xb7633f][i%4]));
  }
  scene.add(mesa);
  return ()=>{
    map.dispose();stone.dispose();mesa.dispose();
    for(const object of [pad,mesa]){
      object.removeFromParent();
      object.geometry.dispose();
      object.material.dispose();
    }
  };
}

// Shared instance buffers in capital-view are bounded. Draw the regular
// ships and effects first. Excess scenery can never evict a gameplay cue.
export function operationSector(scene,assignment,planet,{metal,signal,plume,spark}){
  const release=assignment.surface?surveyPlateau(scene):null;
  const origin=new V(),basis=new Q();
  function city(){
    for(let i=0;i<24;i++){
      const a=i*phase/24,r=6650,centre=new V(r*Math.sin(a),0,r*Math.cos(a));
      const turn=new Q().setFromAxisAngle(up,a);
      const at=(x,y,z=0)=>new V(x,y,z).applyQuaternion(turn).add(centre);
      const h=(i%3===0?835:320)+145*Math.cos(i*79);
      metal.add(at(0,h/2),turn,155,h,140,ink);
      metal.add(at(0,h*.64),turn,214,111,172,clay);
      metal.add(at(0,h-62),turn,270,108,225,0x92a9b7);
      metal.add(at(0,h+112),turn,15,255,15,ink);
      metal.add(at(0,55),turn,252,110,231,0xa96a4e);
      for(const sign of [-1,1]){
        metal.add(at(86*sign,h*.31),turn,32,h*.58,52,0xc6a084);
        signal.add(at(0,h-65,-114*sign),turn,203,12,15,gold);
      }
      metal.add(at(185,78),turn,170,156,260,0x814a35);
      metal.add(at(-210,136),turn,226,272,310,0x6e4338);
      signal.add(at(0,h-34,-114),turn,260,18,8,ice);
      signal.add(at(0,h+244),turn,24,25,24,gold);
      spark(at(0,h+244),100,gold);
      if(i%3===0){
        metal.add(at(0,h+75),turn,545,35,35,ink);
        for(const side of [-1,1]){
          metal.add(at(side*203,(h+70)*.5),turn,28,h+70,28,ink);
          signal.add(at(side*203,h+96),turn,29,20,27,gold);
        }
      }
    }
  }
  function draw({goal,hold},time,camera){
    if(release)city();
    if(!goal||['extract','escort','intercept','subsystem'].includes(goal.kind))return;
    const p=origin.fromArray(goal.pos),r=goal.radius;
    const floor=release?0:p.y;
    const tint=hold>0?mint:gold;
    const pulse=.8+.2*Math.cos(time*4);
    // Four split brackets describe a volume, never a station ring.
    for(let i=0;i<4;i++){
      const a=i*phase/4+time*.085;
      basis.setFromAxisAngle(up,a);
      const at=(x,y,z)=>new V(x,y,z).applyQuaternion(basis).add(p);
      for(const sign of [-1,1]){
        const q=basis.clone().multiply(new Q().setFromAxisAngle(forward,sign*.65));
        signal.add(at(r*.98,0,sign*5),q,3,31,3,tint,.92);
      }
      spark(at(r*.98,0,0),36,tint,pulse);
      const stem=at(.55*r,0,0),height=stem.y-floor;
      if(height>0){
        plume.add(new V(stem.x,floor+height*.5,stem.z),basis,2,height,2,tint,.5);
        signal.add(new V(stem.x,floor+1,stem.z),basis,19,2,19,ice);
      }
    }
    // The lit facsimile at the centre represents the object being scanned.
    // The scanner has no hidden collision volume inside its working radius.
    // Fade the marker out before it crosses either camera. A pilot must
    // still be able to see the real convoy throughout the transfer.
    const size=Math.min(35,r*.23,Math.max(0,camera.distanceTo(p)-30)*.12);
    if(size<1)return;
    const hologram=(x,y,z,w,h,d,c)=>{
      const q=new Q().setFromAxisAngle(up,time*.38+.4);
      const centre=new V(x,y,z).multiplyScalar(size).applyQuaternion(q).add(p);
      signal.add(centre,q,w*size,h*size,d*size,c,.85);
    };
    if(goal.kind==='deposit'){
      for(let i=-1;i<=1;i++){
        const height=i===0?1.65:1;
        hologram(.42*i,height/2-.65,0,.21,height,.21,i===0?ice:tint);
      }
    }else if(goal.kind==='relay'||goal.kind==='beacon'){
      hologram(0,0,0,.14,1.65,.14,ice);
      for(const i of [-1,1]){
        hologram(.45*i,-.2,0,.7,.6,.07,blue);
        hologram(.45*i,0,0,.7,.045,.12,tint);
      }
    }else{
      const payload=goal.kind==='cargo'||goal.kind==='wreck'||goal.kind==='factory';
      const z=payload?.46:.04;
      for(const side of [-1,1]){
        hologram(side*.51,0,0,.065,1.48,z*2,tint);
        hologram(0,side*.72,0,1.08,.065,z*2,tint);
        for(let i=0;i<4;i++)hologram(0,.43-.21*i,z*side,.71-.14*(i%2),.09,.048,ice);
      }
    }
    spark(p,3*size,tint,.5*pulse);
  }
  return {planet:palette[assignment.system]??planet,draw,dispose:()=>release?.()};
}
