// The renderer consumes the same sealed boxes as the hull and projectile queries.
// Subtract abutting rectangles to keep only exposed faces. Touching excavated
// volumes choose the interior material. There is no separately drawn cave shell.
import * as T from '../vendor/three/three.module.min.js';
import { wallVertex, wallFragment, machineVertex, machineFragment } from './depth-materials.js';

const palettes={
  rift:    [0xff8e37,0x51e3ff,0x995940,0x1f354e,'GLASSWING','01  /  FREIGHT EXCHANGE'],
  iron:    [0x80ffc6,0xffad45,0x7f5c4a,0x23444d,'HELIX DEEPWORKS','02  /  RESTRICTED ACCESS'],
  ash:     [0xff5726,0xffd054,0x4a3c40,0x4f2433,'INFERNO','03  /  THERMAL CONTROL'],
  glass:   [0xc8a5ff,0x53fffa,0xc38e6e,0x39345c,'BLACKGLASS','04  /  EXTRACTION SHAFT'],
  verdant: [0x30ffec,0x99ff69,0x507a78,0x184650,'SILENT RESERVOIR','05  /  SPILLWAY CONTROL']
};
const kinds=Object.keys(palettes);
const color=hex=>new T.Color(hex).convertLinearToSRGB();
const machines=['lift','piston','shutter','conduit','turbine','barrier','pedestal'];
const V=T.Vector3;
const showRanges={retro:5600,classic:6600,high:8400,ultra:9800};

// A compact two-colour stencil atlas for all five local wayfinding systems.
// R, G and B distinguish lettering, identity colour and negative space.
function stencils(){
  if(typeof document==='undefined')return new T.Texture();
  const c=document.createElement('canvas');
  c.width=c.height=1024;
  const ctx=c.getContext('2d');
  const labels=kinds.map(id=>palettes[id].slice(4)).concat([
    ['EXIT','SURFACE   /   FLIGHT CLEARANCE'],
    ['AUXILIARY','MAINTENANCE    /    LOCAL ACCESS'],
    ['KEEP CLEAR','MOVING MACHINERY']
  ]);
  for(let i=0;i<labels.length;i++){
    ctx.save();
    ctx.translate(0,128*i);
    ctx.fillStyle='#010001';
    ctx.fillRect(0,0,1024,128);
    ctx.fillStyle='#00ff00';
    ctx.fillRect(0,6,11,116);
    ctx.fillRect(1013,6,11,116);
    ctx.fillRect(155,10,370,5);
    // Inverted delta with split wing. The industrial prefixes change by site.
    ctx.beginPath();
    for(const [x,y] of [[28,23],[129,23],[85,107],[85,66],[104,41],[54,41],[72,66],[72,107]])
      ctx.lineTo(x,y);
    ctx.fill();
    ctx.font='bold 27px monospace';
    ctx.fillText(labels[i][1],546,29,440);
    ctx.fillStyle='#ff0000';
    ctx.font='900 86px sans-serif';
    ctx.fillText(labels[i][0],153,109,837);
    ctx.restore();
  }
  const atlas=new T.CanvasTexture(c);
  atlas.anisotropy=4;
  return atlas;
}

function difference(parts,box,u,v){
  const remaining=[];
  for(const r of parts){
    const [x,y,X,Y]=r;
    const a=Math.max(x,box.min[u]), b=Math.max(y,box.min[v]);
    const c=Math.min(X,box.max[u]), d=Math.min(Y,box.max[v]);
    if(a>=c||b>=d){remaining.push(r);continue;}
    if(x<a)remaining.push([x,y,a,Y]);
    if(X>c)remaining.push([c,y,X,Y]);
    if(y<b)remaining.push([a,y,c,b]);
    if(Y>d)remaining.push([a,d,c,Y]);
  }
  return remaining;
}

export function surfaces(f){
  const coords=[],normals=[],coats=[],indices=[];
  for(let axis=0;axis<3;axis++)for(const side of [1,-1]){
    const u=(axis+1)%3, v=(axis+2)%3;
    const back=side===1?'min':'max', front=side===1?'max':'min';
    const neighbours=new Map();
    for(const box of f.boxes){
      const h=box[back][axis];
      if(!neighbours.has(h))neighbours.set(h,[]);
      neighbours.get(h).push(box);
    }
    for(const box of f.boxes){
      const h=box[front][axis];
      let parts=[[box.min[u],box.min[v],box.max[u],box.max[v]]];
      for(const other of neighbours.get(h)??[]){
        parts=difference(parts,other,u,v);
        if(!parts.length)break;
      }
      for(const [x,y,X,Y] of parts){
        // Classify by which side of the air/rock interface faces the pilot.
        const air=f.voids.some(q=>q.min[u] < X && q.max[u] > x && q.min[v] < Y && q.max[v] > y &&
          (side===1?q.min[axis]<=h&&h<q.max[axis]:q.min[axis]<h&&h<=q.max[axis]));
        const first=coords.length/3;
        const n=[0,0,0],p=[0,0,0];
        n[axis]=side;
        p[axis]=h;
        for(const [a,b] of [[x,y],[X,y],[X,Y],[x,Y]]){
          p[u]=a;p[v]=b;
          coords.push(...p);normals.push(...n);coats.push(box.role==='pier'?2:air?1:0);
        }
        if(side===1)indices.push(first,first+1,first+2,first+2,first+3,first);
        else indices.push(first,first+3,first+2,first+2,first+1,first);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('dug',new T.Float32BufferAttribute(coats,1));
  g.setIndex(indices);
  g.computeBoundingSphere();
  return g;
}

function opening(p){
  const n=new V(...p.normal);
  const size=new V(Math.abs(n.z)*p.width,p.height,Math.abs(n.x)*p.width);
  return new T.Box3().setFromCenterAndSize(new V(...p.pos),size);
}

function sector(f,shared){
  const [accent,light,rock,mist]=palettes[f.id];
  const portals=f.portals.map(p=>new T.Vector4(...p.pos,p.width/2));
  const halfHeight=f.portals.map(p=>p.height*.5);
  while(portals.length<3){
    portals.push(new T.Vector4(1e5,1e5,1e5,0));
    halfHeight.push(0);
  }
  const uniforms={
    ...shared,accent:{value:color(accent)},lightBand:{value:color(light)},rock:{value:color(rock)},
    mist:{value:color(mist)},origin:{value:new V(...f.centre)},district:{value:kinds.indexOf(f.id)},
    portal:{value:portals},rise:{value:halfHeight},hub:{value:new V(...f.nodes.hub)},
    vault:{value:new V(...f.nodes.arena)}
  };
  const hull=new T.Mesh(surfaces(f),new T.ShaderMaterial({
    uniforms,vertexShader:wallVertex,fragmentShader:wallFragment
  }));
  hull.name='Excavation/'+f.id;
  hull.renderOrder=-5;
  const group=new T.Group();
  group.name=f.name;
  group.add(hull);
  const bounds=new T.Box3(new V(...f.bounds.min),new V(...f.bounds.max)).expandByScalar(200);
  const openings=f.portals.map(opening);
  return {group,bounds,openings,hull};
}

// The solids remain in world coordinates. Moving parts are rebuilt directly
// from their current closed intervals each frame, even in a frozen photo.
function machinery(shared){
  const g=new T.BoxGeometry(1,1,1);
  const material=new T.ShaderMaterial({uniforms:shared,vertexShader:machineVertex,fragmentShader:machineFragment});
  const capacity=96;
  const types=new T.InstancedBufferAttribute(new Float32Array(capacity),1);
  g.setAttribute('machineType',types);
  const mesh=new T.InstancedMesh(g,material,capacity);
  mesh.name='Moving works';
  mesh.count=0;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const m=new T.Matrix4();
  function sync(parts,position,limit){
    mesh.count=0;
    for(const b of parts){
      const [x,y,z]=b.min,[X,Y,Z]=b.max;
      const cx=(x+X)*.5,cy=(y+Y)*.5,cz=(z+Z)*.5;
      if((cx-position.x)**2+(cy-position.y)**2+(cz-position.z)**2>limit**2)continue;
      const i=mesh.count++;
      if(i>=capacity)throw new RangeError('Underground machinery budget exceeded');
      m.makeScale(X-x,Y-y,Z-z).setPosition(cx,cy,cz);
      mesh.setMatrixAt(i,m);
      types.setX(i,machines.indexOf(b.role));
    }
    mesh.visible=!!mesh.count;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=types.needsUpdate=true;
  }
  return {mesh,sync};
}

export function createDepthView(scene,facilities,stone){
  const root=new T.Group(), atlas=stencils();
  root.name='Below Cinder Reach';
  const shared={graded:{value:false},skyTint:{value:new T.Color()},atlas:{value:atlas},stone:{value:stone},haze:{value:new T.Color()},density:{value:0},
    clock:{value:0},detail:{value:1},alarm:{value:0},lighting:{value:1},hero:{value:new V()},
    beam:{value:new V()},guide:{value:new V()},danger:{value:0},surge:{value:0}};
  const drive=machinery(shared);
  const stations=new Map();
  const vp=new T.Matrix4(), frustum=new T.Frustum();
  const volume=new T.Box3();
  let solids,parts,closed=false,disposed=false,visible=0,triangles=0;
  root.add(drive.mesh);
  scene.add(root);

  function update(g,camera,opts,flow,airTint){
    shared.graded.value=!!airTint;
    if(airTint)shared.skyTint.value.copy(airTint);
    const {under:u}=g;
    const range=showRanges[opts.quality]??showRanges.high;
    shared.haze.value.copy(scene.fog.color).convertLinearToSRGB();
    shared.density.value=Math.max(scene.fog.density,2.2/range);
    shared.clock.value=flow;
    shared.alarm.value=u.alarm?1:0;
    shared.detail.value=({retro:0,classic:1,high:2,ultra:3})[opts.quality]??2;
    shared.lighting.value=opts.bloom===false?.38:1;
    shared.hero.value.fromArray(g.pos);
    shared.beam.value.set(0,0,-1).applyQuaternion(camera.quaternion);
    shared.guide.value.fromArray(opts.markers===false?g.pos:facilities[u.near]?.nodes[u.guide]??g.pos);
    shared.danger.value=u.warning?1:0;
    shared.surge.value=u.surge!=null&&u.surge<200?1:0;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    closed=false;visible=0;triangles=0;
    for(const f of Object.values(facilities)){
      volume.min.fromArray(f.bounds.min);
      volume.max.fromArray(f.bounds.max);
      const far=volume.distanceToPoint(camera.position)>range+500;
      if(!stations.has(f.id)&&!far){
        const s=sector(f,shared);
        root.add(s.group);
        stations.set(f.id,s);
      }
      const s=stations.get(f.id);
      if(!s)continue;
      s.group.visible=s.bounds.distanceToPoint(camera.position)<=range&&frustum.intersectsBox(s.bounds);
      if(!s.group.visible)continue;
      visible++;
      triangles+=s.hull.geometry.index.count/3;
      // If the camera is strictly inside an admitted void, every line of
      // sight to the outdoors must intersect an exterior portal rectangle.
      if(f.voids.some(b=>camera.position.x>b.min[0]&&camera.position.x<b.max[0]&&
         camera.position.y>b.min[1]&&camera.position.y<b.max[1]&&
         camera.position.z>b.min[2]&&camera.position.z<b.max[2])){
        closed=!s.openings.some(b=>frustum.intersectsBox(b));
      }
    }
    if(solids!==g.boxes){
      solids=g.boxes;
      parts=solids.filter(b=>b.facility&&machines.includes(b.role));
    }
    drive.sync(parts,camera.position,range+500);
    return closed;
  }

  function dispose(){
    if(disposed)return;
    disposed=true;
    root.removeFromParent();
    for(const {hull} of stations.values()){
      hull.geometry.dispose();
      hull.material.dispose();
    }
    drive.mesh.geometry.dispose();
    drive.mesh.material.dispose();
    drive.mesh.dispose();
    atlas.dispose();
    stations.clear();root.clear();
  }
  return {update,dispose,stats:()=>({resident:stations.size,visible,triangles,parts:drive.mesh.count,closed})};
}
