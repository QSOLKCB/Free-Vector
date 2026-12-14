// SPDX-License-Identifier: Apache-2.0
// The service gate is projected light. The charted surface settlement
// below it remains solid. Only the central rim marks the docking plane.
import * as T from '../vendor/three/three.module.min.js';
import { PORTS } from './ports.js';

function paint(width,height,draw){
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  draw(canvas.getContext('2d'));
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function dial(){
  return paint(1024,1024,c=>{
    c.translate(512,512);
    const tau=2*Math.PI;
    function arc(r,w,col,a=0,b=tau){
      c.strokeStyle=col;
      c.lineWidth=w;
      c.beginPath();c.arc(0,0,r,a,b);c.stroke();
    }
    const glow=c.createRadialGradient(0,0,300,0,0,510);
    for(const [p,alpha] of [[0,0],[.31,.55],[.42,.18],[1,0]])
      glow.addColorStop(p,'rgba(49,246,255,'+alpha+')');
    c.fillStyle=glow;
    c.fillRect(-512,-512,1024,1024);
    arc(360,12,'#d6ffff');
    arc(375,4,'#3effff');
    for(let i=0;i<12;i++){
      c.rotate(tau/12);
      arc(403,42,'#071a2cda',-.231,.231);
      arc(392,7,'#6ffbff',-.197,.197);
      arc(421,2,'#fff',-.224,.224);
      arc(410,6,'#08a8cc',.02,.197);
      for(let k=0;k<7;k++){
        const a=-.2+k*.025;
        arc(410,9,k<2?'#ffbf5e':'#5ca3bb',a,a+.013);
      }
      if(i%3!==2)continue;
      arc(449,33,'#062334',-.136,.136);
      arc(469,4,'#99ffff',-.136,.136);
      c.fillStyle='#fdc667';
      for(const side of [-1,1])c.fillRect(439,side*41-6,20,12);
      c.fillStyle='#abe8f1';
      for(let k=-2;k<=2;k++)c.fillRect(439,9*k-2,18,4);
    }
  });
}

function sign(leg){
  return paint(1024,160,c=>{
    c.beginPath();
    for(const [x,y] of [[0,0],[1024,0],[988,125],[920,125],[880,160],[144,160],[104,125],[36,125]])
      c.lineTo(x,y);
    c.closePath();c.fillStyle='#082033ef';c.fill();
    c.fillStyle='#75f7ff';c.fillRect(0,0,1024,9);
    c.textAlign='center';
    c.font='bold 75px sans-serif';
    c.fillStyle='#ffffff';
    c.fillText(leg.dock.name.toUpperCase(),512,88,870);
    c.fillStyle='#7af5ff';c.font='bold 37px monospace';
    const code=PORTS[leg.to].faction.toUpperCase();
    c.fillText(code+'   /   SERVICE GATE   /   '+leg.dock.pos[1]+' M',512,139,698);
  });
}

export function createPortView(scene,leg){
  const group=new T.Group();
  const mats=new Set(),geos=new Set();
  function surface(geo,options,root=group){
    const mat=new T.MeshBasicMaterial({fog:false,transparent:true,side:T.DoubleSide,
      depthWrite:false,...options});
    const mesh=new T.Mesh(geo,mat);
    mats.add(mat);geos.add(geo);root.add(mesh);
    return mesh;
  }
  scene.add(group);
  const {dock,field}=leg;
  const gate=new T.Group();
  gate.position.fromArray(dock.pos);
  gate.rotation.y=Math.atan2(dock.normal[0],dock.normal[2]);
  gate.scale.setScalar(dock.radius);
  group.add(gate);
  const size=1024/360;
  const wheel=surface(new T.PlaneGeometry(size,size),{map:dial()},gate);
  const banner=surface(new T.PlaneGeometry(2.8,.4375),{map:sign(leg)});
  banner.position.copy(gate.position);
  banner.position.y+=1.63*dock.radius;
  banner.scale.setScalar(dock.radius);

  // Narrow edge line remains visible even on an oblique return approach.
  const rim=surface(new T.TorusGeometry(1,.016,6,80),{color:0xfaffff},gate);
  const ticks=[];
  for(const dir of [-1,1]){
    const strip=new T.RingGeometry(1.27,1.293,32,1,0,.73);
    for(let k=0;k<4;k++){
      const tick=surface(strip,{color:0x5fffff},gate);
      tick.position.z=dir*.24;
      tick.rotation.z=k*Math.PI/2;
      ticks.push(tick);
    }
  }
  let marker,cache;
  if(field){
    marker=new T.Group();
    group.add(marker);
    marker.position.fromArray(field.pos);
    marker.scale.setScalar(field.radius);
    const loop=new T.TorusGeometry(1,.034,6,60);
    for(let i=0;i<3;i++){
      const line=surface(loop,{color:i===0?0xffbd40:0xffedaf,opacity:i===0?1:.55},marker);
      line.rotation.y=i*Math.PI/3;
    }
    const salvage=leg.mission.kind==='salvage';
    cache=surface(salvage?new T.BoxGeometry(.39,.31,.31):new T.OctahedronGeometry(.39),
      {color:0xff9c36,opacity:.73},marker);
    const edges=new T.EdgesGeometry(cache.geometry);
    const outline=new T.LineBasicMaterial({color:0xfff8c0,fog:false,transparent:true,depthWrite:false});
    geos.add(edges);mats.add(outline);
    cache.add(new T.LineSegments(edges,outline));
  }
  return {
    update(camera,time){
      gate.visible=gate.position.distanceTo(camera.position)<8700;
      banner.visible=gate.visible&&leg.cleared;
      banner.quaternion.copy(camera.quaternion);
      wheel.material.color.setHex(leg.cleared?0xffffff:0x5d6871);
      rim.material.color.setHex(leg.cleared?0xfaffff:0xff693b);
      for(const [i,tick] of ticks.entries()){
        tick.visible=leg.cleared;
        tick.rotation.z=(i%4)*Math.PI/2+time*(i<4?.49:-.49);
      }
      if(marker){
        marker.visible=!leg.cleared;
        marker.rotation.set(.28,time*.44,0);
        cache.rotation.set(.4,time,.38);
      }
    },
    dispose(){
      group.removeFromParent();
      for(const mat of mats){mat.map?.dispose();mat.dispose();}
      for(const geo of geos)geo.dispose();
    }
  };
}
