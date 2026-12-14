import { expect, test } from 'bun:test'
import * as T from '../vendor/three/three.module.min.js'
import { CHUNK, SIDE, CELL, createTerrain, createWorld } from '../src/terrain.js'
import { createLandscape } from '../src/landscape.js'
import { corpus } from '../scripts/world-corpus.js'
import geography from '../evidence/fv-002/geography.json'

test('geography receipt covers 1,000 seeds, seam traversals, reversed builds and cache conflicts', () => {
  expect(corpus()).toEqual(geography)
}, 60000)

test('legacy valley, authored banks and distant terrain survive seed and size changes', () => {
  const classic=createTerrain(49619), wide=createWorld(49619), small=createWorld(49619,32000)
  const other=createWorld(49620)
  for (let z=-125; z<=87; z+=3) for (let x=-25; x<=25; x+=4)
    expect(wide.knot(x,z)).toBe(classic.knot(x,z))
  const reference=wide.knot(-794,303)
  expect(reference).not.toBe(other.knot(-794,303))
  expect(wide.extent).toBe(64000)
  expect(small.extent).toBe(32000)
  expect(()=>createWorld(0,300)).toThrow()
  const before=wide.stats()
  for (let i=-1600;i<=1600;i+=20) {
    const h=wide.mapHeight(i*CELL,40960)
    expect(h).toBeGreaterThanOrEqual(0)
  }
  expect(wide.stats()).toEqual(before)
  for (let i=-1600;i<=1600;i+=20)
    expect(wide.height(i*CELL,40960)).toBe(wide.mapHeight(i*CELL,40960))
  expect(wide.knot(-794,303)).toBe(reference)
  expect(wide.height(-14000,14000)).toBe(28)
  expect(wide.height(-14000,14090)).toBe(0)
  expect(wide.height(14000,14000)).toBeLessThan(wide.height(14000+2700,14000))
})

function setup() {
  const scene=new T.Scene()
  scene.fog=new T.FogExp2()
  const camera=new T.PerspectiveCamera()
  const world=createWorld(49619)
  const land=createLandscape(scene,world)
  return {scene,camera,world,land}
}

// Return all border attributes in world order. Mesh layout may vary by LOD.
function seam(mesh,axis,value) {
  const {position,normal,exposure,geology}=mesh.geometry.attributes
  const edge=[]
  for (let i=0;i<position.count;i++) {
    if (position.array[i*3+axis]===value) {
      const row=[position.array[i*3+2-axis]]
      for (const {array,itemSize:n} of [position,normal,exposure,geology])
        row.push(...array.subarray(i*n,(i+1)*n))
      edge.push(row)
    }
  }
  return edge.sort((a,b)=>a[0]-b[0])
}

test('coarse and exact buffers share every seam attribute, winding and full footprint', () => {
  const {scene,camera,land,world}=setup()
  camera.position.set(62190,900,-62190)
  land.update(camera,'high',0,[0,0,0])
  let borders=0
  const tile=(x,z)=>scene.children.find(m=>m.userData.x===x&&m.userData.z===z)
  for (const mesh of scene.children) {
    const {x,z,coarse}=mesh.userData
    const g=mesh.geometry
    expect(mesh.frustumCulled).toBe(true)
    if (coarse) expect(g.index.count).toBeLessThan(SIDE*SIDE*6)
    else expect(g.index.count).toBe(SIDE*SIDE*6)
    let area=0
    const data=g.attributes.position.array
    for (let k=0;k<g.index.count;k+=3) {
      const a=g.index.array[k]*3,b=g.index.array[k+1]*3,c=g.index.array[k+2]*3
      const twice=(data[b+2]-data[a+2])*(data[c]-data[a])-(data[b]-data[a])*(data[c+2]-data[a+2])
      if (twice<=0) throw Error('Backfacing or collapsed terrain')
      area+=twice/2
    }
    expect(area).toBe(CHUNK*CHUNK)
    for (let k=0;k<data.length;k+=3)
      if (world.knot(data[k]/CELL,data[k+2]/CELL)!==data[k+1]) throw Error('Non-authoritative knot')
    for (const adjacent of [tile(x+1,z),tile(x,z+1)]) {
      if (!adjacent || adjacent.userData.coarse===coarse) continue
      const axis=adjacent.userData.x===x ? 2 : 0
      const boundary=CHUNK*(1+(axis===0?x:z))
      const edge=seam(mesh,axis,boundary)
      expect(edge.length).toBe(SIDE+1)
      expect(edge).toEqual(seam(adjacent,axis,boundary))
      borders++
    }
  }
  expect(borders).toBe(28)
  land.dispose()
})

test('look-ahead fills the next High window and releases staged geometry on abrupt turns', () => {
  const {scene,land,world,camera}=setup()
  const old=world.sweep([0,250,2000],[3000,-100,3100])
  for (let i=0;i<60;i++) {
    camera.position.set(900+i*6,200,30)
    land.update(camera,'high',i/120,[620,0,0])
  }
  const ready=land.stats()
  expect(ready.predictChunks).toBe(27)
  camera.position.x=1284
  land.update(camera,'high',1,[620,0,0])
  // Every incoming tile including promotions and demotions was prepared.
  expect(land.stats().builds).toBe(ready.builds)
  for (const quality of ['ultra','retro','classic','high']) {
    camera.position.set(-63000,270,63000)
    for (let i=0;i<60;i++) land.update(camera,quality,2,[430,0,430])
    const s=land.stats()
    expect(s.predictChunks).toBeLessThanOrEqual(48)
    expect(s.chunks).toBe(scene.children.length)
    expect(s.builds-s.disposed).toBe(s.chunks+s.predictChunks)
    expect(scene.children.some(m=>m.userData.x===-50&&m.userData.z===49&&!m.userData.coarse)).toBe(true)
    expect(world.sweep([0,250,2000],[3000,-100,3100])).toBe(old)
  }
  land.dispose()
  const done=land.stats()
  expect(done.geometryBytes).toBe(0)
  expect(done.builds).toBe(done.disposed)
  expect(scene.children).toHaveLength(0)
})

test('grid positions are exact and subcell binary32 position error stays under 2 mm in the play area', () => {
  for (let i=-2000;i<=2000;i++) expect(Math.fround(i*CELL)).toBe(i*CELL)
  let largest=0
  for (let i=0;i<1e6;i++) {
    const x=(i*147.3984)%128000-64000
    largest=Math.max(largest,Math.abs(x-Math.fround(x)))
  }
  expect(largest).toBeLessThanOrEqual(1/512)
  expect(largest).toBeGreaterThan(.0019)
})
