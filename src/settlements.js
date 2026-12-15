// One solid mesh per nearby site. All the rings, vents, antennae and crowns
// stay inside their own collision boxes. See docs/LANDMARKS.md.
import { horizonShader } from './planet-sky.js'
import { fitOut } from './enterprise-view.js'
import * as T from '../vendor/three/three.module.min.js'

const finish = {
  metal:0, windows:1, light:2, hazard:3, pad:4, solar:5, facets:6, glyph:7,
  glass:8, stone:9, leaf:10, wood:11, steam:12, fumarole:13, cascade:14,
  sealed:15, engine:16, channel:17, ore:18, conduit:19
}

// [normalised height, horizontal scale]. A second deck at the same height
// creates a ledge. A dish's inner rings fold back towards its bowl.
const profiles = {
  solid:[[0,1],[1,1]],
  block:[[0,1],[1,1]],
  // Depth narrows where the sheet folds over the cliff edge.
  cascade:[[0,1],[.39,.94],[.75,.90],[.90,.83],[.978,.74],[1,.55]],
  drum:[[0,1],[1,1]],
  cap:[[0,1],[1,.48]],
  dome:[[0,1],[.38,.93],[.70,.71],[.92,.38],[1,.08]],
  dish:[[0,.28],[.32,.78],[.69,1],[.82,.98],[.47,.72],[.24,.3]],
  neck:[[0,1],[.72,.77],[1,.68]],
  flare:[[0,.88],[.6,.91],[1,1]],
  spire:[[0,1],[1,.035]],
  rock:[[0,.94],[.54,1],[.86,.83],[1,.72]],
  crown:[[0,.24],[.62,1],[.85,.81],[1,.33]]
}
const square = [[-1,-1],[1,-1],[1,1],[-1,1]]
const corners = [[-.84,-1],[.84,-1],[1,-.84],[1,.84],[.84,1],[-.84,1],[-1,.84],[-1,-.84]]

function buildMesh(parts, material) {
  const xyz = [], ink = [], local = [], index = [], rotor = []
  for (const {min, max, form, paint, finish:coat} of parts) {
    const size = max.map((n,i) => n-min[i])
    const color = [(paint>>16)/255, ((paint>>8)&255)/255, (paint&255)/255, finish[coat]]
    const count = form === 'solid' ? 4 : form === 'block' || form === 'rock' || coat === 'glass' ? 8 : 16
    const first = xyz.length/3
    // Only a dish moves. Its complete sweep fits inside the smaller half
    // extent of the original solid. Keep the pivot in the static site mesh.
    const radius = form === 'dish' ? Math.min(size[0],size[2])*.5 : 0
    const rings = coat === 'cascade' ? profiles.cascade : profiles[form]
    for (const [height, r] of rings) {
      for (let i=0; i<count; ++i) {
        const a = (i/count)*2*Math.PI
        let x = Math.cos(a), z = Math.sin(a), y = height
        if (form === 'solid') [x,z] = square[i]
        if (form === 'block') [x,z] = corners[i]
        if (form === 'rock') {
          const d = .905 + .09*Math.sin(i*18 + height*29 + min[0])
          x *= d
          z *= d
          if (height === 1) y -= .063*(1+Math.cos(i*7+min[2]))
        }
        if (coat === 'cascade') {
          // At the crest, pull the sheet back against the rock. The spray
          // is separate. The flowing material stays inside its solid box.
          z = (z+1)*r-1
          x *= .96+.04*Math.sin(height*8+min[0])
        } else {
          x *= r
          z *= r
        }
        if (form === 'crown' && i%2) {
          x *= .68
          z *= .68
          y *= .85
        }
        if (form === 'dish') y = .26 + .58*height - z*.26
        const u = .5 + x*.5, v = .5 + z*.5
        xyz.push(min[0]+(radius ? size[0]*.5+radius*x : u*size[0]), min[1]+y*size[1],
          min[2]+(radius ? size[2]*.5+radius*z : v*size[2]))
        rotor.push(radius)
        ink.push(...color)
        local.push(x, 2*y-1, z)
      }
    }
    for (let j=1; j<rings.length; j++) {
      const offset = first+(j-1)*count
      for (let i=0; i<count; ++i) {
        const a = offset+i, b = offset+(i+1)%count
        index.push(a, a+count, b, b, a+count, b+count)
      }
    }
    const last = first+(rings.length-1)*count
    for (let i=1; i<count-1; i++) {
      index.push(first,first+i,first+i+1, last,last+i+1,last+i)
    }
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(xyz,3))
  mesh.setAttribute('finishColor',new T.Float32BufferAttribute(ink,4))
  mesh.setAttribute('localPoint',new T.Float32BufferAttribute(local,3))
  mesh.setAttribute('rotorRadius',new T.Float32BufferAttribute(rotor,1))
  mesh.setIndex(index)
  mesh.computeBoundingSphere()
  // A vertex on the rim can travel one diameter from its rest position.
  mesh.boundingSphere.radius += 2*rotor.reduce((a,b)=>Math.max(a,b),0)
  return new T.Mesh(mesh,material)
}

const vertexShader = `
  attribute vec4 finishColor;
  attribute vec3 localPoint;
  attribute float rotorRadius;
  uniform float clock;
  varying vec3 p,uv3;
  varying vec4 ink;
  void main() {
    p=position;
    uv3=localPoint;
    if(rotorRadius>0.){
      float a=clock*.62+.09*rotorRadius;
      uv3.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*localPoint.xz;
      p.xz+=(uv3.xz-localPoint.xz)*rotorRadius;
    }
    ink=finishColor;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`
const fragmentShader = `
  varying vec3 p,uv3;
  varying vec4 ink;
  uniform vec3 haze;
  uniform vec3 skyTint;
  uniform bool graded;
  uniform bool careerDeck;
  uniform float skyFade;
  ${horizonShader}
  uniform float clock,density;
  float hash(vec2 v) {
    vec3 r=fract(v.xyx*.1031);
    r+=dot(r,r.yzx+33.33);
    return fract((r.x+r.y)*r.z);
  }
  float noise(vec2 p2) {
    vec2 f=fract(p2), i=floor(p2);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float stripe(float x,float width) {
    return 1.-smoothstep(width,width+.035,abs(x));
  }
  void main() {
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    vec3 eye=normalize(cameraPosition-p);
    vec3 shine=reflect(-eye,n);
    vec3 sun=vec3(.55,.42,-.72);
    float facing=max(0.,dot(sun,n));
    float glint=pow(max(0.,dot(shine,sun)),18.);
    float distanceM=length(cameraPosition-p);
    bool roof=abs(n.y)>.7;
    vec2 plane=roof?p.xz:vec2(abs(n.x)>.72?p.z:p.x,p.y);
    vec2 face=roof?uv3.xz:vec2(abs(n.x)>.72?uv3.z:uv3.x,uv3.y);
    vec2 tiles=plane*vec2(.047,.083);
    vec2 cell=abs(fract(tiles)-.5);
    float seam=smoothstep(.445,.49,max(cell.x,cell.y));
    float fade=1.-smoothstep(780.,3300.,distanceM);
    float seed=hash(floor(tiles));
    vec3 color=ink.rgb;
    float randomVar=noise(plane*.41);
    float edge=max(abs(face.x),abs(face.y));
    float rim=1.-abs(dot(n,eye));
    vec3 emit=vec3(0.);
    int k=int(ink.a+.5);
    if(k==18) {
      // Wet blue mineral seams under the vault. Strata run uninterrupted
      // across adjacent slabs, using position rather than per-part UV.
      float grain=noise(plane*.052);
      float fault=plane.y*.07+grain*1.9+noise(plane*.009)*6.;
      float vein=pow(max(0.,cos(fault)),32.);
      color*=.22+.59*grain+.28*randomVar;
      emit=vec3(.05,.54,.72)*vein*(.27+.6*grain);
    } else if(k==19) {
      float rib=abs(fract((p.z+560.)/130.)-.5);
      vec3 spill=p.z>0.?vec3(.13,.63,.93):vec3(.06,.93,.62);
      color*=.48+.5*randomVar+.23*seed-.30*seam;
      emit=spill*(.53*exp(-rib*21.)+.09)*(1.-.8*seam);
      if(!roof && abs(n.x)>.72){
        float chevron=fract((p.z-abs(p.y-300.)*.92)*.025);
        emit+=vec3(1.,.39,.06)*step(chevron,.19)*stripe((p.y-300.)*.043,.68);
      }
    } else if(k<=7 || k>=15 || k==12) {
      color*=1.+((seed-.5)*.13+(randomVar-.5)*.14-.44*seam)*fade;
      color*=1.-.19*smoothstep(.88,.96,edge);
      if(k==1 && !roof) {
        float window=(1.-smoothstep(.22,.32,cell.y))*(1.-smoothstep(.38,.45,cell.x));
        color=mix(color,vec3(.062,.094,.15),window);
        float shift=smoothstep(.45,.78,sin(clock*.51+floor(plane.y/12.)*.9+seed));
        emit=mix(vec3(.25,.78,1.),vec3(1.,.71,.23),step(.6,seed))*window*(.44+.7*seed+.31*shift);
      }
      if(k==2) emit=ink.rgb*(1.+.2*sin(clock*4.));
      if(k==3 && !roof) {
        float ribbon=step(.58,fract((plane.x-plane.y)*.047));
        vec3 strip=mix(vec3(.1,.119,.16),vec3(1.,.67,.14),ribbon);
        color=mix(color,strip,stripe(abs(face.y)-.72,.12));
      }
      if(k==4 && roof) {
        float r=length(face);
        color=mix(color,vec3(.17,.24,.30),1.-smoothstep(.80,.85,r));
        float marking=max(stripe(r-.68,.028),stripe(abs(face.x)-.185,.036)*step(abs(face.y),.35));
        marking=max(marking,step(abs(face.x),.2)*stripe(face.y,.042));
        emit=vec3(.72,.96,.93)*marking+vec3(.13,.8,.98)*stripe(r-.89,.015);
      }
      if(k==5) emit=vec3(.22,.39,.64)*max(seam,glint);
      if(k==6) {
        vec2 diamond=vec2(plane.x*.08+plane.y*.09,plane.x*.08-plane.y*.09);
        color*=.61+.39*smoothstep(.01,.06,min(fract(diamond.x),fract(diamond.y)));
        emit=vec3(.24,.53,.83)*(.26+.6*glint);
      }
      if(k==7) {
        float glyph=stripe(abs(face.x)+abs(fract(plane.y*.021)-.5)-.48,.024);
        emit=vec3(.28,.97,.9)*(glyph+.95*stripe(abs(face.x)-.64,.018));
      }
      if(k==15 && !roof) {
        float seal=max(stripe(face.y+face.x,.082),stripe(face.y-face.x,.082));
        color*=.52+.36*step(.14,fract(p.y*.085));
        emit=vec3(1.,.16,.04)*max(seal,stripe(edge-.9,.035));
      }
      if(k==16) {
        float ring=length(face);
        color+=vec3(.26,.18,.11)*(stripe(ring-.80,.09)+stripe(ring-.54,.045));
      }
      if(k==17) {
        if(roof) emit=vec3(.14,.71,.86)*(.65+.3*sin(p.x*.12+clock*2.));
        else color+=vec3(.46,.25,.12)*stripe(abs(face.y)+abs(fract(p.x*.017)-.5)*2.-1.,.12);
      }
      if(k==12 && roof) {
        float r=length(face);
        float vane=smoothstep(.04,.21,sin(9.*(atan(face.y,face.x+.00001)-clock*2.+r*.36)));
        color*=smoothstep(.64,.83,r);
        emit=vec3(.42,.67,.78)*(.5*stripe(r-.7,.025)
          +.45*vane*smoothstep(.14,.2,r)*(1.-smoothstep(.56,.66,r)));
      }
      emit+=vec3(.55,.39,.28)*glint;
    } else if(k==8) {
      // Mineral refraction bands and a hard, bright silhouette.
      float stratum=.5+.5*sin(plane.y*.34+noise(plane*.023)*4.);
      color*=.4+.5*stratum;
      emit=ink.rgb*(.3+.55*pow(rim,2.)+.56*max(0.,uv3.y))+glint;
    } else if(k==9 || k==11) {
      float grain=noise(plane*.071);
      float strata=.5+.5*sin(plane.y*.31+grain*1.3+noise(plane*.011)*5.);
      color*=.48+.30*grain+.49*randomVar+.37*strata;
    } else if(k==10) {
      float veins=pow(abs(cos(atan(uv3.x,uv3.z)*8.)),11.);
      emit=color*(.19+.24*veins+.4*rim);
      color*=.6+.5*noise(plane*.22);
    } else if(k==13) {
      emit=ink.rgb*(.73+.7*noise(plane*.075+clock*.42));
    } else if(k==14) {
      float drop=clamp(.5-.5*uv3.y,0.,1.);
      // Texture phase moves down faster near the foot of the fall.
      float phase=clock-sqrt(drop+.025)*3.6;
      float rib=noise(vec2(p.x*.096,phase*.55));
      float stream=noise(vec2(p.x*.32+rib*.7,phase*2.4));
      float foam=smoothstep(.60,.96,drop) + .46*(1.-smoothstep(0.,.13,drop));
      float veil=smoothstep(.29,.81,.68*rib+.32*stream);
      color*=.22+.36*veil;
      emit=mix(vec3(.035,.23,.31),vec3(.70,.88,.93),veil)
          + vec3(.30,.34,.32)*(foam+stream*.29);
    }
    vec3 col=color*(vec3(.47,.52,.63)*(.89+.19*n.y)+facing*vec3(.69,.53,.36))+emit;
    float d=distanceM*density;
    float fog=1.-exp(-d*d);
    vec3 distantHaze=graded ? aerialHaze(normalize(p-cameraPosition),haze,skyTint) : haze;
    vec3 air=mix(vec3(.43,.552,.716),distantHaze,smoothstep(.09,.94,fog));
    // Stations on high service routes need the same altitude correction
    // as their ground mesh to avoid solid fog silhouettes over the coast.
    float over=careerDeck?smoothstep(1500.,2260.,cameraPosition.y):0.;
    float groundRange=length(vec3(p.xz-cameraPosition.xz,(p.y-cameraPosition.y)*.105));
    float rangeM=mix(distanceM,groundRange,smoothstep(800.,3400.,cameraPosition.y));
    float gateFade=mix(.055*min(1.,density*rangeM),1.,smoothstep(1.18,2.17,density*rangeM));
    gl_FragColor=vec4(mix(mix(col,air,mix(pow(fog,.57),gateFade,over)),haze,skyFade),1.);
  }
`

// Small fixed clouds of GPU billboards. The particle phase loops in place,
// including after a restart. No emitters, timers or per-frame allocation.
function vapour(parts, material) {
  const positions = [], params = []
  for (const {min,max,finish} of parts) {
    if (!['steam','cascade','fumarole'].includes(finish)) continue
    const falls = finish === 'cascade'
    for (let i=0; i<18; i++) {
      const angle = i*2.4
      const x = (min[0]+max[0])/2 + (max[0]-min[0])*.28*Math.sin(angle)
      const y = falls ? min[1]+4 : max[1]
      const z = falls ? max[2] : (min[2]+max[2])/2 + (max[2]-min[2])*.28*Math.cos(angle)
      positions.push(x,y,z)
      // Signed height separates a short spray arc from a rising plume.
      params.push(i/18, falls ? -38 : finish === 'steam' ? 211 : 129)
    }
  }
  if (!positions.length) return null
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('cycle',new T.Float32BufferAttribute(params,2))
  const cloud = new T.Points(geo,material)
  geo.computeBoundingSphere()
  geo.boundingSphere.radius += 380
  return cloud
}
const vapourVertex = `
  attribute vec2 cycle;
  varying float opacity;
  uniform float clock,density;
  void main() {
    bool splash=cycle.y<0.;
    float t=fract(clock*(splash?.44:.15)+cycle.x);
    float d=length(position-cameraPosition)*density;
    float phase=cycle.x*51.+position.x*.48;
    vec3 p=position;
    if (splash) {
      p+=vec3(t*38.*sin(phase),-cycle.y*4.*t*(1.-t)*(.68+.32*cos(phase)),
              t*(71.+37.*cos(phase)));
    } else {
      p+=vec3(t*(22.+43.*sin(cycle.x*51.)),cycle.y*t,t*35.*cos(cycle.x*30.));
    }
    vec4 view=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*view;
    float size=splash?25.+38.*t:44.+92.*t;
    gl_PointSize=clamp(780.*size/max(1.,-view.z),1.,240.);
    opacity=(splash?.26:.16)*sin(3.14159*t)*exp(-d*d);
  }
`
const vapourFragment = `
  varying float opacity;
  void main() {
    float edge=length(gl_PointCoord-.5);
    gl_FragColor=vec4(.94,.96,1.,opacity*(1.-smoothstep(.03,.5,edge)));
  }
`

const ranges = {retro:4800, classic:6000, high:7380, ultra:8660}
const portRanges = {retro:6400, classic:6400, high:7680, ultra:8960}

export function createSettlements(scene,terrain,sites,boxes,enterprise) {
  const uniforms = { skyFade:{value:0}, careerDeck:{value:false}, graded:{value:false}, skyTint:{value:new T.Color()}, clock:{value:0}, density:{value:.00032}, haze:{value:new T.Color()} }
  const alloy = new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  const mist = new T.ShaderMaterial({uniforms,vertexShader:vapourVertex,fragmentShader:vapourFragment,
    transparent:true,depthWrite:false})
  const parts = new Map(sites.map(s => [s.id, []]))
  for (const box of boxes) if(!box.facility) parts.get(box.site).push(box)
  const nearby = new Map()
  let lastX = Infinity, lastZ = Infinity, lastRange = 0, triangles = 0
  function remove(id) {
    const item = nearby.get(id)
    triangles -= item.geometry.index.count/3
    item.removeFromParent()
    item.traverse(m => m.geometry.dispose())
    nearby.delete(id)
  }
  return {
    update(camera,quality,flow,airTint,careerDeck=false,orbital=false) {
      uniforms.skyFade.value=orbital?T.MathUtils.smoothstep(camera.position.y,9000,10000):0
      const hidden=uniforms.skyFade.value===1
      for (const mesh of nearby.values()) mesh.visible=!hidden
      if(hidden){
        if(camera.position.y<11500)return
        for(const id of nearby.keys())remove(id)
        lastRange=0
        return
      }
      uniforms.careerDeck.value=careerDeck
      uniforms.graded.value=!!airTint
      if(airTint)uniforms.skyTint.value.copy(airTint)
      const radius = (careerDeck ? portRanges : ranges)[quality] ?? ranges.high
      uniforms.clock.value = flow
      uniforms.haze.value.copy(scene.fog.color).convertLinearToSRGB()
      uniforms.density.value = Math.max(scene.fog.density, 2.2 / radius)
      const {x,z} = camera.position
      if (lastRange === radius && Math.abs(x-lastX)+Math.abs(z-lastZ)<160) return
      lastX = x
      lastZ = z
      lastRange = radius
      for (const site of sites) {
        const {id} = site
        const dist2 = (x-site.x)**2+(z-site.z)**2
        // A 700 m hysteresis band avoids repeated disposal along thresholds.
        if (nearby.has(id)) {
          if (dist2 > (radius+700)**2) remove(id)
        } else if (dist2 < radius**2) {
          const records = parts.get(id)
          const mesh = buildMesh(enterprise ? fitOut(records,enterprise,id) : records,alloy)
          const cloud = vapour(records,mist)
          if (cloud) mesh.add(cloud)
          mesh.name = site.name
          triangles += mesh.geometry.index.count/3
          nearby.set(id,mesh)
          scene.add(mesh)
        }
      }
    },
    stats:() => ({sites:nearby.size, siteTriangles:triangles, structureBoxes:boxes.length}),
    dispose() {
      for (const id of nearby.keys()) remove(id)
      alloy.dispose()
      mist.dispose()
      parts.clear()
    }
  }
}
