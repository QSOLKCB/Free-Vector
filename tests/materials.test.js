import { expect, test } from 'bun:test'
import { Scene, PerspectiveCamera, FogExp2 } from '../vendor/three/three.module.min.js'
import { createWorld } from '../src/terrain.js'
import { layout } from '../src/atlas.js'
import { buildStructures } from '../src/structures.js'
import { createLandscape } from '../src/landscape.js'
import { createSettlements } from '../src/settlements.js'

test('Veil Falls foam, sheets and bounded spray share a datum and flight clock', () => {
  const terrain=createWorld(49619)
  const sites=layout(terrain.seed).filter(site=>site.kind==='falls')
  const boxes=buildStructures(terrain,sites)
  const sheets=boxes.filter(box=>box.finish==='cascade')
  expect(sheets).toHaveLength(3)

  const scene=new Scene(), camera=new PerspectiveCamera()
  scene.fog=new FogExp2(0xf1bda0,.00024)
  const land=createLandscape(scene,terrain)
  const art=createSettlements(scene,terrain,sites,boxes)
  const {x,z}=sites[0]
  camera.position.set(x,220,z+420)
  function draw(t) {
    land.update(camera,'high',t)
    art.update(camera,'high',t)
  }
  draw(50)
  const water=scene.children.flatMap(m=>m.children).find(m=>m.material.defines.WATER)
  expect(water.geometry).toBe(water.parent.geometry)
  const {veil,clock,stone}=water.material.uniforms
  const [cx,cz]=veil.value.toArray()
  expect(cx).toBe((sheets[1].min[0]+sheets[1].max[0])/2)
  expect(sheets.every(sheet=>sheet.max[2]===cz)).toBe(true)
  expect(terrain.height(cx,cz)).toBe(0)
  expect(stone.value).toBe(water.parent.material.uniforms.stone.value)
  const cloud=scene.children.find(m=>m.name===sites[0].name).children[0]
  const {cycle}=cloud.geometry.attributes
  expect(cycle.count).toBe(54)
  const initial=land.stats().builds
  let released=0
  cloud.geometry.addEventListener('dispose',()=>released++)
  for(let i=0;i<1000;i++) draw(50)
  expect(cloud.material.uniforms.clock.value).toBe(clock.value)
  expect(clock.value).toBe(50)
  draw(51)
  expect(cloud.material.uniforms.clock.value).toBe(51)
  expect(clock.value).toBe(51)
  expect(land.stats().builds).toBe(initial)
  expect(released).toBe(0)
  art.dispose()
  land.dispose()
  expect(released).toBe(1)
  expect(scene.children).toHaveLength(0)
})
