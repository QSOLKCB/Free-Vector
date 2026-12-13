import * as T from '../vendor/three/three.module.min.js'
import { CELL, SIDE, CHUNK, chunkPositions } from './terrain.js'

// Build a seamless four-channel detail atlas. Each octave wraps separately,
// so mip filtering never reveals a periodic border.
function stoneTexture() {
  const n = 256
  const data = new Uint8Array(n * n * 4)
  let rng = 0x364803cd
  const noise = Float32Array.from({ length: n * n }, () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
    return rng / 4294967296
  })
  function sample(x, y, scale) {
    const i = Math.floor(x / scale), j = Math.floor(y / scale)
    const u = x / scale - i, v = y / scale - j
    const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v)
    const mask = n / scale - 1
    const a = (i + 1) & mask, b = ((j + 1) & mask) * n
    return (1 - t) * ((1 - s) * noise[i + j*n] + s * noise[a + j*n])
      + t * ((1 - s) * noise[i + b] + s * noise[a + b])
  }
  // Store a tileable cellular fracture field in the alpha channel. At a
  // Voronoi edge, the two nearest sites are almost equally far away.
  function cracks(x, y) {
    const cells = 16
    const u = x / cells, v = y / cells
    const a = Math.floor(u), b = Math.floor(v)
    let near = Infinity, next = Infinity
    for (let i = a-1; i <= a+1; i++) {
      for (let j = b-1; j <= b+1; j++) {
        const site = (i&15) + (j&15)*cells
        const dx = u - i - noise[site]
        const dy = v - j - noise[site + 256]
        const d = dx * dx + dy * dy
        if (d < near) {
          next = near
          near = d
        } else if (d < next) next = d
      }
    }
    return Math.min(1, 3 * (Math.sqrt(next) - Math.sqrt(near)))
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = (i + j*n) * 4
      const rough = sample(i, j, 1)
      const small = .45 * sample(i, j, 4) + .35 * sample(i, j, 2) + .2 * rough
      const broad = .58 * sample(i, j, 32) + .42 * sample(i, j, 16)
      data[k] = 255 * (.53 * broad + .24 * sample(i, j, 8) + .23 * small)
      data[k+1] = 255 * small
      data[k+2] = 255 * sample(i, j, 8)
      data[k+3] = 255 * cracks(i,j)
    }
  }
  const tex = new T.DataTexture(data, n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

const vertexShader = `
  attribute vec2 exposure;
  varying vec3 pos;
  varying vec3 smoothN;
  varying vec2 light;
  void main() {
    pos = position;
    smoothN = normal;
    light = exposure;
    vec3 p = position;
    #ifdef WATER
      p.y = 0.;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }
`

// Work in display colours for this hand-graded palette. Haze is matched to
// the scene's (linear) fog colour converted once on the CPU.
const fragmentShader = `
  uniform sampler2D stone;
  uniform vec3 haze;
  uniform float density;
  uniform float clock;
  uniform float detail;
  varying vec3 pos;
  varying vec3 smoothN;
  varying vec2 light;
  const vec3 sun = vec3(.55,.42,-.72);
  void main() {
    vec3 eye = cameraPosition - pos;
    float dist = length(eye);
    eye /= max(.001,dist);
    vec3 col;
    #ifdef WATER
      // Same XZ triangulation as the dry mesh. Its interpolated bed gives
      // shoreline depth without a terrain readback or a separate mask.
      vec2 uv = pos.xz * vec2(.0018,.012);
      vec3 waves = texture2D(stone,uv + vec2(.01,-.03)*clock).rgb
                 + texture2D(stone,uv.yx*.58 + vec2(.02,.035)*clock).rgb - 1.;
      vec4 chop = texture2D(stone, pos.xz*vec2(.012,.028) + waves.xy*.028 + vec2(-.008,.064)*clock);
      vec4 drift = texture2D(stone, pos.xz*vec2(.008,.0022) + waves.yz*.041 - vec2(.006,.011)*clock);
      vec3 normalW = normalize(vec3(waves.x*.22 + (chop.b-.5)*.26,1.,
        waves.z*.28 + (chop.r-.5)*.31));
      vec3 viewW = normalize(cameraPosition - vec3(pos.x,0.,pos.z));
      float fresnel = pow(1.-clamp(dot(normalW,viewW),0.,1.),3.);
      float spec = max(0.,dot(reflect(-viewW,normalW),sun));
      float depth = max(0.,-pos.y);
      vec3 water = mix(vec3(.18,.785,.72),vec3(.008,.298,.344),smoothstep(0.,26.,depth));
      water *= .57 + .39 * light.x + waves.y*.31 + (drift.r-.5)*.69 + (chop.g-.5)*.84;
      col = mix(water,vec3(.72,.84,.96),fresnel*(.48+.34*drift.r));
      float ripple = smoothstep(.62,.82,chop.g*.78 + drift.b*.22 + .28*waves.x);
      float foam = smoothstep(.41,.82,drift.b)*(1.-smoothstep(.08,.38,drift.a));
      col += vec3(.16,.21,.26) * (ripple + foam*.56);
      col += vec3(.45,.57,.55) * smoothstep(.72,.91,chop.b+.26*waves.y)
             * (1.-smoothstep(1.,6.,depth));
      col += (pow(spec,200.)*1.4 + pow(spec,8.)*.16) * vec3(1.,.93,.79);
      col += vec3(.28,.28,.21) * (1.-smoothstep(0.,1.8,depth + waves.z));
      if (pos.y > 0.) discard;
    #else
      vec3 facet = normalize(cross(dFdx(pos),dFdy(pos)));
      vec3 n = normalize(mix(smoothN,facet,.27));
      vec2 uv = pos.xz + pos.y*vec2(.57,-.41);
      vec4 warp = texture2D(stone,uv*.0081,-.65);
      vec4 rock = texture2D(stone,uv*.0023 + warp.rg*.013,-.65);
      vec4 sand = texture2D(stone,uv*.0164,-.93);
      // Complement the planar detail on steep slopes with a side projection
      // and keep mineral cracks legible when travelling near the ground.
      vec2 side = vec2(.65*pos.x + pos.z, pos.y*.97 - pos.x*.27);
      vec4 mineral = texture2D(stone,side*.0047 + (rock.gb-.5)*.025,-.92);
      vec4 gritMap = texture2D(stone,uv*.0041 + (sand.rb-.5)*.018,-.91);
      vec4 weather = texture2D(stone,pos.xz*.00052);
      float grit = (sand.g-.5)*.48 + (rock.g-.5)*.36 + (sand.r-.5)*.27;
      float mottling = (rock.r-.5)*.68 + (weather.r-.5)*.42 + grit;
      float h = pos.y + 51.*weather.r + 8.*rock.r + 9.*grit + .036*pos.z;
      vec3 bands = texture2D(stone,vec2((pos.x+pos.z)*.0007,h*.007)).rgb;
      float steep = 1.-smoothstep(.56,.95,n.y+grit*.46);
      vec4 stoneDetail = mix(gritMap,mineral,steep);
      float vein = 1.-smoothstep(.06,.42,stoneDetail.a + warp.g*.18 - .08);
      float grain = (stoneDetail.g-.5)*.95 + (warp.g-.5)*.72;
      mottling += grain*.61 - vein*(.22+.16*steep);
      vec3 sandstone = mix(vec3(.554,.214,.166),vec3(1.,.593,.319),
                          smoothstep(.26,.73,bands.r+grit*.52));
      sandstone *= .70 + .38 * bands.b + .25 * bands.g;
      float shale = smoothstep(.47,.69,weather.r + (rock.r-.5)*.44 + .12*grit);
      sandstone = mix(sandstone,vec3(.315,.217,.222),shale*.54);
      vec3 bank = mix(vec3(.88,.526,.306),vec3(.402,.49,.296),
                      smoothstep(.45,.58,weather.b*.42 + rock.r*.58 + grit*.85));
      bank = mix(bank,vec3(.93,.768,.51),1.-smoothstep(2.,17.,pos.y + grit*12.));
      vec3 albedo = mix(bank,sandstone,max(steep,smoothstep(72.,210.,pos.y)));
      albedo *= max(.26,1. + mottling*(1.03+.32*detail));
      float sunlit = max(0.,dot(n,sun) + grit*.38 + grain*.39) * light.x;
      float oxidation = smoothstep(.10,.24,rock.b*.58 + weather.r*.42 - .29 + grit*.23);
      albedo *= .76 + .24 * oxidation;
      vec3 ambient = vec3(.57,.47,.59) * (.77+.23*n.y);
      col = albedo * (ambient + sunlit*vec3(.86,.72,.52)) * light.y;
      col += vec3(.031,.049,.106) * (1.-sunlit) * light.y;
      col += vec3(.16,.128,.085)*smoothstep(.78,.95,stoneDetail.b+grain*.33)
            * (.22+sunlit);
      col *= .78 + .22*smoothstep(.1,5.,pos.y);
    #endif
    float d = density*dist;
    float fog = 1. - exp(-d*d);
    vec3 air = mix(vec3(.43,.552,.716),haze,smoothstep(.09,.94,fog));
    col = mix(col,air,pow(fog,.57));
    gl_FragColor = vec4(col,1.);
  }
`

const triangles = []
for (let j = 0; j < SIDE; j++) {
  for (let i = 0; i < SIDE; i++) {
    const a = i + j * (SIDE + 1), c = a + SIDE + 1
    triangles.push(a, c, a + 1, c, c + 1, a + 1)
  }
}

function buildChunk(terrain, x, z, land, sea) {
  const coords = chunkPositions(terrain, x, z)
  const normals = new Float32Array(coords.length)
  const exposure = new Float32Array(coords.length / 3 * 2)
  let wet = false
  const { knot } = terrain
  for (let k = 0; k < coords.length; k += 3) {
    const i = coords[k] / CELL, j = coords[k + 2] / CELL
    const h = coords[k + 1]
    if (h <= 0) wet = true
    const w = knot(i-1,j), e = knot(i+1,j), s = knot(i,j+1), n = knot(i,j-1)
    const nx = w - e, nz = n - s
    const f = 1 / Math.sqrt(nx * nx + 4 * CELL * CELL + nz * nz)
    normals[k] = nx * f
    normals[k+1] = 2 * CELL * f
    normals[k+2] = nz * f
    // A short horizon probe towards the sun and local concavity. Sampling
    // beyond the chunk edge keeps shading continuous at shared vertices.
    const horizon = Math.max(knot(i+2,j-3)-68, knot(i+5,j-7)-160,
      knot(i+9,j-12)-284, knot(i+15,j-20)-474)
    const index = k / 3 * 2
    exposure[index] = Math.max(.04, Math.min(1, .65 + (h-horizon)/108))
    exposure[index+1] = Math.max(.55, Math.min(1, .97-(w+e+s+n-4*h)*.0025))
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(triangles)
  geometry.setAttribute('position', new T.BufferAttribute(coords, 3))
  geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geometry.setAttribute('exposure', new T.BufferAttribute(exposure, 2))
  geometry.computeBoundingSphere()
  const ground = new T.Mesh(geometry, land)
  if (wet) {
    // The water vertex shader raises submerged vertices to the sea plane.
    // Use its own conservative bound when the entire chunk is submerged.
    const water = new T.Mesh(geometry, sea)
    water.boundingSphere = new T.Sphere(new T.Vector3((x+.5)*CHUNK,0,(z+.5)*CHUNK),
      CHUNK * Math.SQRT1_2)
    ground.add(water)
  }
  return ground
}

const radii = { retro: 4, classic: 5, high: 6, ultra: 7 }

export function createLandscape(scene, terrain) {
  const tiles = new Map()
  const stone = stoneTexture()
  const uniforms = {
    stone: { value: stone },
    haze: { value: new T.Color() },
    density: { value: 0 },
    clock: { value: 0 },
    detail: { value: 1 }
  }
  const land = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
  const sea = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, defines: { WATER: 1 } })
  let previous = ''
  function evict(key, mesh) {
    scene.remove(mesh)
    mesh.geometry.dispose()
    tiles.delete(key)
  }
  function update(camera, quality, time) {
    const r = radii[quality] ?? radii.high
    uniforms.haze.value.copy(scene.fog.color).convertLinearToSRGB()
    uniforms.density.value = Math.max(scene.fog.density, 2.2 / (CHUNK * r))
    uniforms.clock.value = time
    uniforms.detail.value = (r-4)/3
    const x = Math.floor(camera.position.x / CHUNK), z = Math.floor(camera.position.z / CHUNK)
    const view = [x,z,r].join(',')
    if (view === previous) return
    previous = view
    for (const [key, mesh] of tiles) {
      if (Math.abs(mesh.userData.x - x) > r || Math.abs(mesh.userData.z - z) > r) evict(key, mesh)
    }
    for (let i = x-r; i <= x+r; i++) {
      for (let j = z-r; j <= z+r; j++) {
        const key = i + ',' + j
        if (tiles.has(key)) continue
        const mesh = buildChunk(terrain, i, j, land, sea)
        mesh.userData = { x: i, z: j }
        tiles.set(key, mesh)
        scene.add(mesh)
      }
    }
  }
  return {
    update,
    dispose() {
      for (const [key, mesh] of tiles) evict(key, mesh)
      land.dispose()
      sea.dispose()
      stone.dispose()
    }
  }
}
