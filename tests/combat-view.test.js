import { expect, test } from 'bun:test'
import * as T from '../vendor/three/three.module.min.js'
import { createCombatView } from '../src/combat-view.js'
import { WEAPONS } from '../src/armoury.js'
import { createGame, step } from '../src/sim.js'

function rig() {
  const camera = new T.PerspectiveCamera(), scene = new T.Scene(), glow = new T.Texture()
  const view = createCombatView(scene, glow)
  function draw(g, effects=true) {
    camera.position.fromArray(g.pos)
    camera.position.z += 60
    view.draw(g, camera, {effects})
    return view.stats()
  }
  const parts = scene.getObjectByName('Combat').children
  const batches = parts.filter(m=>m.isInstancedMesh)
  const frame = () => batches.map(m=>[
    m.instanceMatrix.array.slice(0, m.count*16),
    m.instanceColor?.array.slice(0, m.count*3),
    m.geometry.attributes.impulse?.array.slice(0, m.count),
  ])
  return { scene, glow, parts, batches, frame, view, draw }
}

test('all seven live projectiles produce matching trail colours and stable photo frames', () => {
  const { view, draw, scene, frame } = rig()
  const signatures = new Set()
  for (const w of WEAPONS.slice(1)) {
    const g = createGame(49619, 'lab')
    view.reset()
    for (let i=0; i<75; i++) {
      step(g, {select:w.id, fire:i===60})
      for (const e of g.events) view.event(e, g.tick)
    }
    expect(g.shots[0].weapon).toBe(w.id)
    const before = JSON.stringify(g)
    const { instances } = draw(g)
    signatures.add(JSON.stringify(instances))
    const rgb = new T.Color()
    scene.getObjectByName('Trails').getColorAt(0, rgb)
    expect(rgb.getHex()).toBe(w.color)
    const frozen = frame()
    draw(g, false)
    draw(g)
    expect(frame()).toEqual(frozen)
    expect(JSON.stringify(g)).toBe(before)
  }
  expect(signatures.size).toBe(7)
  view.dispose()
})

test('shield ripple follows a confirmed hit, then fades while damage smoke persists', () => {
  const { view, draw, scene } = rig()
  const g = createGame(49619, 'lab', {rangeHP:4})
  for (let i=0; i<160; i++) {
    step(g, {fire:i===0})
    for (const e of g.events) view.event(e, g.tick)
    if (g.events.some(e=>e.type==='hit')) break
  }
  expect(g.combat.objects[0].hp).toBe(3)
  const impulse = scene.getObjectByName('Shields').geometry.attributes.impulse
  draw(g)
  expect(impulse.getX(0)).toBe(1)
  for (let i=0; i<60; i++) step(g, {})
  expect(draw(g).instances.Smoke).toBeGreaterThan(0)
  expect(impulse.getX(0)).toBe(0)
  view.dispose()
})

test('Iron Hammer cascade lights, fragments, smoke and terrain-conforming marks age on flight ticks', () => {
  const { view, draw, frame, parts } = rig()
  const g = createGame(49619, 'hammer')
  for (let i=0; i<170; i++) {
    step(g, {fire:i===0, select:4})
    for (const e of g.events) view.event(e, g.tick)
  }
  const { wrecks, marks, instances } = draw(g)
  expect(wrecks).toBe(3)
  expect(wrecks).toBe(g.combat.kills)
  expect(marks).toBe(1)
  expect(instances.Fire).toBeGreaterThan(12)
  expect(instances.Panels).toBeGreaterThan(90)
  const light = parts.find(m=>m.isPointLight)
  expect(light.intensity).toBeGreaterThan(0)
  const frozen = frame()
  draw(g)
  expect(frame()).toEqual(frozen)
  const mark = parts.find(m=>m.isMesh && !m.isInstancedMesh && m.visible)
  const p = mark.geometry.attributes.position
  for (let i=0; i<p.count; i++) {
    expect(p.getY(i)).toBeCloseTo(g.terrain.height(p.getX(i),p.getZ(i))+.12, 3)
  }
  expect(draw(g, false).marks).toBe(0)
  expect(light.intensity).toBe(0)
  expect(draw({...g,tick:g.tick+1200}).instances.Smoke).toBeGreaterThan(0)
  const cold = draw({...g,tick:g.tick+6000})
  expect(cold.instances.Smoke).toBe(0)
  expect(cold.marks).toBe(0)
  view.dispose()
})

test('overload sheds cosmetics, restart empties the pools and disposal spares shared glow', () => {
  const { scene, parts, batches, glow, view, draw } = rig()
  const g = createGame(49619, 'lab')
  const kinds = ['weapon','ammo','guard','power','shield','fuel']
  const pos = [0,425,3040]
  g.shots = Array.from({length:48}, (_,i)=>({weapon:1+i%7, pos, vel:[0,0,-1]}))
  g.combat.objects = Array.from({length:80}, (_,i)=>({
    ...g.combat.objects[0], pos, id:String(i), hp:1,
  }))
  g.combat.pickups = g.combat.objects.map((o,i)=>({
    ...g.combat.pickups[0], kind:kinds[i%kinds.length], pos,
  }))
  for (let i=0; i<1000; i++) {
    const e = {pos, id:String(i), weapon:6, kind:'fuel', radius:50, ground:100, site:'a'}
    view.event({...e,type:'miss'}, 0)
    view.event({...e,type:'destroy'}, 0)
  }
  g.tick = 11
  const full = draw(g)
  expect(full.impacts).toBe(16)
  expect(full.wrecks).toBe(12)
  expect(full.marks).toBe(12)
  expect(full.instances.Shields).toBe(32)
  expect(batches.length).toBe(10)
  for (const m of batches) {
    expect(m.count).toBeLessThanOrEqual(m.instanceMatrix.count)
    expect(m.instanceMatrix.array.every(Number.isFinite)).toBe(true)
  }
  const owned = new Set(batches)
  for (const m of parts.filter(x=>x.isMesh)) {
    owned.add(m.geometry)
    owned.add(m.material)
    if (m.material.map && m.material.map!==glow) owned.add(m.material.map)
  }
  const disposed = new Map()
  for (const item of [...owned,glow])
    item.addEventListener('dispose',()=>disposed.set(item, (disposed.get(item)??0)+1))
  for (let i=0; i<100; i++) {
    view.reset()
    const { wrecks, impacts, marks, instances } = view.stats()
    expect(wrecks+impacts+marks).toBe(0)
    expect(Object.values(instances).every(n=>n===0)).toBe(true)
    view.event({type:'pickup', pos, kind:kinds[i%kinds.length]}, 0)
    draw(g)
  }
  expect(disposed.size).toBe(0)
  view.dispose()
  view.dispose()
  expect(scene.children).toHaveLength(0)
  for (const item of owned) expect(disposed.get(item)).toBe(1)
  expect(disposed.has(glow)).toBe(false)
})

test('traffic hulls track velocity, fit their contact radii and reuse one batch per family', () => {
  const { view, scene, parts, draw } = rig()
  const g = createGame(49619, 'free', {density:'warzone'})
  expect(g.combat.objects.some(t=>t.air)).toBe(true)
  const kinds = ['scout','interceptor','heavy','guardian','cargo']
  const fleet = kinds.map((kind,i)=>({
    kind, air:true, id:String(i), pos:[i*130,360,2300], vel:[-140+i*42,30,70],
    hp:4, maxHp:4, shield:1, maxShield:1, radius:[24,32,43,60,50][i], state:'attack',
  }))
  g.combat.objects = fleet.slice(0,4)
  g.combat.freighters = fleet.slice(4)
  g.combat.pickups = []
  const before = JSON.stringify(g.combat)
  const result = draw(g)
  expect(result.instances.Shields).toBe(0)
  expect(result.instances.Trails).toBe(11)
  const owned = []
  const profiles = new Set()
  for (const t of fleet) {
    const mesh = scene.getObjectByName('Hull/'+t.kind)
    expect(mesh.count).toBe(1)
    const m = new T.Matrix4(), position = new T.Vector3().fromArray(t.pos)
    mesh.getMatrixAt(0,m)
    expect(new T.Vector3().setFromMatrixPosition(m).distanceTo(position)).toBeCloseTo(0)
    const nose = new T.Vector3(0,0,-1).transformDirection(m)
    expect(nose.dot(new T.Vector3().fromArray(t.vel).normalize())).toBeCloseTo(1,5)
    const {geometry} = mesh
    const p = geometry.attributes.position
    profiles.add(p.count)
    const v = new T.Vector3()
    for (let i=0; i<p.count; i++) {
      if (!(v.fromBufferAttribute(p,i).applyMatrix4(m).distanceTo(position)<=t.radius))
        throw new Error(t.kind+' outside contact sphere')
    }
    expect(geometry.index.count/3).toBeLessThan(1300)
    owned.push(mesh,geometry,mesh.material)
  }
  expect(profiles.size).toBe(5)
  expect(JSON.stringify(g.combat)).toBe(before)
  const limit = parts.length
  for (let i=0; i<100; i++) {
    view.reset()
    draw(g)
    expect(parts.length).toBe(limit)
  }
  let released = 0
  for (const item of owned) item.addEventListener('dispose',()=>released++)
  view.dispose()
  expect(released).toBe(owned.length)
})

test('enemy fire, shield depletion, static crowns and dead aircraft use independent visuals', () => {
  const { view, draw } = rig()
  const g = createGame(49619,'free',{density:'frontier'})
  const t = g.combat.objects.find(t=>t.air&&t.kind==='scout')
  const pos = t.pos
  Object.assign(g.combat,{objects:[t],freighters:[],pickups:[],incoming:[]})
  const base = draw(g).instances
  g.combat.incoming = [{kind:'bolt',pos,vel:[0,0,815]}, {kind:'seeker',pos,vel:[0,-525,0]}]
  expect(draw(g).instances.Trails).toBe(base.Trails+4)
  t.hp = t.maxHp-t.maxShield
  t.shield = 0
  view.event({type:'hit',id:t.id,amount:1,weapon:1,pos},g.tick)
  expect(draw(g).instances.Shields).toBe(1)
  t.hp--
  g.tick++
  view.event({type:'hit',id:t.id,amount:1,weapon:1,pos},g.tick)
  expect(draw(g).instances.Shields).toBe(0)
  t.hp = 0
  expect(draw(g).instances['Hull/scout']).toBe(0)
  const crowns = new Set()
  for (const role of ['sentry','battery','silo']) {
    g.combat.objects = [{id:'tower',role,pos,hp:5,maxHp:5,kind:'power',site:'post',radius:65}]
    const {instances} = draw(g)
    expect(instances.Shields).toBe(1)
    crowns.add(JSON.stringify(instances))
  }
  expect(crowns.size).toBe(3)
  view.dispose()
})
