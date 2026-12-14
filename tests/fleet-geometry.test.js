// SPDX-License-Identifier: Apache-2.0
import { test, expect } from 'bun:test';
import { Vector3, Triangle, Quaternion, PerspectiveCamera, OrthographicCamera } from '../vendor/three/three.core.min.js';
import { FLEET } from '../src/fleet.js';
import { ENVELOPES, hardpoints, chaseDistance } from '../src/fleet-geometry.js';
import { HULL, hullSweep } from '../src/hull.js';
import { inspectionBounds } from '../src/ship-preview.js';
import { createShip } from '../src/ship.js';

function build(id) {
  const previous = globalThis.document;
  const context = new Proxy({}, { get: () => () => context });
  globalThis.document = {createElement: () => ({getContext: () => context})};
  try {
    return createShip(id);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
}

const inBox = (p, box) => p.every((x,i) => x>=box.min[i] && x<=box.max[i]);
function corners({ min, max }) {
  return Array.from({ length: 8 }, (_, k) => min.map((x, j) => k & (1 << j) ? max[j] : x));
}

// Split convex patches until each whole polygon fits a single solid box.
// Merely checking the original vertices would miss an uncovered triangle interior.
function covered(points, planes, boxes) {
  if (boxes.some(box => points.every(p => inBox(p,box)))) {
    return true;
  }
  for (let i = 0; i < planes.length; i++) {
    const [axis, cut] = planes[i];
    if (!points.some(p => p[axis] < cut) || !points.some(p => p[axis] > cut)) continue;
    const left = [], right = [];
    points.forEach((p, k) => {
      const q = points[(k + 1) % points.length];
      const a = p[axis] - cut, b = q[axis] - cut;
      if (a <= 0) left.push(p);
      if (a >= 0) right.push(p);
      if (a * b < 0) {
        const meet = p.map((v, j) => v + (q[j] - v) * a / (a - b));
        left.push(meet);
        right.push(meet);
      }
    });
    return covered(left, planes.slice(i + 1), boxes) && covered(right, planes.slice(i + 1), boxes);
  }
  return false;
}

// A witness vertex for the entire cell. The cell radius accounts for every
// point between cell centres, so this is a spatial upper bound, not a sample.
function maxOverreach(vertices, boxes) {
  let worst = 0;
  for (const { min, max } of boxes) {
    const count = max.map((x, i) => Math.ceil((x - min[i]) / .9));
    const width = max.map((x, i) => (x - min[i]) / count[i]);
    const radius = Math.hypot(...width) / 2;
    for (let i = 0; i < count[0]; i++) {
      for (let j = 0; j < count[1]; j++) {
        for (let k = 0; k < count[2]; k++) {
          const [x, y, z] = [i, j, k].map((n, d) => min[d] + (n + .5) * width[d]);
          let best = Infinity;
          for (const v of vertices) {
            best = Math.min(best, (v[0]-x)**2 + (v[1]-y)**2 + (v[2]-z)**2);
          }
          worst = Math.max(worst, Math.sqrt(best) + radius);
        }
      }
    }
  }
  return worst;
}

const planes = [[2, -4.52], [2, -3], [1, 1.15], [2, .08],
  ...[-6,-4.8,-3.45,-3,-1.4,1.4,3,3.45,4.8,6].map(x => [0, x])];
const ids = Object.keys(FLEET);

test('all ten flight models use distinct silhouettes, complete triangle coverage and valid fixtures', () => {
  const dimensions = new Set();
  for (const id of ids) {
    const {boxes, radius} = ENVELOPES[id] ?? {boxes:HULL, radius:9.1};
    const mounts = hardpoints(id);
    expect(new Set(mounts.map(p=>p.join(','))).size).toBe(FLEET[id].mounts);
    for(const p of mounts) expect(boxes.some(box=>inBox(p,box))).toBe(true);
    const distance = Math.max(...boxes.flatMap(corners).map(v=>Math.hypot(...v)));
    expect(distance).toBeLessThanOrEqual(radius);
    expect(radius).toBeLessThan(14);
    const model = build(id), vertices = new Map();
    model.group.updateMatrixWorld(true);
    const sockets = mounts.map(p=>new Vector3(...p));
    const nearest = new Vector3();
    for(const mesh of model.group.children.filter(m=>m.isMesh)){
      expect(mesh.geometry.index).toBeNull();
      const pos = mesh.geometry.attributes.position;
      for(let i=0;i<pos.count;i+=3) {
        const tri = [i,i+1,i+2].map(k=>new Vector3().fromBufferAttribute(pos,k).applyMatrix4(mesh.matrixWorld).toArray());
        // For each new frame even the unsplit triangle must fit a single box.
        expect(covered(tri,ENVELOPES[id]?[]:planes,boxes)).toBe(true);
        const triangle = new Triangle(...tri.map(p=>new Vector3(...p)));
        if(ENVELOPES[id])expect(triangle.getArea()).toBeGreaterThan(1e-8);
        for(let j=sockets.length-1;j>=0;j--){
          const at=sockets[j];
          if(triangle.closestPointToPoint(at,nearest).distanceTo(at)<.007)sockets.splice(j,1);
        }
        for(const p of tri) vertices.set(p.join(','),p);
      }
    }
    // Every emission anchor is on a rigid fixture within seven millimetres.
    expect(sockets).toHaveLength(0);
    const bounds = inspectionBounds(model.group);
    model.dispose();
    const unique = [...vertices.values()];
    const shape = [0,1,2].map(i=>Math.max(...unique.map(v=>v[i]))-Math.min(...unique.map(v=>v[i])));
    const gap=maxOverreach(unique,boxes);
    expect(gap).toBeLessThan(ENVELOPES[id]?3.55:2);
    checkFraming(id,unique,bounds);
    dimensions.add(shape.join(','));
  }
  expect(dimensions.size).toBe(10);
});

// Check independent perspective and orthographic projections of real vertices.
function checkFraming(id, vertices, {centre, width, height}) {
  const world = new Vector3();
  const up = new Vector3(0,1,0);
  const stand = new OrthographicCamera(-width,width,height,-height,.1,100);
  stand.position.set(0,28,-42);
  stand.lookAt(0,0,0);
  stand.updateMatrixWorld();
  let extent=0;
  for(let i=0;i<24;i++){
    for(const p of vertices){
      world.fromArray(p).sub(centre).applyAxisAngle(up,i*Math.PI/12).project(stand);
      extent=Math.max(extent,Math.abs(world.x),Math.abs(world.y),Math.abs(world.z));
    }
  }
  expect(extent).toBeLessThanOrEqual(1.00001);
  for(const fov of [48,62,95,110]){
    const chase = new PerspectiveCamera(fov,16/9,.45,18000);
    const distance=chaseDistance(id,30)*.61/Math.tan(fov*Math.PI/360);
    chase.position.set(0,distance*9.2/30,distance);
    chase.updateMatrixWorld();
    extent=0;
    for(const p of vertices){
      world.fromArray(p).project(chase);
      extent=Math.max(extent,Math.abs(world.x),Math.abs(world.y),Math.abs(world.z));
    }
    expect(extent).toBeLessThan(1);
  }
}

const sea = {knot:()=>-100,sweep:()=>null};

test('every hull meets a thin plate at its own nose plane at 800 m/s, upright and inverted',()=>{
  const travel = 800/120;
  for(const id of ids){
    const boxes = ENVELOPES[id]?.boxes ?? HULL;
    const front = Math.min(...boxes.map(b=>b.min[2]));
    const z=front-travel/2;
    const plate={min:[-18,979,z-.01],max:[18,1021,z]};
    for(const q of [[0,0,0,1],[0,0,1,0]]){
      const hit=hullSweep(sea,[plate],[0,1000,0],[0,1000,-travel],q,q,id);
      expect(hit.kind).toBe('structure');
      expect(hit.t).toBeCloseTo(.5-.00001/travel,8);
    }
  }
});

test('full-speed mixed turns retain corner coverage even at the world edge',()=>{
  const p=new Vector3(63920,6000,-63920);
  const u=new Vector3(0,1,0);
  for(const [id,shape] of Object.entries(ENVELOPES)){
    const points=shape.boxes.flatMap(corners);
    points.forEach((v,i)=>{
      const a = new Quaternion().setFromAxisAngle(u,i*.337);
      const axis = new Vector3(1,Math.cos(i),i%5).normalize();
      const angle = .003+(i%19)*.004;
      const t = .001+.998*(i%113)/112;
      const b = a.clone().multiply(new Quaternion().setFromAxisAngle(axis,angle));
      const travel = new Vector3(0,0,-800/120).applyQuaternion(b);
      const point = new Vector3(...v).applyAxisAngle(axis,t*angle).applyQuaternion(a)
        .addScaledVector(travel,t).add(p).toArray();
      const hit=hullSweep(sea,[{min:point,max:point}],p.toArray(),p.clone().add(travel).toArray(),a.toArray(),b.toArray(),id);
      expect(hit.kind).toBe('structure');
      expect(hit.t).toBeLessThanOrEqual(t);
    });
  }
});

test('damage and exhaust respond in place and each model releases its owned resources once',()=>{
  for(const id of ids){
    const m=build(id);
    const resources=new Set();
    m.group.traverse(o=>{
      if(o.isMesh) resources.add(o.geometry); // Sprite geometry belongs to Three.
      if(o.material) resources.add(o.material);
      if(o.material?.map) resources.add(o.material.map);
    });
    const counts=new Map();
    for(const x of resources)x.addEventListener('dispose',()=>counts.set(x,(counts.get(x)??0)+1));
    const hull=m.group.children.find(c=>c.castShadow);
    const jet=m.group.children.find(c=>c.isGroup);
    const idle=jet.scale.z;
    m.update(0,true,800,true,.2);
    expect(hull.material.emissive.r).toBeGreaterThan(0);
    expect(jet.scale.z).toBeGreaterThan(idle);
    m.update(0,false,120,false,1);
    expect(hull.material.emissive.r).toBe(0);
    expect(jet.scale.z).toBe(idle);
    m.dispose();
    expect(m.group.children).toHaveLength(0);
    expect(resources.size).toBe(15);
    for(const x of resources)expect(counts.get(x)).toBe(1);
  }
});
