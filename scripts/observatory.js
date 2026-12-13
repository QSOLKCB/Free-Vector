// FV-002 performance checks. Bun only. No browser or GPU calls here.
import {resolve} from 'node:path'
import {cpus} from 'node:os'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera, FogExp2, Scene} from '../vendor/three/three.module.min.js'

const SEED = 49619
const MERGE = '35c69cddd05e2dec0b7e6686991c66b824e6058f'
const now = () => performance.now()
function requireCheck(condition, message) {
  if (!condition) throw new Error(message)
}
function distribution(times) {
  if (!times.length) throw new Error('Missing measurements')
  const data = [...times].sort((a,b) => a - b)
  const rank = p => data[Math.ceil(p * data.length) - 1]
  return {n:data.length, p50:rank(.50), p95:rank(.95), max:data.at(-1)}
}
function sample(n, fn) {
  const times = []
  for (let i=0; i<n; ++i) {
    const start = now()
    fn(i)
    times.push(now() - start)
  }
  return distribution(times)
}
function memory() {
  const {rss, heapUsed, external} = process.memoryUsage()
  return {rss, heapUsed, external}
}

export async function modules(root = resolve(import.meta.dir, '..'), historical = false) {
  const sim = await import(resolve(root, 'src/sim.js'))
  const terrain = await import(resolve(root, 'src/terrain.js'))
  const landscape = await import(resolve(root, 'src/landscape.js'))
  const collision = historical ? {} : await import(resolve(root, 'src/hull.js'))
  return {...sim, ...terrain, ...landscape, ...collision, historical}
}

function setup(api, terrain) {
  const scene = new Scene()
  scene.fog = new FogExp2(0xf1bda0, .00024)
  const camera = new PerspectiveCamera(62,16/9,.45,18000)
  return {scene, camera, land:api.createLandscape(scene, terrain)}
}

// Accurately reproduce one costly operation discovered during this trial.
// Verify that indexed, repeated lookups still agree with the linear fallback.
function structureProbe(api, game) {
  const {boxes, pos} = game
  const loose = [...boxes]
  const probes = [pos, ...boxes.slice(0,16).map(b=>b.min)]
  const starts = probes.map(([x,y,z])=>[x-10,y,z])
  const expected = probes.map((p,i)=>api.boxSweep(loose,starts[i],p))
  for (let i=0; i<probes.length; ++i) {
    requireCheck(api.boxSweep(boxes,starts[i],probes[i])===expected[i],
      'Indexed structure query disagrees with full scan')
  }
  const count = 1000
  const start = now()
  for (let i=0; i<count; ++i) requireCheck(Object.isFrozen(boxes),'Mutable landscape')
  const middle = now()
  for (let i=0; i<count; ++i) {
    requireCheck(api.boxSweep(boxes,pos,pos)===null,'Blocked launch')
  }
  return {boxes:boxes.length, referenceQueries:probes.length, count,
    repeatFrozenCheckMs:middle-start, warmSweepMs:now()-middle}
}

// Same sample sequence at all three world sizes. Each test owns its terrain.
function compare(api, extent) {
  const {createGame, createTerrain, createWorld, historical, chunkPositions, step, CHUNK} = api
  const world = () => historical ? createTerrain(SEED) : createWorld(SEED, extent)
  const terrain = world()
  let checksum = 0
  function generate(i) {
    const data = chunkPositions(terrain, i%13-6, Math.floor(i/13)-6)
    checksum += data[1] + data.at(-2)
  }
  const firstPassMs = sample(169,generate)
  const repeatPassMs = sample(169,generate)
  const {scene,camera,land} = setup(api, world())
  function update(i) {
    camera.position.set(100,215,(6-i)*CHUNK + 50)
    camera.updateMatrixWorld()
    land.update(camera,'high',i,[0,0,-620])
  }
  const coldHighMs = sample(1,update).max
  const transitionMs = sample(12,i => update(i+1))
  const active = scene.children.length
  land.dispose()
  requireCheck(!scene.children.length, 'Terrain left in scene')
  const game = createGame(SEED,'free',{extent})
  const ticking = []
  for (let block=0; block<120; ++block) {
    const start = now()
    for (let i=0; i<30; ++i) step(game)
    ticking.push((now()-start)/30)
  }
  requireCheck(game.status==='flying' && game.tick===3600, 'Control route interrupted')
  // Isolate query time. The batch mixes clear passes and low crossings at boost
  // displacement. Construct each segment and cache its start before timing.
  const paths = Array.from({length:1600}, (_,i) => {
    const x = i*173%8000 - 4000, z = i*157%8000 - 4000
    const y = game.terrain.height(x,z) + (i%2 ? 12 : 80)
    return [[x,y,z],[x,y,z-620/api.HZ]]
  })
  const q = [0,0,0,1]
  function cost(query) {
    let contacts = 0
    const values = []
    for (let i=0; i<paths.length; i+=20) {
      const start = now()
      for (let j=i; j<i+20; ++j) {
        const [a,b] = paths[j]
        if (query(a,b)!==null) contacts++
      }
      values.push((now()-start)/20)
    }
    return {meanPerBatchMs:distribution(values), contacts}
  }
  return {
    widthKm:extent/500, firstPassMs, repeatPassMs, checksum, coldHighMs, transitionMs, active,
    meanTickPerBatchMs:distribution(ticking), end:game.pos,
    verticalCentre:cost((a,b) => game.terrain.sweep(a,b,8)),
    airframe:historical ? null : cost((a,b) => api.hullSweep(game.terrain,game.boxes,a,b,q,q))
  }
}

// Fly a square at altitude by supplying normal controls. No position or state
// writes. Keep the same seconds, seed, quality and sample cadence at both sizes.
export function endurance(api, extent, seconds=1200, collect=false) {
  const {createGame, CHUNK, HZ, step} = api
  // Invalidate the single-world memo before taking the first counter sample.
  createGame(SEED+1,'free',{extent})
  const game = createGame(SEED,'free',{extent})
  requireCheck(game.terrain.extent===extent, 'Unexpected flight zone')
  const {scene,camera,land} = setup(api, game.terrain)
  const observed = new WeakSet()
  let created = 0, released = 0
  function observe() {
    const x = Math.floor(game.pos[0]/CHUNK), z = Math.floor(game.pos[2]/CHUNK)
    let covered = false
    for (const mesh of scene.children) {
      if (mesh.userData.x===x && mesh.userData.z===z && !mesh.userData.coarse) covered = true
      const geo = mesh.geometry
      if (!geo || observed.has(geo)) continue
      observed.add(geo)
      created++
      geo.addEventListener('dispose', () => released++)
    }
    requireCheck(covered, 'Missing tile beneath flight path')
  }
  const memorySamples = []
  function snapshot(label) {
    if (collect) Bun.gc(true)
    const {geometryBytes,cache} = land.stats()
    memorySamples.push({label,tick:game.tick, ...memory(), geometryBytes, cacheBytes:cache.cacheBytes})
  }
  const transitions = [], ticking = [], preparing = []
  const cadence = 60
  requireCheck(HZ===2*cadence, 'Unexpected simulation cadence')
  const boost = {throttle:1,boost:true}
  let turn = 0, climbing = true, distance = 0, maxSpeed = 0
  let maxGeometryBytes = 0, maxCacheBytes = 0, maxPrepared = 0
  let previousTile = '', previousPosition = game.pos.slice()
  snapshot('start')
  for (let s=0; s<seconds; ++s) {
    const [x,y,z] = game.pos
    const cmd = {...boost}
    if (s===0) cmd.dy = Math.PI/4
    if (climbing && y>=2800) {
      cmd.dy = -Math.PI/4
      climbing = false
    }
    if ([-z,x,z,-x][turn%4] >= extent-2200) {
      cmd.dx = Math.PI/2
      turn++
    }
    let simulationMs = 0
    for (let frame=0; frame<cadence; ++frame) {
      const start = now()
      step(game, frame ? boost : cmd)
      step(game, boost)
      simulationMs += now()-start
      requireCheck(game.status==='flying' && game.tick===s*HZ+2*(frame+1),
        'Endurance flight interrupted at '+game.tick)
      const delta = game.pos.map((n,i)=>n-previousPosition[i])
      previousPosition = game.pos.slice()
      distance += Math.hypot(...delta)
      maxSpeed = Math.max(maxSpeed,game.speed)
      camera.position.fromArray(game.pos)
      camera.quaternion.fromArray(game.q)
      camera.updateMatrixWorld()
      const velocity = delta.map(n=>n*cadence)
      const before = now()
      land.update(camera,'high',game.tick/HZ,velocity)
      const elapsed = now()-before
      const tile = Math.floor(game.pos[0]/CHUNK)+','+Math.floor(game.pos[2]/CHUNK)
      if (previousTile && tile!==previousTile) transitions.push(elapsed)
      else if (previousTile) preparing.push(elapsed)
      previousTile = tile
      observe()
      const r = land.stats()
      requireCheck(r.chunks===169 && r.predictChunks<=48 && r.builds-r.disposed===r.chunks+r.predictChunks,
        'Terrain residency or disposal mismatch')
      requireCheck(r.cache.cacheChunks<=r.cache.capacity && r.cache.cacheBytes<=4*1024**2,
        'Excessive terrain cache')
      maxGeometryBytes = Math.max(maxGeometryBytes,r.geometryBytes)
      maxCacheBytes = Math.max(maxCacheBytes,r.cache.cacheBytes)
      maxPrepared = Math.max(maxPrepared,r.predictChunks)
    }
    ticking.push(simulationMs/HZ)
    if (s===0 || (s+1)%(seconds/4)===0) snapshot('flight')
  }
  const final = land.stats()
  land.dispose()
  const disposed = land.stats()
  requireCheck(!scene.children.length && !disposed.geometryBytes && !disposed.chunks &&
    !disposed.predictChunks && created>0 && created===released && disposed.disposed===disposed.builds,
    'Tile resources survived disposal')
  snapshot('disposed')
  requireCheck(maxSpeed===620 && maxPrepared>0 && final.cache.evicted>0 && turn>0,
    'Expected boost, forecast, eviction and course changes')
  return {
    geometryHz:cadence, positionSamples:seconds*cadence, sites:game.sites.length, boxes:game.boxes.length,
    widthKm:extent/500, seconds, ticks:game.tick, turns:turn, distanceMetres:distance, maxSpeed,
    status:game.status, end:game.pos, maxGeometryBytes, maxCacheBytes, maxPrepared,
    meanTickPerSecondBatchMs:distribution(ticking), chunkTransitionMs:distribution(transitions),
    betweenTransitionsMs:distribution(preparing), final, teardown:{created,released,disposed:disposed.disposed}, memorySamples
  }
}

async function main(args) {
  if (args.length && (args[0]!=='--baseline' || args.length!==2)) {
    throw new Error('Use bun scripts/observatory.js [--baseline PATH]')
  }
  const sourceSha256 = {}
  const files = ['scripts/observatory.js','src/sim.js','src/expedition.js','src/lab.js','src/terrain.js',
    'src/landscape.js','src/geography.js','src/atlas.js','src/structures.js','src/hull.js',
    'vendor/three/three.core.min.js','vendor/three/three.module.min.js']
  for (const name of files) {
    const bytes = readFileSync(resolve(import.meta.dir, '..', name))
    sourceSha256[name] = new Bun.CryptoHasher('sha256').update(bytes).digest('hex')
  }
  const report = {
    sourceSha256,
    format:'free-vector.observatory.v1', runtime:Bun.version,
    platform:process.platform+'-'+process.arch, cpu:cpus()[0]?.model, seed:SEED,
    scope:'Bun CPU simulation and terrain geometry, no WebGL', gpu:'NOT RUN',
    commonRoute:[], endurance:[]
  }
  if (args.length) {
    const root = resolve(args[1])
    const git = (...cmd) => Bun.spawnSync(['git','-C',root,...cmd])
    const head = git('rev-parse','HEAD')
    const status = git('status','--porcelain')
    requireCheck(!head.exitCode && head.stdout.toString().trim()===MERGE &&
      !status.exitCode && !status.stdout.length, 'Expected clean FV-001 merge checkout')
    const baseline = await modules(root,true)
    report.baseline = MERGE
    compare(baseline,9000)
    report.commonRoute.push(compare(baseline,9000))
  }
  const candidate = await modules()
  for (const extent of [32000,64000]) {
    compare(candidate,extent)
    const common = compare(candidate,extent)
    common.structureProbe = structureProbe(candidate,candidate.createGame(SEED,'free',{extent}))
    report.commonRoute.push(common)
    report.endurance.push(endurance(candidate,extent,1200,true))
  }
  const [small, large] = report.commonRoute.slice(-2)
  requireCheck(small.checksum===large.checksum &&
    report.commonRoute.every(r=>r.active===169 && r.end.every((x,i)=>Math.abs(x-large.end[i])<1e-6)),
    'Mismatched benchmark routes')
  report.status = 'PASS'
  console.log(JSON.stringify(report,null,2))
}

if (import.meta.main) await main(Bun.argv.slice(2))
