import { worldSeed } from './worlds.js'
import { region, weights } from './geography.js'
import { RIFT, CIRCUIT, layout } from './atlas.js'

// Cinder Reach. Positions are metres, with +Y up. Rendering and collision read
// the same binary32 knots, split along x + z = 1 within each unit grid cell.
export const CELL = 40
export const SIDE = 32
export const CHUNK = CELL * SIDE

function smooth(a, b, x) {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
const lerp = (a, b, t) => a + (b - a) * t

function noiseField(seed) {
  function hash(i, j) {
    let n = Math.imul(i, 0x41c64e6d) ^ Math.imul(j, 0x3c6ef35f) ^ seed
    n = Math.imul(n ^ n >>> 16, 0x7feb352d)
    n = Math.imul(n ^ n >>> 15, 0x846ca68b)
    return ((n ^ n >>> 16) >>> 0) / 4294967296
  }
  function noise(x, z, span) {
    const u = x / span, v = z / span
    const i = Math.floor(u), j = Math.floor(v)
    const f = smooth(0, 1, u - i), g = smooth(0, 1, v - j)
    return lerp(lerp(hash(i, j), hash(i + 1, j), f),
      lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g)
  }

  return { hash, noise }
}

function elevation(seed) {
  const { hash, noise } = noiseField(seed)
  return function sample(i, j) {
    const x = i * CELL, z = j * CELL
    const drift = 161 * Math.sin(z * .0035 + 1) + 58 * Math.sin(z * .008 + .7)
    const river = Math.abs(x - drift - 92 * (noise(150, z, 520) - .5))
    const grit = noise(x, z, 91) - .5
    const plates = noise(x + 900, z, 590)
    const ribs = noise(x - 440, z, 231)
    const shore = (river - 85 - plates * 79) * .27 + 27 * grit
    const terrace = 57 * smooth(.51,.79,ribs) * smooth(1,42,shore)
    const valley = Math.min(103, shore * (.53 + .48 * ribs) + 15 * ribs - 8 + terrace)
    const corridor = smooth(-6300, -5100, z) * smooth(4950, 3350, z)
    // The valley floor is capped through the *outer* knots of the route.
    // Interpolation cannot raise the surface above the highest corner.
    const cliff = 380 + 690 * plates + 222 * (ribs - .5) + 240 * Math.sin(z * .003 - x*.001)
    const ramp = smooth(Math.max(cliff - 145, 360), Math.max(505,cliff + 185), Math.abs(x))
    const wall = 1 - corridor * (1 - ramp)
    if (wall === 0) return valley

    const ridge = 1 - Math.abs(2 * noise(x + plates * 421, z, 1490) - 1)
    const mass = noise(x, z + 100, 2720)
    const spine = .38 * ridge + .38 * mass + .18 * ribs + .06 * grit
    const bluff = smooth(.33, .49, spine) * (1 - smooth(1450, 2600, Math.abs(x)))
    // A weathered basalt core occasionally stands proud of the sandstone.
    // Its footprint stays inside one 440 m patch and tapers before the edge.
    const a = Math.floor(x / 440), b = Math.floor(z / 440)
    const lx = x - (a * 440 + 148 + 144 * hash(a + 4, b - 2))
    const lz = z - (b * 440 + 148 + 144 * hash(a + 2, b + 7))
    const radius = Math.sqrt(lx * lx + .92 * lz * lz)
    const core = smooth(144, 25, radius)
    const column = 365 * smooth(.44, .94, hash(a - 6, b + 2))
      * (.43 * core + .57 * smooth(.38, .78, core + .33 * grit))
    const rock = 1590 * (spine - .317) + 209 * grit + 180 * bluff + column
    return lerp(valley, rock, wall)
  }
}

export function createTerrain(seed) {
  const sample = elevation(seed >>> 0)
  // Finite memo table for the playfield and its visible apron. A sparse set
  // of rows keeps short replays inexpensive. Outside it sampling stays pure.
  const rows = new Array(1024)
  function knot(i, j) {
    if (i < -512 || i >= 512 || j < -512 || j >= 512) return Math.fround(sample(i, j))
    const row = rows[j + 512] ??= new Float32Array(1024)
    const k = i + 512
    return row[k] || (row[k] = Math.fround(sample(i, j)))
  }
  return surface(knot)
}

// Both rulesets use the same triangle split, barycentric height and sweep.
export function surface(knot) {
  function ground(x, z) {
    const u = x / CELL, v = z / CELL
    const i = Math.floor(u), j = Math.floor(v)
    const f = u - i, g = v - j
    const b = knot(i + 1, j), c = knot(i, j + 1)
    if (f + g <= 1) return (1 - f - g) * knot(i, j) + f * b + g * c
    return (f + g - 1) * knot(i + 1, j + 1) + (1 - g) * b + (1 - f) * c
  }
  const height = (x, z) => Math.max(0, ground(x, z))

  function sweep(a, b, clearance = 0) {
    const [x, y, z] = a
    const dx = b[0] - x, dy = b[1] - y, dz = b[2] - z
    const gap = t => y - clearance + dy * t - ground(x + dx * t, z + dz * t)
    let start = gap(0)
    if (start <= 0 || y <= clearance) return 0
    // On each interval between X, Z and diagonal grid crossings, ground
    // and altitude are affine in t. Solve the sea plane independently.
    const finish = b[1] <= clearance ? (clearance - y) / dy : 1
    function boundary(p, delta) {
      if (!delta) return Infinity
      const index = delta > 0 ? Math.floor(p / CELL) + 1 : Math.ceil(p / CELL) - 1
      return (index * CELL - p) / delta
    }
    let tx = boundary(x, dx), tz = boundary(z, dz), td = boundary(x + z, dx + dz)
    const sx = CELL / Math.abs(dx), sz = CELL / Math.abs(dz), sd = CELL / Math.abs(dx + dz)
    let t = 0
    while (t < finish) {
      const next = Math.min(tx, tz, td, finish)
      const end = gap(next)
      if (end <= 0) return t + (next - t) * start / (start - end)
      if (tx === next) tx += sx
      if (tz === next) tz += sz
      if (td === next) td += sd
      t = next
      start = end
    }
    return b[1] <= clearance ? finish : null
  }
  return { knot, height, sweep }
}

// Coordinates shared with the mesh builder so seams can be audited directly.
export function chunkPositions(terrain, cx, cz) {
  const data = new Float32Array((SIDE + 1) ** 2 * 3)
  let n = 0
  for (let z = 0; z <= SIDE; z++) {
    for (let x = 0; x <= SIDE; x++) {
      const i = cx * SIDE + x, j = cz * SIDE + z
      data[n++] = i * CELL
      data[n++] = terrain.knot(i, j)
      data[n++] = j * CELL
    }
  }
  return data
}

// Raised impact rim with a shallow central rebound. The profile and its
// derivative vanish before the boundary of its parent patch.
function crater(d) {
  if (d >= 1.42) return 0
  const floor = .20 * smooth(.4, 0, d) - .7 * smooth(1, .44, d)
  return floor + smooth(.55, .97, d) * smooth(1.42, .97, d)
}

function continent(seed) {
  const legacy = elevation(seed)
  const { hash, noise } = noiseField(seed)
  function land(i, j) {
    const x = i * CELL, z = j * CELL
    const [ash, iron, green, glass] = weights(x, z)
    const rift = 1 - ash - iron - green - glass
    if (rift === 1 && Math.abs(z) <= 5000) return legacy(i, j)
    const grit = noise(x, z, 110) - .5
    const ribs = noise(x - 780, z, 470)
    const mass = noise(x, z, 4300)
    const fold = Math.abs(noise(x + ribs * 350, z, 1810) * 2 - 1)
    let y = 0
    if (rift > 0) {
      // The main river runs on the fault. Cross valleys periodically meet it
      // and split away. Their rock shoulders feed into both uplands.
      const fault = x - 1120 * Math.sin(z * .00036) - 307 * Math.sin(z * .0014)
      const branch = fault - 2440 * Math.sin(z * .00051 + 1) - 400 * (ribs - .5)
      const river = Math.min(Math.abs(fault), Math.abs(branch) * 1.43)
      const shoulders = smooth(180,610,river + (ribs - .5) * 300)
      const floor = Math.min(94,(river - 112) * .35 + grit * 35)
      const bluff = 175 + 680 * mass + 180 * ribs + 174 * grit + 455 * (1 - fold)
      const relief = lerp(floor, bluff, shoulders)
      y += rift * (Math.abs(z) >= 7200 ? relief :
        lerp(legacy(i,j), relief, smooth(5000,7200,Math.abs(z))))
    }
    if (ash > 0 || glass > 0) {
      // Isolated vents and impact bowls. The centre jitter and the largest
      // outer rim are both bounded so adjacent patches never clip a crater.
      const u = Math.floor(x / 5400), v = Math.floor(z / 5400)
      const dx = x - (u + .38 + .24 * hash(u,v)) * 5400
      const dz = z - (v + .38 + .24 * hash(u+15,v-4)) * 5400
      const distance = Math.sqrt(dx*dx + dz*dz)
      const radius = 658 + 740 * hash(u-32, v+12)
      if (ash > 0) {
        // Dark clinker flanks cut by meandering channels. At zero elevation
        // the same plane used for seas in other regions becomes molten rock.
        const flows = Math.abs(Math.sin(x*.0022 + 2.6*Math.sin(z*.0012) + ribs*1.2))
        const channels = smooth(.19,.82,flows + (mass-.5)*.7)
        const basalt = 54 + mass * 488 + (1 - fold) * 274 + ribs * 129
        const cones = 570 * smooth(2060,350,distance) + 449 * crater(distance/(radius*.53))
        y += ash * (channels*basalt + cones + grit*77 - 60)
      }
      if (glass > 0) {
        const dune = Math.sin(x*.018 + z*.005 + ribs*4 + 2.5*Math.sin(z*.003))
        const ridge = smooth(.45,.02,fold) * smooth(.36,.84,mass)
        const secondary = 230 * crater(distance / radius)
        const basin = Math.hypot(x-14000,z-14000)
        const exterior = 195 + 196*mass + 750*ridge + secondary
        const interior = 308 + 389*crater(basin/2800)
        const waves = 48*(.5+.5*dune)**2 + grit*22 + 54*ribs
        y += glass * (lerp(interior,exterior,smooth(3520,5240,basin)) + waves)
      }
    }
    if (iron > 0) {
      // Stair-step escarpments between broad, nearly level benches.
      const strata = mass*.46 + ribs*.19 + (1-fold)*.35 + grit*.05
      const mesa = 235 * smooth(.24,.34,strata) + 280 * smooth(.45,.54,strata)
          + 373 * smooth(.67,.76,strata)
      y += iron * (225 + 78*ribs + 44*grit + mesa)
    }
    if (green > 0) {
      const flood = Math.abs(Math.sin(x*.00075 + z*.00038 + 3*mass))
      const heights = smooth(.31,.81,flood + (ribs-.5)*.5)
      const hills = 730 * (1-fold) * smooth(.25,.75,mass) + 160*ribs + 35*grit
      y += green * (heights * hills + 126*(ribs-.5) + grit*22 - 15)
    }
    return y
  }
  return land
}

// Remote landforms use world metres. Hash absolute cell indices so adjacent
// patches generated in reverse order agree. Only the inputs to the shared
// surface change.
function frontier(worldId,seed) {
  const {noise,hash}=noiseField(seed)
  function disc(x,z,size) {
    const i=Math.floor(x/size), j=Math.floor(z/size)
    const dx=x/size-i-.38-.24*hash(i,j)
    const dz=z/size-j-.38-.24*hash(j+9,i-19)
    return Math.hypot(dx,dz)/.37
  }
  function relief(x,z) {
    const mass=noise(x,z,3600)
    const ridges=noise(x+1030,z,1080)
    const rock=noise(x,z,280)-.5
    const grit=noise(x,z,91)-.5
    const fold=1-Math.abs(2*ridges-1)
    const bend=x-1120*Math.sin(z*.00036)-307*Math.sin(z*.0014)
    switch(worldId){
      case 'iskra':{
        // Glaciation cuts parallel channels into the mountain chains.
        const d=Math.abs(Math.sin((bend+450*rock)*.00051))
        const ice=145*(mass-.54)+rock*26
        const crest=1250*fold*fold+390*ridges+145*rock+90*grit
        return ice+smooth(.09,.32,d)*smooth(.15,.54,mass)*(230+crest)
      }
      case 'vesper':{
        // A winding twin canyon between columns of weathered stone.
        const d=Math.min(Math.abs(bend),Math.abs(bend-3480*Math.sin(z*.00061)-5400))
        const column=smooth(1,.32,disc(x,z,1700)+.14*rock)
        const floor=54+38*rock+13*grit
        return floor+smooth(210,560,d+180*rock)*
          (185+530*mass+260*fold+111*rock+595*column**3+65*grit)
      }
      case 'aurelia':{
        const dune=.5+.5*Math.cos(.023*x+.006*z+5*ridges)
        const terrace=smooth(.49,.59,mass+.095*rock)
        const mesa=smooth(.62,.70,mass+.055*rock)
        return 97+151*ridges+25*grit+68*dune**2*(1-terrace)+
          terrace*(349+225*fold+74*rock)+mesa*(540+193*ridges)
      }
      case 'pelagos':{
        // Shoals meet the common 0 m ocean plane. A steep windward face
        // and shallower beaches separate the islands from deep channels.
        const shore=mass+.19*(ridges-.5)+rock*.085-.565
        const spine=smooth(.016,.28,shore)
        const shelf=shore*840+spine*(410+670*fold+175*rock)+23*grit
        // The Reef Chain crosses the Tidemark lane. Authored volcanic
        // cores stay recognisable while each seed wears different cliffs.
        if(x< -14500||x> -2740||z<3000||z>12300)return Math.max(-215,shelf)
        const cones=Math.max(
          1-Math.hypot((x+7340)/1810,(z-5140)/1510),
          .78-Math.hypot((x+4890)/1580,(z-7830)/1660),
          .94-Math.hypot((x+11130)/2290,(z-9560)/1920))
        const island=cones+.27*rock+.19*ridges
        const peaks=(1760+114*grit)*smooth(-.04,1.11,island)-228
        return Math.max(-215,shelf,peaks)
      }
      case 'brimstone':{
        const radius=disc(x,z,6100)+.065*rock
        const cone=1340*smooth(1,.21,radius)*smooth(.054,.23,radius)
        const river=Math.abs(Math.sin((bend+ridges*720)*.00069))
        const shelf=smooth(.10,.31,river)*smooth(.21,.56,mass)
        return -67+cone+shelf*(330+415*ridges+215*rock+99*grit)
      }
      case 'noctis':{
        const bowl=crater(1.44*disc(x,z,8400))
        const ridge= smooth(.42,.86,mass)*fold**3
        return 125+300*mass+68*rock+36*grit+316*bowl+860*ridge
      }
    }
  }
  return (i,j)=>Math.min(1780,relief(i*CELL,j*CELL))
}

// A static spatial index keeps preparation of each launch lane and site local.
// Masks are bounded in metres and affect the actual height field, so both
// physics and image generation see the same benches, channels and shores.
function earthworks(seed, extent, worldId) {
  const remote=worldId!=='cinder'
  const cells = new Map()
  const key = (i,j) => i + j * 1024
  function index(ax,az,bx,bz,radius,modify) {
    for (let i = Math.floor((Math.min(ax,bx)-radius)/CHUNK); i <= Math.floor((Math.max(ax,bx)+radius)/CHUNK); i++) {
      for (let j = Math.floor((Math.min(az,bz)-radius)/CHUNK); j <= Math.floor((Math.max(az,bz)+radius)/CHUNK); j++) {
        const k = key(i,j)
        if (!cells.has(k)) cells.set(k,[])
        cells.get(k).push(modify)
      }
    }
  }

  const decks = { ash:245, iron:550, glass:172, verdant:9, rift:42 }
  const shore=worldId==='pelagos'
  const localDeck=({iskra:126,vesper:257,aurelia:192,brimstone:169,noctis:222})[worldId]
  const launch = new Set(['falls', 'quartz', 'pad', 'caldera'])
  for (const {id,x:cx,z:cz,region,kind} of layout(seed,extent,worldId)) {
    const deck = kind === 'falls' ? 28 : !remote ? decks[region] :
      shore ? (kind==='pad'||kind==='power'?-12:23) : localDeck
    const lane = launch.has(id) ? 1380 : 0
    const span = kind === 'bridge' || kind === 'arch'
    index(cx,cz,cx,cz+lane,990,(x,z,h) => {
      const dx = x-cx, dz = z-cz
      const along = dz - Math.max(0,Math.min(dz,lane))
      const d2 = dx*dx + dz*dz
      const lateral = dx*dx + along*along
      if (span) {
        // Open water beneath stone arches, broad enough for a low pass.
        if (remote) return lerp(h,deck,smooth(930,540,Math.abs(dx))*smooth(530,180,Math.abs(dz)))
        if (region !== 'rift') return lerp(h,deck,smooth(550,378,Math.abs(dx))*smooth(366,127,Math.abs(dz)))
        const gorge = Math.min(84, Math.abs(dx)*.32 - 39)
        return lerp(h,gorge,smooth(525,220,Math.abs(dx))*smooth(800,200,Math.abs(dz)))
      }
      if (lateral >= 990**2) return h
      const grade = smooth(990**2, 660**2, lateral)
      h = lerp(h,Math.min(h,deck+130), grade)
      if (kind === 'falls') {
        // Pour over a rocky lip into the lagoon in front of the cascades.
        const bank = lerp(deck,-28,smooth(18,78,dz))
        return lerp(h,bank,smooth(680**2,320**2,lateral))
      }
      if(shore){
        // Avoid a circular shoreline around the flat structural footprint.
        const reach=657+97*Math.sin(x*.012+z*.009)+75*Math.sin(z*.018)
        return lerp(h,deck,smooth(reach*reach,380**2,d2))
      }
      return lerp(h,deck,smooth(631**2,remote?380**2:304**2,d2))
    })
  }

  for (const route of remote?[]:[RIFT,CIRCUIT]) {
    const rift = route === RIFT
    // Each knot is modified once per route, based on the closest segment.
    // Separate segment masks would leave scallops at the joins.
    const edges = route.slice(1).map(([x,z],k) => {
      const [a,b] = route[k], dx = x-a, dz = z-b
      return { a,b,dx,dz,scale:1/(dx*dx+dz*dz) }
    })
    const xs = route.map(p=>p[0]), zs = route.map(p=>p[1])
    index(Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs),710,(x,z,h) => {
      if (rift && z >= -5000) return h
      let near = Infinity
      for (const {a,b,dx,dz,scale} of edges) {
        const t = Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)*scale))
        near = Math.min(near, (x-a-t*dx)**2 + (z-b-t*dz)**2)
      }
      if (near >= 710**2) return h
      const d = Math.sqrt(near)
      if (!rift) return lerp(h,Math.min(h,580),smooth(710,260,d))
      const river = Math.min(97, (d-116)*.36 + 11*Math.sin(z*.013+x*.005))
      const cut = lerp(h,river,smooth(637,250,d))
      return lerp(h,cut,smooth(-5000,-5110,z))
    })
  }
  const base = remote?frontier(worldId,worldSeed(seed,worldId)):continent(seed)
  return function sample(i,j) {
    let h = base(i,j)
    const modifiers = cells.get(key(Math.floor(i/SIDE), Math.floor(j/SIDE)))
    if (modifiers) for (const modify of modifiers) h = modify(i*CELL,j*CELL,h)
    return h
  }
}

// A direct-mapped cache of 32×32 independent 1,280 m patches. No lookup
// depends on the renderer. A miss fills just the requested knot on demand.
const SLOTS = 32
export function createWorld(seed, extent = 64000, worldId = 'cinder') {
  if (extent !== 32000 && extent !== 64000) throw new RangeError('Unsupported world radius')
  seed >>>= 0
  const sample = earthworks(seed,extent,worldId)
  const slots = new Array(SLOTS * SLOTS)
  let hits = 0, misses = 0, evicted = 0, cacheChunks = 0
  function knot(i, j) {
    const a = Math.floor(i / SIDE), b = Math.floor(j / SIDE)
    const ix = (a & (SLOTS-1)) + SLOTS * (b & (SLOTS-1))
    let entry = slots[ix]
    if (!entry || entry.a !== a || entry.b !== b) {
      if (entry) evicted++
      else cacheChunks++
      const data = entry ? entry.data : new Float32Array(SIDE * SIDE)
      entry = slots[ix] = { a, b, data: data.fill(NaN) }
    }
    const k = (i & (SIDE-1)) + SIDE * (j & (SIDE-1))
    const h = entry.data[k]
    if (!Number.isNaN(h)) {
      hits++
      return h
    }
    misses++
    return entry.data[k] = Math.fround(sample(i, j))
  }
  return {
    ...surface(knot), seed, extent, region, weights, worldId, terrainSeed:worldSeed(seed,worldId),
    mapHeight: (x,z) => Math.max(0,Math.fround(sample(Math.round(x/CELL),Math.round(z/CELL)))),
    stats: () => ({ hits, misses, evicted, cacheChunks, capacity:slots.length,
      cacheBytes:cacheChunks*SIDE*SIDE*4, hitRate:hits/Math.max(1,hits+misses) })
  }
}
