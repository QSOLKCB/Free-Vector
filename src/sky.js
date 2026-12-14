// Cinder Reach at dawn. An analytic sky uses one full-screen triangle, a small
// repeatable cloud field and the current camera rotation. No sky-box seams.
import * as T from '../vendor/three/three.module.min.js';
import { CLOUD_TOP } from './atmosphere.js';
import { PLANETS, SKY_STYLE } from './planets.js';
import { planetSky, horizonShader } from './planet-sky.js';
import { surveyBuilder, limbSine, orbitShader } from './orbit-sky.js';
import { createClouds } from './clouds.js';

function weatherMap() {
  const n=256, data=new Uint8Array(n*n*4);
  let seed=0x71633648;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=Float32Array.from({length:n*n},random);
  const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
  function sample(x,y,scale) {
    const u=x/scale,v=y/scale,i=Math.floor(u),j=Math.floor(v);
    const nextX=(i+1)%(n/scale), nextY=(j+1)%(n/scale);
    const row=r=>mix(noise[i+n*r],noise[nextX+n*r],u-i);
    return mix(row(j),row(nextY),v-j);
  }
  for(let y=0;y<n;y++) {
    for(let x=0;x<n;x++) {
      const k=4*(x+y*n);
      const fine=sample(x,y,4)*.52+sample(x,y,2)*.29+sample(x,y,1)*.19;
      data[k]=255*(.37*sample(x,y,32)+.28*sample(x,y,16)+.16*sample(x,y,8)+.19*fine);
      data[k+1]=255*fine;
      data[k+2]=random()<.005?128+random()*127:0;
      data[k+3]=255;
    }
  }
  const tex=new T.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

const vertexShader=`
  varying vec3 ray;
  void main() {
    vec2 scale=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    ray=vec3(position.xy/scale,-1.) * mat3(viewMatrix);
    gl_Position=vec4(position.xy,1.,1.);
  }
`;

const fragmentShader=`
  uniform sampler2D weather;
  uniform float time;
  uniform float quality;
  uniform bool activeAir;
  uniform bool frontier;
  uniform float strato;
  varying vec3 ray;
  const vec3 sun=vec3(.55,.42,-.72);
  uniform vec3 peach;
  const vec3 centre=normalize(vec3(.17,.32,-1.));

  ${planetSky}
  ${horizonShader}
  ${orbitShader}

  // Ray/sphere and ray/plane distances put the far arcs behind the planet
  // and the near arcs in front. The planet also eclipses the ring material.
  vec3 satellite(vec3 dir, vec3 sky) {
    float t=dot(centre,dir);
    if(t<.91) return sky;
    vec3 right=normalize(cross(centre,vec3(0.,1.,0.)));
    vec3 pole=normalize(cross(right,centre)*.88-right*.39-centre*.325);
    vec3 tangent=normalize(cross(centre,pole));
    vec3 off=(dir*t-centre)/.16;
    float radial=length(off);
    vec3 col=sky;
    vec3 light=normalize(tangent-.19*pole-.185*centre);
    float height=sqrt(max(0.,1.-radial*radial));
    vec3 norm=off-height*dir;
    float lit=dot(norm,light);
    float incidence=smoothstep(-.29,.71,lit);
    float halo=exp(-max(0.,radial-1.)*33.);
    col+=mix(vec3(.06,.15,.21),vec3(.58,.41,.24),incidence)*halo;
    float layer=t+.3;
    if(radial<1.003) {
      layer=t-.16*height;
      vec2 uv=vec2(dot(norm,tangent)*.23,dot(norm,pole));
      vec2 storm=texture2D(weather,uv*.78).rg-.5;
      uv.y+=.035*storm.r+.016*storm.g;
      vec2 vapour=texture2D(weather,uv*vec2(.48,2.39)).rg;
      float bands=.42+.19*cos(uv.y*26.)+.063*sin(uv.y*93.)+.79*(vapour.r-.45)+.5*(vapour.g-.5);
      vec3 rock=mix(vec3(.53,.31,.28),vec3(1.,.95,.78),bands);
      vec3 disc=mix(vec3(.091,.175,.274),rock,incidence);
      disc+=vec3(.57,.53,.48)*pow(1.-height,3.)*(.22+incidence);
      col=mix(col,disc,1.-smoothstep(.991,1.003,radial));
    }
    float d=dot(pole,dir);
    if(d<-.06) {
      float plane=dot(pole,centre)/d;
      if(plane<layer) {
        vec3 hit=(plane*dir-centre)/.16;
        float r=length(hit);
        float width=smoothstep(1.14,1.35,r)*(1.-smoothstep(1.90,2.04,r));
        float gap=smoothstep(.015,.036,abs(r-1.693));
        float bands=.73+.12*cos(51.*r)+.065*cos(119.*r)+.07*sin(234.*r);
        float shadow=length(hit-light*min(0.,dot(light,hit)));
        vec3 ring=mix(vec3(.216,.309,.4),vec3(1.,.884,.703),smoothstep(.9,1.06,shadow));
        col=mix(col,ring,width*gap*bands);
      }
    }
    return mix(sky,col,.43+.53*smoothstep(.03,.65,dir.y));
  }

  void main() {
    vec3 d=normalize(ray);
    float y=max(d.y,0.);
    vec3 sky=mix(peach,vec3(.12,.502,.706),smoothstep(.006,.365,y));
    sky=mix(sky,vec3(.022,.067,.19),smoothstep(.20,.77,y));
    if(styleId!=0){
      sky=mix(aerialHaze(d,peach,middleSky),middleSky,smoothstep(.0,.30,y));
      sky=mix(sky,zenith,smoothstep(.13,.60,y));
    }
    vec3 s=normalize(sun);
    float dist=length(d-s);
    if(styleId==0)sky+=vec3(.32,.098,.027)*exp(-dist*2.7)*smoothstep(0.,.16,y);
    if(y>.23) sky+=texture2D(weather,d.xz/(y+.34)*1.65).b*smoothstep(.23,.73,y)*.84;
    if(activeAir&&vacuum<1.){
      // A bright limb against the fading atmosphere. Keep a fixed celestial
      // frame so climbing, rolling and photo orbit never move the planet.
      vec3 space=mix(vec3(.15,.54,.82),vec3(.026,.099,.243),smoothstep(.01,.26,y));
      space=mix(space,vec3(.008,.012,.067),smoothstep(.12,.65,y));
      // Beyond the ray-marched volume, perspective-compress a remote sheet
      // of cirrus into the daylight limb. Project into the same world space
      // as the deck to keep this fringe aligned through rolls and dives.
      float altitude=max(0.,cameraPosition.y-${CLOUD_TOP.toFixed(1)});
      float slope=max(.0001,-d.y);
      float range=altitude/slope;
      vec2 farXZ=cameraPosition.xz+d.xz*min(range,125000.)+vec2(14.,-5.)*time;
      vec2 front=farXZ*vec2(.000016,.000020)+vec2(.314,.613);
      vec2 plume=textureLod(weather,front,0.).rg;
      float light=textureLod(weather,front+vec2(.012,-.016),0.).r;
      vec3 distant=mix(vec3(.225,.427,.678),vec3(.965,.939,.929),
        smoothstep(.31,.85,plume.x+.75*(plume.x-light)+.18*(plume.y-.5)));
      float edge=d.y+limbSine;
      float limb=exp(-abs(edge)*22.);
      float silver=pow(max(0.,dot(d,s)),4.);
      vec3 edgeTint=mix(vec3(.822,.991,1.),vec3(1.21,.946,.732),silver);
      if(styleId!=0){
        space=mix(middleSky,zenith*.42,smoothstep(.0,.36,y));
        distant=mix(distant,distant*peach,.72);
        edgeTint=mix(peach,vec3(1.),.24);
      }
      space=mix(space,distant,(1.-smoothstep(-.048,0.,edge))*smoothstep(12400.,22100.,range));
      space=mix(space,peach,(1.-smoothstep(-.055,.0,edge))*(1.-smoothstep(12400.,22100.,range)));
      space=mix(space,edgeTint,limb);
      space+=vec3(.13,.061,.04)*exp(-abs(edge)*65.);
      vec2 uv=d.xz/(y+.96);
      float stars=texture2D(weather,uv*1.75).b+.62*texture2D(weather,uv*2.89+.23).b;
      space+=vec3(.77,.94,1.)*stars*smoothstep(.04,.24,y);
      space+=vec3(.32,.18,.078)*exp(-dist*4.)*smoothstep(0.,.07,y);
      sky=mix(sky,space,strato);
    }
    if(vacuum>0.)sky=deepSky(d,sky);
    sky=styleId==0?satellite(d,sky):destinationSky(sky,d);
    if(y>.01&&!activeAir) {
      // Two thin layers with different perspective and drift. Offset taps
      // separate sunlit edges from the shaded bases of the lower clouds.
      vec2 uv=d.xz/(y+.067)*vec2(.11,.168)+vec2(time*.0014,.321);
      vec2 a=texture2D(weather,uv).rg;
      float cloud=a.r+.13*(a.g-.5);
      float rim=texture2D(weather,uv+vec2(.006,-.009)).r;
      vec3 top=mix(vec3(1.,.75,.52),vec3(1.,.96,.84),smoothstep(.02,.55,y));
      float veil=0.;
      if(quality>1.) {
        float cirrus=texture2D(weather,uv*vec2(.58,1.91)+vec2(.17-time*.002,.47)).r;
        veil=.32*smoothstep(.54,.76,cirrus);
        vec2 fine=texture2D(weather,uv*4.1).rg-.5;
        cloud+=dot(fine,vec2(.17,.11));
      }
      vec3 tint=mix(top,vec3(.414,.435,.544),smoothstep(-.03,.21,rim-cloud+.058));
      float weight=smoothstep(.497,.682,cloud)*.84+veil;
      float mask=smoothstep(.01,.113,y)*(.98-.45*smoothstep(.12,.48,y));
      float clearing=1.-.83*smoothstep(.935,.997,dot(d,centre));
      sky=mix(sky,tint,min(weight,1.)*mask*clearing);
    }
    if(styleId!=DUST&&styleId!=NIGHT&&styleId!=ECLIPSE) {
      vec3 glow=styleId==0 ? vec3(1.,.69,.26) : accent*.7;
      sky+=glow*(.54*exp(-dist*10.)+.58*exp(-dist*31.));
      sky=mix(sky,vec3(1.,1.,.989),1.-smoothstep(.024,.026,dist));
    }
    if(vacuum>0.)sky=orbitalLimb(d,sky);
    gl_FragColor=vec4(sky,1.);
  }
`;

export function createSky(scene) {
  const map=weatherMap();
  let clouds;
  let current, surveyWorld, build;
  const uniforms={
    sector:{value:null},vacuum:{value:0},limbSine:{value:0},
    landTint:{value:new T.Color()},rockTint:{value:new T.Color()},waterTint:{value:new T.Color()},
    styleId:{value:0},bearing:{value:new T.Vector2()},
    middleSky:{value:new T.Color()},zenith:{value:new T.Color()},accent:{value:new T.Color()},
    frontier:{value:false},activeAir:{value:false},strato:{value:0},peach:{value:new T.Color()},weather:{value:map},time:{value:0},quality:{value:2}};
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthWrite:false});
  const sky=new T.Mesh(geo,material);
  sky.frustumCulled=false;
  sky.renderOrder=1000;
  scene.add(sky);
  return {
    stats:()=>clouds?.stats(),
    surveyBytes:()=>uniforms.sector.value?.image.data.byteLength??0,
    update(camera,quality,time,renderer,activeAir,strato,closed=false,planet=PLANETS.pad,heading,frontier=false,surface) {
      if(surveyWorld!==surface){
        uniforms.sector.value?.dispose();
        uniforms.sector.value=null;
        surveyWorld=surface;
        build=null;
      }
      const altitude=camera.position.y;
      const vacuum=surface?T.MathUtils.smoothstep(altitude,10000,15500):0;
      // Stage one bounded latitude strip per frame on ascent. A direct
      // outpost launch or unusually long frame completes it before use.
      if(surface&&altitude>5500&&!uniforms.sector.value){
        build??=surveyBuilder(surface);
        uniforms.sector.value=build(altitude>=10000?256:8);
        if(uniforms.sector.value)build=null;
      }
      uniforms.limbSine.value=limbSine(altitude,vacuum);
      uniforms.vacuum.value=vacuum;
      sky.visible=!closed;
      if(closed){clouds?.hide();return;}
      if(current!==planet){
        current=planet;
        uniforms.landTint.value.set(planet.land).convertLinearToSRGB();
        uniforms.rockTint.value.set(planet.rock).convertLinearToSRGB();
        uniforms.waterTint.value.set(planet.sea).convertLinearToSRGB();
        uniforms.styleId.value=SKY_STYLE[planet.style];
        uniforms.middleSky.value.set(planet.sky).convertLinearToSRGB();
        uniforms.zenith.value.set(planet.zenith).convertLinearToSRGB();
        uniforms.accent.value.set(planet.accent).convertLinearToSRGB();
      }
      uniforms.bearing.value.set(heading?.[0]??0,heading?.[2]??-1);
      uniforms.peach.value.copy(scene.fog.color).convertLinearToSRGB();
      uniforms.time.value=time;
      uniforms.activeAir.value=activeAir;
      uniforms.frontier.value=frontier;
      uniforms.strato.value=strato;
      if(activeAir){
        clouds??=createClouds(scene,map,geo);
        if(vacuum===1)clouds.hide();
        else clouds.draw(renderer,camera,quality,time,uniforms.peach.value,planet,frontier,1-vacuum,uniforms.limbSine.value);
      }else if(clouds){
        clouds.dispose();
        clouds=undefined;
      }
      uniforms.quality.value=quality==='high'||quality==='ultra'?2:1;
    },
    dispose() {
      clouds?.dispose();
      sky.removeFromParent();
      geo.dispose();
      material.dispose();
      map.dispose();
      uniforms.sector.value?.dispose();
    }
  };
}
