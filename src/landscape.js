import * as T from '../vendor/three/three.module.min.js'
import { CELL, SIDE, CHUNK } from './terrain.js'
import { horizonShader } from './planet-sky.js'
import { PLANETS, SKY_STYLE } from './planets.js'
import { seas, surfaces } from './frontier-materials.js'
import { HUBS } from './atlas.js'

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
  attribute vec4 geology;
  varying vec3 pos;
  varying vec3 smoothN;
  varying vec2 light;
  varying vec4 biome;
  void main() {
    pos = position;
    smoothN = normal;
    light = exposure;
    biome = geology;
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
  uniform int planetStyle;
  uniform vec3 middleSky;
  ${horizonShader}
  uniform vec3 lowRock;
  uniform vec3 highRock;
  uniform vec3 ocean;
  uniform float density;
  uniform float clock;
  uniform float detail;
  uniform float overhead;
  uniform bool careerDeck;
  uniform float skyFade;
  uniform vec3 companionLight;
  uniform vec2 veil;
  varying vec3 pos;
  varying vec3 smoothN;
  varying vec2 light;
  varying vec4 biome;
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
      #ifdef FRONTIER
      ${seas}
      #else
      #ifdef REACH
        // Breakers follow the interpolated shoreline, including the bends
        // in the fault. Both patterns borrow the existing animated samples.
        float nearWater = (1.-smoothstep(310.,1850.,dist)) * (.58+.42*detail);
        float surf = 1.-smoothstep(.5,6.,depth + 4.*waves.r + 2.*(chop.g-.5));
        float bubbles = 1.-smoothstep(.13,.51,chop.a + .32*waves.g);
        float filaments = smoothstep(.40,.82,drift.g + .44*waves.b + .18*bubbles);
        float lace = surf*(.36+.50*bubbles+.42*filaments);
        float river = 1.-dot(biome,vec4(1.));
        // Foam streaks break up parallel to the moving, stretched wave crests.
        lace += river*.38*filaments*smoothstep(.42,.78,chop.r+.36*bubbles);
        col = mix(col,vec3(.82,.98,.97),min(.87,lace*nearWater));
        // At Veil Falls, fronts expand out from the foot of the three
        // curtains. A capsule follows the width of the combined plunge pool.
        vec2 pool = pos.xz - veil;
        if (abs(pool.x)<250. && abs(pool.y)<180.) {
          float r = length(vec2(max(abs(pool.x)-63.,0.),pool.y)) + 13.*waves.z;
          float wake = 1.-smoothstep(18.,164.,r);
          float ring = .5+.5*cos(r*.22-clock*2.2+2.*drift.r);
          float spray = .78*(1.-smoothstep(5.,59.,r)) + wake*(.43*ring+.64*bubbles);
          col = mix(col,vec3(.87,1.,1.),min(.94,spray));
        }
      #endif
      if (planetStyle!=0) {
        float shine=dot(col,vec3(.24,.62,.14));
        col=mix(col,ocean*shine*1.52,.77)+.18*haze*fresnel;
      }
      if (biome.x > 0.) {
        // In the northwest the same physical reference plane carries lava.
        // Advection of the crust is purely cosmetic.
        float cells = smoothstep(.04,.31,abs(chop.a-.33) + .18*waves.x);
        float heat = clamp(.36 + .81*cells + .5*(drift.g-.5) - .17*waves.y,0.,1.);
        vec3 magma = mix(vec3(.15,.033,.044),vec3(1.45,.29,.025),heat);
        magma += vec3(.32,.71,.16)*pow(heat,7.);
        col = mix(col,magma,biome.x);
      }
      #endif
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
      #ifdef FRONTIER
      ${surfaces}
      #else
      vec3 sandstone = mix(vec3(.554,.214,.166),vec3(1.,.593,.319),
                          smoothstep(.26,.73,bands.r+grit*.52));
      sandstone *= .70 + .38 * bands.b + .25 * bands.g;
      float shale = smoothstep(.47,.69,weather.r + (rock.r-.5)*.44 + .12*grit);
      sandstone = mix(sandstone,vec3(.315,.217,.222),shale*.54);
      vec3 bank = mix(vec3(.88,.526,.306),vec3(.402,.49,.296),
                      smoothstep(.45,.58,weather.b*.42 + rock.r*.58 + grit*.85));
      bank = mix(bank,vec3(.93,.768,.51),1.-smoothstep(2.,17.,pos.y + grit*12.));
      vec3 albedo = mix(bank,sandstone,max(steep,smoothstep(72.,210.,pos.y)));
      float fissure = 0.;
      if (biome.x > 0.) {
        vec3 clinker = mix(vec3(.124,.099,.146),vec3(.37,.257,.294),bands.r);
        albedo = mix(albedo,clinker,biome.x);
        float pulse = .81 + .18*sin(clock*1.7 + 5.*weather.r + 4.*warp.b);
        float crack = 1. - smoothstep(.035,.112,stoneDetail.a + .09*warp.g);
        fissure = biome.x * pulse * (crack*smoothstep(.45,.77,weather.b)
          + .64*(1.-smoothstep(.0,34.,pos.y + grit*20.)));
      }
      if (biome.y > 0.) {
        vec3 ore = mix(vec3(.255,.237,.302),vec3(.626,.399,.314),bands.b + grain*.29);
        vec3 slate = mix(vec3(.268,.333,.387),vec3(.68,.627,.53),weather.g);
        albedo = mix(albedo,mix(slate,ore,max(steep,.67*shale)),biome.y);
      }
      if (biome.z > 0.) {
        // Lowland moss gives way to bluish exposed rock on steep faces and
        // high ridges. The wet fringe is a brighter band of reeds.
        float loam = smoothstep(.25,.76,rock.r*.39+weather.b*.61+grain*.22);
        vec3 meadow = mix(vec3(.072,.32,.244),vec3(.62,.80,.285),loam);
        float timber = smoothstep(.27,.54,weather.r + grain*.19);
        meadow = mix(meadow,vec3(.075,.325,.285),timber*.69);
        meadow += vec3(.23,.26,.065)*(1.-smoothstep(0.,18.,pos.y+grit*23.));
        vec3 crag = mix(vec3(.18,.256,.316),vec3(.632,.68,.555),bands.r);
        float bare = max(steep,smoothstep(335.,596.,pos.y + grit*137.));
        albedo = mix(albedo,mix(meadow,crag,bare),biome.z);
      }
      if (biome.w > 0.) {
        float ripple = sin(pos.x*1.78 + pos.z*.61 + warp.g*17. + grit*5.);
        vec3 dune = mix(vec3(.84,.539,.315),vec3(1.23,1.03,.684),weather.r);
        dune += (.056*ripple + grain*.09)*(1.-smoothstep(120.,550.,dist));
        vec3 ochre = mix(vec3(.43,.199,.126),vec3(.856,.486,.297),bands.g);
        albedo = mix(albedo,mix(dune,ochre,steep),biome.w);
      }
      // Grade the unlit geological layers. Preserve their bedding, facets,
      // roughness, glints and lava emission independently of the local sky.
      if(planetStyle!=0){
        float grade=dot(albedo,vec3(.32,.54,.14));
        float mineralBand=smoothstep(.19,.71,grade+.21*bands.r-.11*steep);
        if(planetStyle==${SKY_STYLE.aurora}){
          float snow=smoothstep(-60.,160.,pos.y+80.*weather.b-280.*steep);
          mineralBand=max(mineralBand*.68,snow);
        }
        if(planetStyle==${SKY_STYLE.lagoon})
          mineralBand=mix(mineralBand,1.-steep,.44);
        vec3 surface=mix(lowRock,highRock,mineralBand);
        albedo=mix(albedo,surface,.88);
      }
      albedo *= max(.26,1. + mottling*(1.03+.32*detail));
      float sunlit = max(0.,dot(n,sun) + grit*.38 + grain*.39) * light.x;
      float oxidation = smoothstep(.10,.24,rock.b*.58 + weather.r*.42 - .29 + grit*.23);
      albedo *= .76 + .24 * oxidation;
      vec3 ambient = vec3(.57,.47,.59) * (.77+.23*n.y);
      col = albedo * (ambient + sunlit*vec3(.86,.72,.52)) * light.y;
      col += vec3(.031,.049,.106) * (1.-sunlit) * light.y;
      col += vec3(.16,.128,.085)*smoothstep(.78,.95,stoneDetail.b+grain*.33)
            * (.22+sunlit);
      #ifdef REACH
        // Split the existing cellular field into dark joints and pale lips.
        // Filter the edge against its screen footprint before adding relief.
        float joint = stoneDetail.a + .12*(warp.g-.5);
        float width = .06 + min(.5,fwidth(joint));
        float lip = 1.-smoothstep(.02,width,abs(joint-.26));
        float split = 1.-smoothstep(.05,.07+width,joint);
        float relief = steep*(1.-smoothstep(155.,750.,dist))*(.44+.56*detail);
        col *= 1. + relief*(.20*lip-.28*split+.17*(rock.b-.5));
      #endif
      col *= .78 + .22*smoothstep(.1,5.,pos.y);
      col += fissure*vec3(1.4,.312,.028);
      #endif
    #endif
    // Seen from above the deck, haze follows the horizontal distance to
    // the tile boundary. Keep nadir detail without exposing the tile edges.
    float d = density*mix(dist,length(vec3(cameraPosition.xz-pos.xz,(cameraPosition.y-pos.y)*.105)),overhead);
    float fog = 1. - exp(-d*d);
    vec3 air = mix(vec3(.43,.552,.716),haze,smoothstep(.09,.94,fog));
    // Tint only the intermediate haze so the horizon still meets the sky.
    vec3 scatter = biome.x*vec3(.28,-.15,-.20) + biome.y*vec3(-.06,-.045,.03)
                 + biome.z*vec3(-.29,.127,.134) + biome.w*vec3(.24,.128,-.089);
    if(planetStyle!=0){
      // Give the nearer ridges contrast even when flying at gate altitude.
      // Fade to the exact horizon colour before the resident tile edge.
      #ifdef FRONTIER
        fog=mix(.055*min(1.,d),1.,smoothstep(1.18,2.17,d));
      #else
        fog=mix(.055*min(1.,d),1.,smoothstep(.98,2.17,d));
      #endif
      vec3 edge=aerialHaze(normalize(pos-cameraPosition),haze,middleSky);
      air=mix(haze*.55,edge,smoothstep(.0,.94,fog));
      scatter*=.17;
    }
    float distanceFade=planetStyle==0 ? pow(fog,.57) : fog;
    if(careerDeck && planetStyle==0){
      // The Shipyard used the destination grade above the Plateau. Retain
      // the Reach palette but open the same sightline from a carrier gate.
      float climb=smoothstep(1500.,2260.,cameraPosition.y);
      float corridor=mix(.055*min(1.,d),1.,smoothstep(1.18,2.17,d));
      distanceFade=mix(distanceFade,corridor,climb);
    }
    col = mix(col,air + scatter*(1.-fog),distanceFade);
    gl_FragColor = vec4(mix(col,haze,skyFade),1.);
  }
`

// At distance replace 2×2 interior cells by two triangles. Keep every edge
// knot. Border cells fan out from their centres to meet all adjacent detail
// levels, including both edges at a corner. No skirts, overlaps or T-joints.
function topology(coarse) {
  const indices = [], vertices = [], lookup = new Map()
  function vertex(x,z) {
    const key = x + (SIDE+1)*z
    if (!lookup.has(key)) {
      lookup.set(key,vertices.length)
      vertices.push([x,z])
    }
    return lookup.get(key)
  }
  const step = coarse ? 2 : 1
  for (let z=0; z<SIDE; z+=step) for (let x=0; x<SIDE; x+=step) {
    const hi = x+step, far = z+step
    const a=vertex(x,z), b=vertex(x,far), c=vertex(hi,far), d=vertex(hi,z)
    if (!coarse || (x>0 && z>0 && hi<SIDE && far<SIDE)) {
      indices.push(a,b,d,b,c,d)
      continue
    }
    const centre=vertex(x+1,z+1)
    const ring = [a]
    if (x===0) ring.push(vertex(x,z+1))
    ring.push(b)
    if (far===SIDE) ring.push(vertex(x+1,far))
    ring.push(c)
    if (hi===SIDE) ring.push(vertex(hi,z+1))
    ring.push(d)
    if (z===0) ring.push(vertex(x+1,z))
    ring.push(a)
    for (let i=1; i<ring.length; i++) indices.push(centre,ring[i-1],ring[i])
  }
  return {indices,vertices}
}
const full = topology(false), distant = topology(true)

function buildChunk(terrain, tile, land, sea) {
  const {x,z,coarse} = tile
  const {indices,vertices} = coarse ? distant : full
  const coords = new Float32Array(vertices.length*3)
  const normals = new Float32Array(coords.length)
  const exposure = new Float32Array(vertices.length*2)
  const geology = new Float32Array(vertices.length*4)
  let wet = false
  const { knot } = terrain
  for (let index=0; index<vertices.length; index++) {
    const k=index*3
    const i=x*SIDE+vertices[index][0], j=z*SIDE+vertices[index][1]
    const h = knot(i,j)
    coords[k]=i*CELL
    coords[k+1]=h
    coords[k+2]=j*CELL
    if (terrain.weights) geology.set(terrain.weights(i*CELL,j*CELL),4*index)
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
    exposure[index*2] = Math.max(.04, Math.min(1, .65 + (h-horizon)/108))
    exposure[index*2+1] = Math.max(.55, Math.min(1, .97-(w+e+s+n-4*h)*.0025))
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.BufferAttribute(coords, 3))
  geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geometry.setAttribute('exposure', new T.BufferAttribute(exposure, 2))
  geometry.setAttribute('geology', new T.BufferAttribute(geology, 4))
  geometry.computeBoundingSphere()
  const ground = new T.Mesh(geometry, land)
  tile.bytes = coords.byteLength + normals.byteLength + exposure.byteLength
    + geology.byteLength + geometry.index.array.byteLength
  ground.userData = tile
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
function windowAt(cx,cz,r,expanded) {
  const wanted = new Map()
  const fullRadius = Math.max(2,r-3)
  for (let x=cx-r; x<=cx+r; x++) for (let z=cz-r; z<=cz+r; z++) {
    const distance=Math.max(Math.abs(x-cx),Math.abs(z-cz))
    const coarse=expanded && distance>fullRadius
    wanted.set(x+','+z+','+Number(coarse),{x,z,coarse})
  }
  return wanted
}

export function createLandscape(scene, terrain) {
  const tiles = new Map(), staged = new Map()
  const expanded = !!terrain.extent
  const stone = stoneTexture()
  let current
  const uniforms = {
    planetStyle: { value: 0 },
    companionLight: { value: new T.Vector3(0,0,1) },
    middleSky: { value: new T.Color() },
    lowRock: { value: new T.Color() },
    highRock: { value: new T.Color() },
    ocean: { value: new T.Color() },
    stone: { value: stone },
    haze: { value: new T.Color() },
    density: { value: 0 },
    clock: { value: 0 },
    veil: { value: new T.Vector2(...HUBS.verdant).add(new T.Vector2(0,68)) },
    detail: { value: 1 },
    overhead: {value:0},
    skyFade:{value:0},
    careerDeck:{value:false}
  }
  const defines = expanded ? { REACH: 1 } : {}
  if (terrain.worldId && terrain.worldId !== 'cinder') defines.FRONTIER=1
  const land = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, defines })
  const sea = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, defines: { ...defines, WATER: 1 } })
  let previous = '', forecast = '', queue = [], hidden=false
  let builds=0, disposed=0, geometryBytes=0, lodChunks=0
  let buildMs=0, transitionMs=0, maxTransitionMs=0
  function build(tile) {
    const start=performance.now()
    const mesh=buildChunk(terrain,tile,land,sea)
    buildMs+=performance.now()-start
    geometryBytes+=tile.bytes
    builds++
    return mesh
  }
  function evict(cache,key,mesh) {
    if (cache===tiles) scene.remove(mesh)
    mesh.geometry.dispose()
    geometryBytes-=mesh.userData.bytes
    disposed++
    cache.delete(key)
  }

  function update(camera, quality, time, velocity, air=false, planet=PLANETS.pad, heading, careerDeck=false, orbital=false) {
    uniforms.skyFade.value=orbital ? T.MathUtils.smoothstep(camera.position.y,9000,10000) : 0
    // Hide the tiles at full haze. Retain them for another 1.5 km so
    // flying along that threshold does not dispose and rebuild every frame.
    const hide=uniforms.skyFade.value===1
    if (hide!==hidden) {
      hidden=hide
      for (const mesh of tiles.values()) mesh.visible=!hidden
    }
    if (hide && camera.position.y>=11500) {
      for (const [key, mesh] of tiles) evict(tiles,key,mesh)
      for (const [key, mesh] of staged) evict(staged,key,mesh)
      previous=forecast=''
      queue.length=lodChunks=0
      return
    }
    // Start preparing invisibly on descent, with a guard band so small
    // changes on the release threshold do not cause allocation churn.
    if (hide && (camera.position.y>11300 || !(velocity?.[1]<0))) return
    if(current!==planet){
      current=planet
      uniforms.planetStyle.value=SKY_STYLE[planet.style]
      uniforms.middleSky.value.set(planet.sky).convertLinearToSRGB()
      uniforms.lowRock.value.set(planet.rock).convertLinearToSRGB()
      uniforms.highRock.value.set(planet.land).convertLinearToSRGB()
      uniforms.ocean.value.set(planet.sea).convertLinearToSRGB()
    }
    uniforms.careerDeck.value=careerDeck
    if (defines.FRONTIER && planet.style==='dust') {
      const x=heading?.[0]??0, z=heading?.[2]??-1
      uniforms.companionLight.value.set(x+.16*z,.24,z-.16*x).normalize()
    }
    // A high service gate would see almost exclusively haze on a flat
    // world at a four-tile radius. One more distant ring in v3 Retro
    // gives a 6.4 km window without enlarging the high-detail neighbourhood.
    const r = careerDeck && quality==='retro' ? 5 : radii[quality] ?? radii.high
    uniforms.haze.value.copy(scene.fog.color).convertLinearToSRGB()
    uniforms.density.value = Math.max(scene.fog.density, 2.2 / (CHUNK * r))
    uniforms.clock.value = time
    uniforms.overhead.value = air ? T.MathUtils.smoothstep(camera.position.y,800,3400) : 0
    uniforms.detail.value = ((radii[quality] ?? radii.high)-4)/3
    const { x:px, z:pz } = camera.position
    const x = Math.floor(px/CHUNK), z = Math.floor(pz/CHUNK)
    const view = [x,z,r].join(',')
    if (view !== previous) {
      const start=performance.now()
      let budget=3
      const wanted=windowAt(x,z,r,expanded)
      for (const [key,mesh] of tiles) if (!wanted.has(key)) evict(tiles,key,mesh)
      lodChunks=0
      for (const [key,tile] of wanted) {
        if (tile.coarse) lodChunks++
        if (tiles.has(key)) continue
        if (hide && !budget--) {
          // Partial windows are never advertised as current. If the pilot
          // changes direction the first visible draw still fills all gaps.
          previous=''
          return
        }
        // Misses fill synchronously before the next draw, even after a
        // sudden turn, a stalled frame or a complete switch of location.
        const mesh=staged.get(key) ?? build(tile)
        staged.delete(key)
        mesh.visible=!hide
        tiles.set(key,mesh)
        scene.add(mesh)
      }
      transitionMs=performance.now()-start
      if (previous) maxTransitionMs=Math.max(transitionMs,maxTransitionMs)
      previous=view
      forecast=''
    }
    if (hide || !expanded) return
    // Spend a bounded amount of spare work each frame on the predicted
    // window. The time or success of preparation has no simulation effect.
    const ax = Math.floor((px+1.75*(velocity?.[0]||0))/CHUNK)
    const az = Math.floor((pz+1.75*(velocity?.[2]||0))/CHUNK)
    const ahead = [ax,az,r].join(',')
    if (ahead!==forecast) {
      forecast=ahead
      const next = ahead===view ? new Map() : windowAt(ax,az,r,true)
      for (const [key,mesh] of staged) if (!next.has(key)) evict(staged,key,mesh)
      queue=Array.from(next).filter(([key])=>!tiles.has(key)&&!staged.has(key))
        .sort((a,b)=>Number(a[1].coarse)-Number(b[1].coarse))
    }
    if (queue.length && staged.size<48) {
      const [key,tile]=queue.shift()
      staged.set(key,build(tile))
    }
  }
  return {
    update,stone,
    stats:()=>({chunks:tiles.size,lodChunks,predictChunks:staged.size,builds,disposed,geometryBytes,
      transitionMs,maxTransitionMs,buildMs,cache:terrain.stats?.()}),
    dispose() {
      for (const [key, mesh] of tiles) evict(tiles,key,mesh)
      for (const [key, mesh] of staged) evict(staged,key,mesh)
      queue=[]
      lodChunks=0
      land.dispose()
      sea.dispose()
      stone.dispose()
    }
  }
}
