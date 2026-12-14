import { test, expect } from 'bun:test'
import * as T from '../vendor/three/three.module.min.js'
import { CHUNK, SIDE, CELL, createTerrain, chunkPositions } from '../src/terrain.js'
import { createLandscape } from '../src/landscape.js'
import { createClassic as createGame, LIMITS } from '../src/sim.js'

function point(data, x, z) {
  return new T.Vector3().fromArray(data, 3 * (x + z * (SIDE + 1)))
}

test('1,000 seeds: corridor knots, target clearance and independently regenerated seams', () => {
  const signatures = new Set()
  for (let seed = 0; seed < 1000; ++seed) {
    const { terrain, pos, targets } = createGame(seed)
    // Check every vertex of the triangulation covering the full route.
    let highest = -Infinity
    for (let i = -9; i <= 9; i++) {
      for (let j = -125; j <= 78; j++) highest = Math.max(highest, terrain.knot(i, j))
    }
    expect(highest).toBeLessThanOrEqual(103)
    let previous = pos
    for (const { pos: target, radius } of targets) {
      const [x, y, z] = target
      expect(Math.abs(x) + radius).toBeLessThan(330)
      expect(y - radius).toBeGreaterThan(highest)
      expect(z - radius).toBeGreaterThan(-5000)
      expect(z + radius).toBeLessThan(pos[2])
      expect(terrain.sweep(previous, target, LIMITS.clearance)).toBeNull()
      previous = target
    }
    const cx = seed % 14 - 7, cz = Math.floor(seed / 14) % 14 - 7
    const here = chunkPositions(terrain, cx, cz)
    const east = chunkPositions(createTerrain(seed), cx + 1, cz)
    const south = chunkPositions(createTerrain(seed), cx, cz + 1)
    signatures.add(here.slice(1, 26).join(','))
    for (let k = 0; k <= SIDE; k++) {
      expect(point(here, SIDE, k).equals(point(east, 0, k))).toBe(true)
      expect(point(here, k, SIDE).equals(point(south, k, 0))).toBe(true)
    }
  }
  expect(signatures.size).toBe(1000)
}, 30000)

test('land and water crossings include vertical, boundary, tangent and stationary paths', () => {
  const { height, sweep } = createTerrain(49619)
  const y = height(0, 0)
  expect(y).toBe(0)
  expect(sweep([0, 80, 0], [0, -20, 0], 5)).toBeCloseTo(.75, 12)
  expect(sweep([0, 80, 0], [0, 5, 0], 5)).toBe(1)
  const peak = height(2400, -1400)
  expect(peak).toBeGreaterThan(0)
  expect(sweep([2400, peak, -1400], [2400, peak, -1400])).toBe(0)
  expect(sweep([2400, peak + 1, -1400], [2400, peak + 1, -1400])).toBeNull()
  expect(sweep([2400, peak + 1, -1400], [2400, peak - 1, -1400])).toBeCloseTo(.5, 12)
  expect(sweep([0, 100, 0], [0, 0, 0])).toBe(1)
})

test('a fast crossing whose endpoints both clear the surface still hits the intervening mountain', () => {
  const { height, sweep } = createTerrain(49619)
  const a = [0, 380, 3100], b = [4200, 380, 3100]
  expect(height(a[0], a[2])).toBeLessThan(a[1])
  expect(height(b[0], b[2])).toBeLessThan(b[1])
  const t = sweep(a, b)
  expect(t).toBeGreaterThan(0)
  expect(t).toBeLessThan(1)
  expect(height(b[0] * t, 3100)).toBeCloseTo(380, 8)
})

function setup(seed) {
  const terrain = createTerrain(seed)
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0xf1bda0, .00024)
  const camera = new T.PerspectiveCamera()
  const land = createLandscape(scene, terrain)
  land.update(camera, 'retro', 0)
  return { scene, terrain, camera, land }
}

test('swept contacts agree with independent ray intersections of rendered triangle buffers', () => {
  const { scene, terrain, land } = setup(49619)
  const mesh = scene.children.find(m => m.userData.x === 0 && m.userData.z === 0)
  // Intersect the uploaded indexed buffers via Three.js, excluding the
  // water child (its displaced vertices lie on the analytic sea plane).
  const ray = new T.Raycaster()
  for (let k = 1; k <= 160; k++) {
    const start = new T.Vector3(k * 23 % 320, 120 + k * 83 % 900, k * 137 % CHUNK)
    const end = new T.Vector3((k * 241 % (CHUNK - 2)) + 1, k * 211 % 1300 - 400, k * 11 % CHUNK)
    if (k % 3 === 0) end.z = start.z
    if (k % 5 === 0) end.x = start.x
    if (k % 7 === 0) end.set(start.x + CELL, end.y, start.z - CELL)
    const delta = end.clone().sub(start)
    ray.far = delta.length()
    ray.set(start, delta.normalize())
    const stone = ray.intersectObject(mesh, false)[0]?.distance ?? Infinity
    const sea = end.y <= 0 ? start.y / (start.y - end.y) * ray.far : Infinity
    const first = Math.min(stone, sea)
    const hit = terrain.sweep(start.toArray(), end.toArray())
    if (Number.isFinite(first)) expect(hit).toBeCloseTo(first / ray.far, 9)
    else expect(hit).toBeNull()
  }
  land.dispose()
})

test('resource use stays bounded across preset changes, chunk crossings and teardown', () => {
  const { scene, terrain, camera, land } = setup(49619)
  const number = scene.children.length
  let dropped = 0
  for (const mesh of scene.children) mesh.geometry.addEventListener('dispose', () => dropped++)
  const before = terrain.sweep([0, 155, 2000], [2000, 155, -3000])
  for (const [quality, count] of [['ultra',225],['high',169],['classic',121],['retro',81]]) {
    camera.position.set(9000, 310, -9000)
    land.update(camera, quality, 123)
    expect(scene.children.length).toBe(count)
    const corner = scene.children[0]
    land.update(camera, quality, 124)
    expect(scene.children[0]).toBe(corner)
    expect(terrain.sweep([0, 155, 2000], [2000, 155, -3000])).toBe(before)
  }
  land.dispose()
  expect(dropped).toBe(number)
  expect(scene.children.length).toBe(0)
})
