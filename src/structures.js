// The survey catalogue and seed fully determine the solids. Each record is
// one enclosing, closed box. Decorative profiles only carve inside that box.
const nickel = 0x849398, ivory = 0xe0dccb, basalt = 0x333443, steel = 0x556174
const aqua = 0x51f3ff, amber = 0xffae38, lava = 0xff560f, ore = 0x844637
const sides = [-1, 1]
// Endpoints are representable even in the furthest 128 km world sectors.
// Round outwards so uploading a vertex to float32 cannot enlarge the solid.
const lower = n => Math.floor(n * 256)/256
const upper = n => Math.ceil(n * 256)/256

function randomSource(seed, id) {
  let word = (seed ^ 0x75bc6a91) >>> 0
  for (const letter of String(id)) word = Math.imul(word ^ letter.charCodeAt(0), 16777619)
  return () => {
    word = (Math.imul(word, 1664525) + 1013904223) >>> 0
    return word / 4294967296
  }
}

function populate(terrain, site, boxes) {
  const { x, z, id, kind } = site
  const random = randomSource(terrain.seed, id)
  const accent = random() > .5 ? 0xff7d25 : 0xdb4927
  const floor = (dx, dz) => terrain.height(x + dx, z + dz)
  const base = floor(0, 0)
  const span = kind === 'arch' || kind === 'bridge'
  // X/Z offsets relative to the site. Bottom and top are above its datum.
  function part(dx, dz, bottom, top, width, depth, paint, finish = 'metal', form = 'block') {
    boxes.push({
      site: id, form, finish, paint,
      min: [lower(x + dx - width / 2), lower(base + bottom), lower(z + dz - depth / 2)],
      max: [upper(x + dx + width / 2), upper(base + top), upper(z + dz + depth / 2)]
    })
  }
  function pier(dx, dz, top, w, d, color = steel, finish = 'metal', form = 'block') {
    // Anchor into the ground even on a steep face. On a shore these continue
    // beneath the shared water plane. No terrain edits or raised collision pads.
    part(dx, dz, Math.min(top - 12, span ? floor(dx, dz)-base : 0) - 32,
      top, w, d, color, finish, form)
  }
  function mast(dx, dz, y, h) {
    part(dx, dz, y, y+h, 10, 10, nickel, 'hazard')
    part(dx, dz, y+h, y+h+6, 10, 10, lava, 'light')
  }
  function operations(dx, dz, h, w) {
    pier(dx, dz, h, w, w, basalt)
    part(dx, dz, h, h+21, w+19, w+19, ivory, 'windows')
    part(dx, dz, h+21, h+26, w+24, w+24, accent)
    mast(dx-12, dz, h+26, 38)
  }

  switch (kind) {
    case 'station': {
      // Three instrument laboratories joined by enclosed transfer tubes.
      for (const sign of sides) {
        part(68*sign, 0, 65, 85, 94, 25, nickel, 'windows')
        pier(135*sign, 0, 61, 44, 44, steel, 'metal', 'drum')
        part(135*sign, 0, 61, 100, 89, 89, ivory, 'windows', 'drum')
        part(135*sign, 0, 100, 114, 83, 83, accent, 'metal', 'cap')
        for (let n = 0; n < 3; n++) {
          const sx = sign * (60 + 52*n)
          pier(sx, -115, 36, 8, 8)
          part(sx, -115, 36, 42, 48, 86, 0x2f4985, 'solar')
        }
      }
      pier(0, 0, 147, 99, 99, ivory, 'windows', 'drum')
      part(0, 0, 147, 154, 110, 110, aqua, 'light', 'drum')
      part(0, 0, 154, 191, 106, 106, 0xbcf2fa, 'facets', 'dome')
      break
    }
    case 'mine': {
      // Ore headframe, pulley housing and suspended grab.
      const mirror = random() < .5 ? 1 : -1
      for (const s of sides) {
        for (const t of sides) pier(81*s, 39*t, 196, 24, 28, accent, 'hazard')
        for (let y = 75; y < 180; y += 60) part(81*s, 0, y, y+12, 32, 105, steel)
      }
      part(18*mirror, 0, 196, 222, 387, 93, accent, 'hazard')
      part(-90*mirror, 0, 222, 254, 81, 76, ivory, 'windows')
      for (const t of sides) part(159*mirror, 15*t, 68, 196, 4, 4, basalt)
      part(159*mirror, 0, 39, 68, 41, 50, amber, 'hazard')
      pier(-159*mirror, 0, 93, 75, 75, nickel, 'metal', 'drum')
      part(-159*mirror, 0, 93, 107, 83, 83, amber, 'hazard', 'drum')
      break
    }
    case 'array':
      for (const i of [-1, 0, 1]) {
        const h = i === 0 ? 148 : 52 + 40*random()
        const r = i === 0 ? 146 : 114
        const sx = 154*i, sz = i === 0 ? -50 : 42
        pier(sx, sz, h, 42, 42, steel, 'hazard', 'drum')
        part(sx, sz, h-3, h+14, 62, 62, accent, 'metal', 'drum')
        part(sx, sz, h+14, h+14+r*.59, r, r*.81, ivory, 'facets', 'dish')
        mast(sx, sz+10, h+8, r*.66+22)
      }
      break
    case 'settlement':
      // Narrow service streets between towers and lit skywalks.
      for (let j = -1; j <= 1; j++) {
        for (let i = -2; i <= 2; i++) {
          const h = 66 + 145*random() + 28*(1-j)
          const w = 45 + 23*random()
          pier(i*83, 99*j, h, w, 68, random() < .5 ? nickel : steel, 'windows')
          part(i*83, 99*j, h, h+10, w-5, 54, i ? basalt : accent)
          if (i === 0) mast(0, 99*j, h+10, 14)
          if (i < 2) part(i*83+41, 99*j, 41, 52, 46, 17, ivory, 'windows')
        }
      }
      break
    case 'power':
      for (const s of sides) {
        const dx = s * 104
        pier(dx, 0, 46, 150, 150, basalt, 'metal', 'drum')
        part(dx, 0, 46, 54, 154, 154, aqua, 'light', 'drum')
        part(dx, 0, 54, 137, 148, 148, ivory, 'metal', 'neck')
        part(dx, 0, 137, 210, 114, 114, nickel, 'metal', 'flare')
        part(dx, 0, 210, 224, 122, 122, accent, 'steam', 'drum')
      }
      part(0, 0, 32, 64, 92, 42, steel, 'hazard')
      operations(0, 120, 63, 54)
      break
    case 'fuel':
      for (const s of sides) {
        for (const i of [-1, 0, 1]) {
          const dx = 121*i, dz = s*83
          const h = 101 + random()*47
          pier(dx, dz, h, 94, 94, ivory, 'hazard', 'drum')
          part(dx, dz, h, h+13, 97, 97, accent, 'metal', 'drum')
          part(dx, dz, h+13, h+29, 93, 93, nickel, 'metal', 'dome')
          part(dx, s*23, 46, 61, 15, 56, amber)
        }
      }
      part(0, 0, 46, 61, 270, 20, steel)
      break
    case 'pad':
      for (const s of sides) for (const t of sides) {
        pier(66*s, 66*t, 45, 33, 33, steel, 'hazard')
        part(78*s, 78*t, 59, 64, 10, 10, aqua, 'light')
      }
      part(0, 0, 43, 59, 252, 252, nickel, 'pad', 'drum')
      operations(-151, -109, 138, 52)
      break
    case 'radar':
      pier(0, 0, 113, 87, 87, ivory, 'windows', 'drum')
      part(0, 0, 113, 130, 164, 164, accent, 'hazard', 'drum')
      part(0, 0, 130, 227, 155, 155, 0xd5f8ff, 'facets', 'dome')
      for (const s of sides) mast(56*s, 0, 113, 147)
      break
    case 'wreck':
      // A stranded bulk carrier. The broken spine and missing port fin are
      // exposed to the sand. The two drive housings face the approach.
      pier(0, -143, 59, 51, 65, basalt)
      pier(0, -87, 87, 84, 56, ore, 'windows')
      pier(0, 38, 71, 97, 157, 0x705255)
      for (const s of sides) {
        for (let i = 0; i < 4; i++)
          pier(s*(66+i*37), 50+i*22, 47-8*i, 42, 94-i*16, i===3 ? ore : nickel)
        pier(s*48, 121, 82, 74, 81, ore)
        part(s*48, 168, 8, 72, 64, 21, 0x181625, 'engine')
      }
      part(58, 121, 82, 147, 16, 71, ore, 'hazard', 'neck')
      break
    case 'ancient':
      for (const s of sides) {
        for (const t of sides) {
          const h = 157 + 94*random()
          pier(s*109, t*76, h, 54, 54, 0x433256, 'glyph')
          part(s*109, t*76, h, h+35, 54, 54, 0xf7b147, 'metal', 'cap')
        }
        part(109*s, 0, 120, 139, 40, 134, 0xb48547, 'glyph')
      }
      pier(0, 0, 34, 140, 140, basalt, 'glyph')
      part(0, 0, 34, 128, 75, 75, 0x52ebd4, 'glass', 'spire')
      break
    case 'bridge':
      for (const s of sides) {
        for (const dx of [223, 365]) {
          pier(dx*s, 0, 351, 76, 110, nickel, 'hazard')
          part(dx*s, 0, 324, 351, 95, 129, accent)
        }
        part(0, s*40, 380, 397, 855, 14, steel)
        for (let dx = -380; dx <= 380; dx+=76)
          part(dx, s*40, 397, 402, 20, 13, aqua, 'light')
      }
      part(0, 0, 351, 380, 860, 94, steel, 'channel')
      break
    case 'arch':
      for (const s of sides) {
        // Eroded shoulders, stepped voussoirs and a single capstone.
        for (let i = 0; i < 4; i++) {
          const dx = s*(220+i*53)
          pier(dx, 11*Math.sin(i*2), 443 - 18*i*i + 23*random(), 89, 148-14*i, 0x995951, 'stone', 'rock')
        }
        part(146*s, 0, 352, 461, 130, 107, 0xbc7753, 'stone', 'rock')
      }
      part(0, 0, 403, 475, 236, 100, 0x9b5550, 'stone', 'rock')
      break
    case 'defence':
      // A dormant perimeter of shield pylons around the watch post.
      for (let i = 0; i < 8; i++) {
        const a = i*Math.PI/4, dx = 149*Math.sin(a), dz = 149*Math.cos(a)
        pier(dx, dz, 102, 50, 50, steel, 'metal', 'neck')
        part(dx, dz, 102, 124, 48, 48, accent, 'hazard')
        part(dx, dz, 124, 137, 35, 35, amber, 'light')
      }
      operations(0, 0, 206, 91)
      break
    case 'portal':
      // The excavation is sealed. No void, trigger or hidden level.
      pier(0, -22, 171, 238, 144, basalt, 'sealed')
      for (const s of sides) {
        pier(s*133, 0, 192, 34, 164, accent, 'hazard')
        part(s*133, 0, 192, 200, 36, 165, lava, 'light')
      }
      part(0, 0, 171, 191, 260, 144, nickel, 'hazard')
      break
    case 'crystal':
    case 'grove':
    case 'vent': {
      const count = kind === 'grove' ? 28 : 18
      for (let i = 0; i < count; i++) {
        const theta = i*2.399963, r = Math.sqrt(i/count)*217
        const dx = Math.cos(theta)*r, dz = Math.sin(theta)*r
        const w = 33 + random()*32
        const h = (1-r/430)*(137+random()*82)
        if (kind === 'crystal') {
          const color = i%3 ? 0x5df8fa : 0xc1a3ff
          pier(dx, dz, h*.78, w, w, color, 'glass', 'drum')
          part(dx, dz, h*.78, h, w, w, color, 'glass', 'spire')
        } else if (kind === 'grove') {
          const y = h*.52
          pier(dx, dz, y, 10, 10, 0x4b393a, 'wood', 'neck')
          part(dx, dz, y-5, y+24, w*1.46, w*1.46, i%3 ? 0x36bc82 : 0xadc947, 'leaf', 'crown')
        } else {
          const y = h*.44
          pier(dx, dz, y, w, w, 0x3e3244, 'stone', 'rock')
          if (i%4 === 0) part(dx, dz, y-1, y+5, w*.8, w*.8, lava, 'fumarole', 'drum')
        }
      }
      break
    }
    case 'falls':
      for (let i = -3; i <= 3; i++) {
        pier(57*i, 0, 211-10*i*i, 81, 114, 0x4d5e58, 'stone', 'rock')
        if (Math.abs(i)<=1)
          part(57*i, 54, -base-1, 215-10*i*i, 53, 28, 0x90fafa, 'cascade')
      }
      break
    default: throw new RangeError('Unknown site family ' + kind)
  }
}

export function buildStructures(terrain, sites) {
  const boxes = []
  for (const site of sites) populate(terrain, site, boxes)
  return boxes
}
