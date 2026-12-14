// SPDX-License-Identifier: Apache-2.0
// A small survey image of the active sector. Sample mapHeight directly so
// an orbital view cannot evict the simulation's cache or change its totals.
import * as T from '../vendor/three/three.module.min.js';
import { CLOUD_TOP } from './atmosphere.js';

// One horizon angle for the remote cloud sheet, volumetric cloud pass and
// orbital composite. Match the old atmospheric edge exactly at blend=0.
export function limbSine(height,blend){
  const near=.000007*Math.max(0,height-CLOUD_TOP);
  const curved=Math.sqrt(1-(128000/(128000+.41*Math.max(height,0)))**2);
  return T.MathUtils.lerp(near,curved,blend);
}

export function surveyBuilder(terrain){
  const n=256, samples=new Float32Array(n*n), rgba=new Uint8Array(n*n*4);
  const spacing=terrain.extent*2/n;
  let row=0;
  return (rows=n)=>{
    const end=Math.min(n,row+rows);
    for(let j=row;j<end;j++)for(let i=0;i<n;i++){
      samples[j*n+i]=terrain.mapHeight((i+.5-n/2)*spacing,(j+.5-n/2)*spacing);
    }
    row=end;
    if(end<n)return null;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i, h=samples[k];
      const dx=samples[k-(i?1:0)]-samples[k+(i+1<n?1:0)];
      const dz=samples[k-(j? n:0)]-samples[k+(j+1<n?n:0)];
      const slope=(dx*.55-dz*.72)/Math.hypot(spacing*2,dx,dz);
      rgba[k*4]=Math.min(255,h*.15);
      rgba[k*4+1]=128+126*slope;
      rgba[k*4+2]=h>0?255:0;
      rgba[k*4+3]=255;
    }
    const atlas=new T.DataTexture(rgba,n,n);
    atlas.magFilter=T.LinearFilter;
    atlas.minFilter=T.LinearMipmapLinearFilter;
    atlas.generateMipmaps=true;
    atlas.needsUpdate=true;
    return atlas;
  };
}

export const orbitShader=`
  uniform sampler2D sector;
  uniform vec3 landTint;
  uniform vec3 rockTint;
  uniform vec3 waterTint;
  uniform float vacuum;
  uniform float limbSine;

  // Stereographic star coordinates stay fixed to the world during rolls.
  vec3 deepSky(vec3 rayDir,vec3 daylight) {
    vec2 p=rayDir.xz/(1.+max(-.68,rayDir.y));
    vec2 clouds=textureLod(weather,p*.63,0.).rg;
    float lat=dot(rayDir,normalize(vec3(-.4,.84,.33)))+.17*(clouds.r-.5);
    float band=exp(-abs(lat)*6.)*(.26+.95*clouds.r);
    float dust=textureLod(weather,p*1.67+.05*clouds,0.).r;
    vec3 nebula=mix(vec3(.12,.26,.59),vec3(.57,.18,.36),smoothstep(.38,.63,dust));
    float light=band*smoothstep(.26,.75,clouds.r+.24*(dust-.5));
    vec3 sky=vec3(.006,.011,.041)+zenith*.056+nebula*light*.64;
    sky+=mix(vec3(.38,.68,1.),accent,.23)*(.028+.08*band)*clouds.g;
    float flecks=texture2D(weather,p*2.68+.27).b;
    float sparks=texture2D(weather,p*.86).b;
    sky+=vec3(.76,.91,1.)*(flecks*.87+sparks*1.55);
    if(quality>1.)sky+=texture2D(weather,p*5.74-.618).b*vec3(.61,.54,.5);
    sky+=vec3(.42,.15,.03)*exp(-3.8*length(rayDir-normalize(sun)));
    return mix(daylight,sky,vacuum*smoothstep(-.018,.0,rayDir.y+limbSine));
  }

  // The tangent patch below the pilot follows the local coordinates. At
  // grazing incidence only, compress the vertical scale to keep a luminous
  // curved limb in a level pilot's field of view. Uncharted areas are haze.
  vec3 orbitalLimb(vec3 d,vec3 background) {
    const float radius=128000.;
    float height=cameraPosition.y;
    float shoulder=radius*inversesqrt(1.-limbSine*limbSine);
    float r=mix(shoulder,radius+height,smoothstep(limbSine,.99,-d.y));
    float angle=d.y+limbSine;
    float silver=pow(max(0.,dot(d,normalize(sun))),3.);
    vec3 gas=mix(vec3(.135,.52,1.),middleSky,.4);
    vec3 fringe=mix(gas,peach,.5);
    vec3 glow=gas*.63*exp(-abs(angle)*23.)+fringe*.51*exp(-abs(angle)*72.);
    glow+=vec3(.94,.98,1.)*(.5+.52*silver)*exp(-abs(angle)*135.);
    vec3 planet=background;
    if(angle<0.){
      float distanceToSea=-r*d.y-sqrt(max(0.,radius*radius-r*r*(1.-d.y*d.y)));
      vec2 local=cameraPosition.xz+d.xz*distanceToSea;
      float inside=1.-smoothstep(51800.,64000.,max(abs(local.x),abs(local.y)));
      vec2 broad=local*.000016+vec2(.314,.613)+time*vec2(.00025,-.000073);
      vec2 grain=textureLod(weather,broad,0.).rg;
      vec2 fine=textureLod(weather,broad*5.7+.039*grain,0.).rg;
      vec3 chart=textureLod(sector,.5+local/128000.,0.).rgb;
      float depth=chart.r+.095*(grain.r-.5)+.059*(fine.x-.5);
      float sunward=smoothstep(-.35,.25,dot(normalize(sun),d));
      vec3 land=mix(rockTint,landTint,.21+.82*smoothstep(.02,.68,depth));
      land*=.48+.94*chart.g+.51*(grain.g-.5)+.55*(fine.g-.5);
      vec3 sea=mix(vec3(.014,.079,.18),waterTint,.21+.28*grain.r+.21*chart.b);
      if(styleId==ECLIPSE)sea=vec3(1.,.24,.025)*(.4+.85*grain.g);
      if(styleId==AURORA)sea=mix(sea,landTint,.48);
      if(styleId==NIGHT)land*=.58;
      vec3 ground=mix(sea,land,smoothstep(.18,.72,chart.b));
      vec3 beyond=mix(middleSky,rockTint,.45);
      ground=mix(beyond,ground,inside);
      vec2 flow=broad+.052*(grain-.5);
      float sheet=textureLod(weather,flow*1.45,0.).r;
      float shade=textureLod(weather,flow*1.45+vec2(.007,-.011),0.).r;
      float storm=sheet+.21*(fine.r-.5)+.086*(grain.g-.5)+.14*(1.-inside);
      float vapour=smoothstep(.46,.68,storm);
      vec3 cirrus=mix(vec3(.41,.56,.75),vec3(1.),clamp(.57+3.4*(sheet-shade),0.,1.));
      cirrus*=mix(vec3(1.),peach,.24);
      ground=mix(ground,cirrus,vapour*(styleId==ECLIPSE?.41:.82));
      float grazing=exp(4.*angle);
      vec3 lit=mix(ground*(.74+.2*sunward),gas,.12+.76*grazing);
      planet=mix(background,lit,smoothstep(0.,.018,-angle));
    }
    return mix(background,planet+glow,vacuum);
  }
`;
