import { test, expect } from 'bun:test'
import * as T from '../vendor/three/three.module.min.js'
import { layout } from '../src/atlas.js'
import { buildStructures } from '../src/structures.js'
import { createSettlements } from '../src/settlements.js'
import { createWorld } from '../src/terrain.js'
import { boxSweep } from '../src/hull.js'

function catalogue(seed, extent=64000) {
  const terrain = createWorld(seed, extent)
  const sites = layout(seed,extent)
  const boxes = buildStructures(terrain,sites)
  return {terrain, sites, boxes}
}

test('site recipes depend on seed and ID, never construction order or detail', () => {
  const {sites,boxes,terrain} = catalogue(49619)
  expect(new Set(sites.map(s=>s.id)).size).toBe(sites.length)
  expect(new Set(sites.map(s=>s.kind)).size).toBe(18)
  const reverse = buildStructures(terrain,sites.toReversed())
  const grouped = parts => Object.groupBy(parts, part=>part.site)
  expect(grouped(reverse)).toEqual(grouped(boxes))
  const smaller = catalogue(49619,32000)
  const subset = new Set(smaller.sites.map(s=>s.id))
  expect(boxes.filter(b=>subset.has(b.site))).toEqual(smaller.boxes)
  const sample = sites.find(s=>s.kind==='ancient')
  expect(buildStructures(terrain,[sample])).not.toEqual(buildStructures(createWorld(481),[sample]))
  expect(()=>buildStructures(terrain,[{...sample,kind:'unknown'}])).toThrow()
})

test('solids leave safe approach lanes, open both spans and physically close the bore', () => {
  for (const seed of [0,1,49619,0xffffffff]) {
    const {sites,boxes,terrain} = catalogue(seed)
    const byID = Object.groupBy(boxes,b=>b.site)
    for (const site of sites) {
      const group = byID[site.id]
      if (!group?.length) throw new Error('Missing '+site.id)
      const h = terrain.height(site.x,site.z)
      // Every assembly must connect through adjacent boxes to a footing.
      const supported = new Set(group.filter(({min,max}) =>
        min[1] <= terrain.height((min[0]+max[0])/2,(min[2]+max[2])/2)))
      for (const a of supported) for (const b of group)
        if (a.min.every((n,i)=>n<=b.max[i] && a.max[i]>=b.min[i])) supported.add(b)
      expect(supported.size).toBe(group.length)
      if (site.kind==='arch' || site.kind==='bridge') {
        for (const x of [-157,0,157]) {
          const near = [site.x+x,h+205,site.z+240]
          const far = [site.x+x,h+205,site.z-240]
          expect(boxSweep(boxes,near,far,10)).toBeNull()
        }
        const up = [site.x,h+500,site.z], down = [site.x,h+200,site.z]
        expect(boxSweep(group,up,down)).not.toBeNull()
      } else {
        for (const {min,max} of group) {
          const dx = Math.max(site.x-min[0],max[0]-site.x)
          const dz = Math.max(site.z-min[2],max[2]-site.z)
          if (max[1] > h+300 || Math.hypot(dx,dz)>290)
            throw new Error('Excursion beyond approach bounds '+site.id)
        }
        // Probe the navigation marker from its southern approach.
        expect(boxSweep(boxes,[site.x,h+450,site.z+370],[site.x,h+350,site.z],10)).toBeNull()
        if (site.kind==='portal')
          expect(boxSweep(group,[site.x,h+94,site.z+320],[site.x,h+94,site.z])).not.toBeNull()
      }
    }
    expect(boxes.every(b=>b.min.every((n,i)=>Number.isFinite(n) && n<b.max[i] &&
      Math.fround(n)===n && Math.fround(b.max[i])===b.max[i]))).toBe(true)
  }
})

// An AABB is convex, so containing all three vertices in *one* box suffices
// to enclose the entire rendered face. Multiple boxes per face would not.
function validate(geometry, boxes) {
  const {position,finishColor} = geometry.attributes
  const {array} = geometry.index
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  const within = (v,lo,hi)=> v.x>=lo[0] && v.x<=hi[0] && v.y>=lo[1] &&
    v.y<=hi[1] && v.z>=lo[2] && v.z<=hi[2]
  expect(finishColor.array.every(Number.isFinite)).toBe(true)
  expect(array.length%3).toBe(0)
  for (let i=0; i<array.length; i+=3) {
    a.fromBufferAttribute(position,array[i])
    b.fromBufferAttribute(position,array[i+1])
    c.fromBufferAttribute(position,array[i+2])
    if (!boxes.some(({min,max})=>within(a,min,max) && within(b,min,max) && within(c,min,max)))
      throw new Error('Unprotected triangle '+i/3)
    if (b.sub(a).cross(c.sub(a)).lengthSq() < 1e-9)
      throw new Error('Degenerate triangle '+i/3)
  }
}

test('baked landmark faces lie inside solids, with bounded residency and disposal', () => {
  const {terrain, sites, boxes} = catalogue(49619)
  const scene = new T.Scene(), camera = new T.PerspectiveCamera()
  scene.fog = new T.FogExp2(0xf1bda0,.00024)
  const art = createSettlements(scene,terrain,sites,boxes)
  const byID = Object.groupBy(boxes,b=>b.site)
  let live = 0, made = 0
  scene.addEventListener('childadded',({child})=>child.traverse(m=>{
    live++
    made++
    m.geometry.addEventListener('dispose',()=>live--)
  }))
  const tiers = ['ultra','retro','classic','high']
  for (const [i,site] of sites.entries()) {
    camera.position.set(site.x,1200,site.z)
    art.update(camera,tiers[i%4],i)
    const mesh = scene.children.find(m=>m.name===site.name)
    expect(mesh).toBeDefined()
    validate(mesh.geometry,byID[site.id])
    expect(art.stats().sites).toBe(scene.children.length)
    expect(live).toBeLessThan(56)
    const n = made
    art.update(camera,tiers[i%4],i+.1)
    expect(made).toBe(n)
  }
  expect(made).toBeGreaterThan(sites.length)
  art.dispose()
  expect(scene.children.length).toBe(0)
  expect(art.stats().siteTriangles).toBe(0)
  expect(live).toBe(0)
}, 20000)
