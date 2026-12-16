// SPDX-License-Identifier: Apache-2.0
// The service gate is projected light. The charted surface settlement
// below it remains solid. Only the central rim marks the docking plane.
import * as T from '../vendor/three/three.module.min.js';
import { STATIONS } from './worlds.js';
import {tenants,cutaway,beaconColor} from './enterprise-view.js';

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

// Four non-solid rows of fixed arrows on each side of the orbital plane.
// Keep the central aperture clear and share one draw across the whole lane.
function approachLights(){
  const vertices=[];
  for(const direction of [-1,1])for(let i=1;i<=4;i++)for(let k=0;k<4;k++){
    const angle=k*Math.PI/2;
    const point=(r,t,z)=>vertices.push(r*Math.cos(angle)-t*Math.sin(angle),
      r*Math.sin(angle)+t*Math.cos(angle),direction*z);
    const z=.76*i,r=1.14+i*.07;
    for(const side of [-1,1]){
      point(r,0,z-.12);point(r+.048,side*.106,z+.08);point(r+.016,0,z-.03);
      point(r+.016,0,z-.03);point(r+.048,side*.106,z+.08);point(r+.059,side*.106,z+.17);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  return geometry;
}

function sign(dock){
  return paint(1024,160,c=>{
    c.beginPath();
    for(const [x,y] of [[0,0],[1024,0],[988,125],[920,125],[880,160],[144,160],[104,125],[36,125]])
      c.lineTo(x,y);
    c.closePath();c.fillStyle='#082033ef';c.fill();
    c.fillStyle='#75f7ff';c.fillRect(0,0,1024,9);
    c.textAlign='center';
    c.font='bold 75px sans-serif';
    c.fillStyle='#ffffff';
    c.fillText(dock.name.toUpperCase(),512,88,870);
    c.fillStyle='#7af5ff';c.font='bold 37px monospace';
    const code=dock.orbital?'ORBITAL':STATIONS[dock.port].faction.toUpperCase();
    c.fillText(code+'   /   SERVICE GATE   /   '+dock.pos[1]+' M',512,139,698);
  });
}

function register(rows){
  return paint(1024,rows.length*62+12,c=>{
    c.fillStyle='#051628ef';
    c.fillRect(0,0,1024,c.canvas.height);
    for(const [index,f] of rows.entries()){
      const y=index*62+6;
      c.fillStyle='#'+beaconColor(f).toString(16).padStart(6,'0');
      c.fillRect(0,y,11,53);
      c.textAlign='right';
      c.font='bold 36px sans-serif';
      c.fillText((f.site?(f.site.work?'BUILDING':f.site.kind+' '+f.site.modules.length+'/4'):f.status).toUpperCase(),1002,y+40,375);
      c.textAlign='left';
      c.fillStyle='#f2fcff';
      c.font='bold 41px monospace';
      // The full title remains in the desk. Use its location and a compact
      // captain mark on the approach, where a 32-digit ID is unreadable.
      c.fillText((f.id+' · '+f.owner.slice(-4)).toUpperCase(),30,y+41,570);
    }
  });
}

export function createPortView(scene,leg,enterprise){
  const group=new T.Group();
  const mats=new Set(),geos=new Set(),previews=[];
  function surface(geo,options,root=group){
    const mat=new T.MeshBasicMaterial({fog:false,transparent:true,side:T.DoubleSide,
      depthWrite:false,...options});
    const mesh=new T.Mesh(geo,mat);
    mats.add(mat);geos.add(geo);root.add(mesh);
    return mesh;
  }
  scene.add(group);
  // Every open port has the same physical aperture. The chosen one
  // carries the approach lights. Labels remain readable on return passes.
  const projection=dial(), size=1024/360, disc=new T.PlaneGeometry(size,size);
  const plaque=new T.PlaneGeometry(2.8,.4375);
  const torus=new T.TorusGeometry(1,.016,6,80);
  const gates=leg.gates.map(dock=>{
    const gate=new T.Group();
    gate.position.fromArray(dock.pos);
    gate.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...dock.normal).normalize());
    gate.scale.setScalar(dock.radius);
    group.add(gate);
    const wheel=surface(disc,{map:projection},gate);
    const banner=surface(plaque,{map:sign(dock)});
    banner.position.copy(gate.position);
    const lift=new T.Vector3(0,1.63*dock.radius,0).applyQuaternion(gate.quaternion);
    if(!dock.orbital&&lift.y<0)lift.negate();
    banner.position.add(lift);
    banner.scale.setScalar(dock.radius);
    const rim=surface(torus,{color:0xfaffff},gate);
    const lane=dock.orbital?surface(approachLights(),{color:0x77ffff},gate):null;
    const rows=tenants(enterprise,dock.port);
    let board;
    if(rows.length){
      board=new T.Group();
      group.add(board);
      const preview=cutaway(rows);
      previews.push(preview);
      board.add(preview);
      geos.add(preview.geometry);
      mats.add(preview.material);
      const labels=register(rows),width=3.2,height=width*labels.image.height/labels.image.width;
      const serials=surface(new T.PlaneGeometry(width,height),{map:labels},board);
      serials.position.y=-.72-height/2;
      board.scale.setScalar(dock.radius);
      // Keep the entire billboard outside even the projected guide lights
      // regardless of camera roll. No part of the board arms a crossing.
      const bound=Math.max(2,Math.hypot(width/2,.72+height));
      const axis=dock.orbital?lift.clone().negate():new T.Vector3(...dock.normal).cross(new T.Vector3(0,1,0));
      if(!axis.lengthSq())axis.copy(lift).negate();
      board.position.copy(gate.position).addScaledVector(axis.normalize(),(1.6+bound)*dock.radius);
    }
    return {gate,wheel,banner,rim,dock,lane,board};
  });

  const ticks=[];
  const guides=new T.Group();
  group.add(guides);
  for(const dir of [-1,1]){
    const strip=new T.RingGeometry(1.27,1.293,32,1,0,.73);
    for(let k=0;k<4;k++){
      const tick=surface(strip,{color:0x5fffff},guides);
      tick.position.z=dir*.24;
      tick.rotation.z=k*Math.PI/2;
      ticks.push(tick);
    }
  }
  function beacon(kind,color){
    const marker=new T.Group();
    group.add(marker);
    const loop=new T.TorusGeometry(1,.034,6,60);
    for(let i=0;i<3;i++){
      const line=surface(loop,{color:i===0?color:0xfff8dd,opacity:i===0?1:.55},marker);
      line.rotation.y=i*Math.PI/3;
    }
    const geo=kind==='salvage'?new T.BoxGeometry(.39,.31,.31):
      kind==='survey'?new T.OctahedronGeometry(.39):new T.IcosahedronGeometry(.34);
    const cache=surface(geo,{color,opacity:.73},marker);
    const edges=new T.EdgesGeometry(geo);
    const outline=new T.LineBasicMaterial({color:0xfff8c0,fog:false,transparent:true,depthWrite:false});
    geos.add(edges);mats.add(outline);
    cache.add(new T.LineSegments(edges,outline));
    return (field,time)=>{
      marker.visible=!!field;
      if(!field)return;
      marker.position.fromArray(field.pos);
      marker.scale.setScalar(field.radius);
      marker.rotation.set(.28,time*.44,0);
      cache.rotation.set(.4,time,.38);
    };
  }
  const signals=new Map();
  if(leg.field)signals.set(leg.mission.kind,beacon(leg.mission.kind,0xffbd40));
  if(!leg.mission){
    for(const [kind,color] of [['survey',0x4cfff0],['salvage',0xffc342],['cache',0xf88aff]])
      signals.set(kind,beacon(kind,color));
  }
  return {
    update(camera,time){
      for(const {gate,dock,banner,wheel,rim,lane,board} of gates){
        const selected=dock===leg.dock;
        const armed=dock.port!==leg.from||leg.departed;
        gate.visible=armed&&gate.position.distanceTo(camera.position)<8700;
        banner.visible=gate.visible&&leg.cleared;
        if(banner.visible)banner.quaternion.copy(camera.quaternion);
        if(board){
          board.visible=banner.visible&&gate.position.distanceToSquared(camera.position)<4600**2;
          if(board.visible)board.quaternion.copy(camera.quaternion);
        }
        wheel.material.color.setHex(!leg.cleared?0x5d6871:selected?0xffffff:0x96dbe1);
        rim.material.color.setHex(!leg.cleared?0xff693b:selected?0xfaffff:0x72e2ff);
        if(lane){
          lane.visible=leg.cleared;
          lane.material.opacity=.80+.19*Math.sin(time*4);
        }
        if(selected){
          guides.visible=gate.visible&&leg.cleared;
          guides.position.copy(gate.position);
          guides.rotation.copy(gate.rotation);
          guides.scale.copy(gate.scale);
        }
      }
      for(const [i,tick] of ticks.entries())tick.rotation.z=(i%4)*Math.PI/2+time*(i<4?.49:-.49);
      const field=leg.mission?(!leg.cleared&&leg.field):leg.signal;
      const kind=leg.mission?.kind??field?.kind;
      for(const [key,update] of signals)update(key===kind?field:null,time);
    },
    dispose(){
      group.removeFromParent();
      for(const preview of previews)preview.dispose();
      const maps=new Set();
      for(const mat of mats){if(mat.map)maps.add(mat.map);mat.dispose();}
      for(const map of maps)map.dispose();
      for(const geo of geos)geo.dispose();
    }
  };
}
