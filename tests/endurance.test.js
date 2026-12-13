import {test, expect} from 'bun:test'
import {DataTexture, Mesh, MeshBasicMaterial, Scene, ShaderMaterial} from '../vendor/three/three.module.min.js'
import {createDiagnostics, textureBytes} from '../src/diagnostics.js'
import {modules, endurance} from '../scripts/observatory.js'

test('texture estimate counts shared maps once and includes rectangular mip levels', () => {
  const scene = new Scene()
  const shared = new DataTexture(null,8,2), fixed = new DataTexture(null,3,5)
  shared.generateMipmaps = true
  const material = new MeshBasicMaterial({map:shared})
  scene.add(new Mesh(undefined,material),new Mesh(undefined,material))
  scene.add(new Mesh(undefined,new ShaderMaterial({uniforms:{
    same:{value:shared}, other:{value:fixed}
  }})))
  expect(textureBytes(scene)).toBe(4*(16+4+2+1+15))
  scene.clear()
  expect(textureBytes(scene)).toBe(0)
})

test('diagnostics are opt-in and do not accumulate nodes or stale ticks across sessions', () => {
  const nodes = []
  const doc = {body:{append:node=>nodes.push(node)},createElement:()=>({style:{}})}
  let reads = 0
  const read = () => {
    reads++
    return {calls:73, textures:4, triangles:32768, textureBytes:131072,
      terrain:{chunks:169,lodChunks:48,predictChunks:12,geometryBytes:1048576,disposed:13}}
  }
  const off = createDiagnostics('?stats=0',doc)
  off.frame(0,1,2,read)
  off.frame(500,120,50,read)
  expect(reads).toBe(0)
  expect(nodes).toHaveLength(0)
  const panel = createDiagnostics('?stats=1',doc)
  for (let i=0; i<1000; ++i) {
    panel.reset()
    panel.frame(10,17,10,read)
    expect(nodes[0].hidden).toBe(true)
    panel.frame(260,30,.75,read)
  }
  expect(nodes).toHaveLength(1)
  expect(nodes[0].textContent).toContain('120 Hz  25.00 µs/tick')
  expect(nodes[0].textContent).toContain('73 calls  32768 triangles')
  expect(reads).toBe(1000)
})

test('four-minute boost and terrain residency across distant turns at both widths', async () => {
  const api = await modules()
  for (const extent of [32000,64000]) {
    const r = endurance(api,extent,240)
    expect(r.status).toBe('flying')
    expect(r.ticks).toBe(240*120)
    expect(r.maxSpeed).toBe(620)
    expect(r.distanceMetres).toBeGreaterThan(95000)
    expect(r.turns).toBeGreaterThanOrEqual(1)
    expect(r.chunkTransitionMs.n).toBeGreaterThan(70)
    expect(r.maxCacheBytes).toBeLessThanOrEqual(4*1024*1024)
    expect(r.final.cache.evicted).toBeGreaterThan(0)
    expect(r.maxPrepared).toBeGreaterThan(0)
    expect(r.teardown.created).toBeGreaterThan(169)
    expect(r.teardown.released).toBe(r.teardown.created)
    expect(r.teardown.disposed).toBe(r.final.builds)
  }
},60000)
