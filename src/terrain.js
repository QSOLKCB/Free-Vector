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

function elevation(seed) {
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
