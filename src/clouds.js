// One bounded, camera-relative integration of a world-space volume. Each of
// four range bands retains its premultiplied light and optical transmission.
// Drawing the bands back to front against the scene depth keeps close ships
// visible, without a full-resolution scene copy or a second geometry pass.
import * as T from '../vendor/three/three.module.min.js';
import { CLOUD_BASE, CLOUD_TOP } from './atmosphere.js';

const budgets={
  retro:   [272,15],
  classic: [416,23],
  high:    [624,34],
  ultra:   [896,50]
};
const bounds=[45,475,1030,1850,26000];

// Seamless 3D value noise. The red and green channels are independent
// fields sampled at two frequencies to break up the silhouette.
function vapourTexture() {
  const n=64, data=new Uint8Array(2*n*n*n);
  let seed=0xab15a0e7;
  for(let i=0;i<data.length;i++){
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    data[i]=seed>>>24;
  }
  const volume=new T.Data3DTexture(data,n,n,n);
  volume.format=T.RGFormat;
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping;
  volume.minFilter=volume.magFilter=T.LinearFilter;
  volume.needsUpdate=true;
  return volume;
}

const vertexShader=`
  varying vec3 ray;
  void main(){
    vec2 scale=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    ray=vec3(position.xy/scale,-1.)*mat3(viewMatrix);
    gl_Position=vec4(position.xy,0.,1.);
  }
`;

// Subdivide the actual ray/altitude intersection. When looking along a bank,
// use more samples close to the camera than out at the horizon.
const intersection=`
  vec2 interval(vec3 dir){
    float y=cameraPosition.y;
    if(abs(dir.y)<.00001) return y>=BOTTOM && y<=TOP ? vec2(0.,FAR_LIMIT) : vec2(0.);
    vec2 t=(vec2(BOTTOM,TOP)-y)/dir.y;
    return clamp(vec2(min(t.x,t.y),max(t.x,t.y)),0.,FAR_LIMIT);
  }
`;
const march=`
  precision highp sampler3D;
  uniform sampler3D vapour;
  uniform sampler2D weather;
  uniform float clock;
  uniform float budget;
  uniform vec3 horizon;
  uniform vec3 cloudLight;
  uniform float cover;
  uniform float opacity;
  uniform float limbSine;
  uniform bool frontier;
  varying vec3 ray;
  layout(location=0) out vec4 nearMist;
  layout(location=1) out vec4 middleMist;
  layout(location=2) out vec4 farMist;
  layout(location=3) out vec4 deck;
  ${intersection}

  // The large weather pattern and the billows move at slightly different rates.
  vec4 sampleCloud(vec3 p,float ds,float t,float glint){
    float h=(p.y-BOTTOM)/(TOP-BOTTOM);
    vec2 uv=(p.xz+vec2(14.,-5.)*clock)*vec2(.000051,.000069)+vec2(.314,.613);
    vec2 front=textureLod(weather,uv,0.).rg;
    vec3 q=p+vec3(16.,0.,-6.)*clock;
    float rolls=texture(vapour,q*vec3(.000052,.000036,.000052)).r;
    float ripple=texture(vapour,q*.000184).g;
    float shape=smoothstep(0.,.20,h)*(1.-smoothstep(.54,1.,h));
    float field=front.x+.28*(rolls-.5)+.14*(ripple-.5)+.11*(front.y-.5);
    float density=shape*smoothstep(.425,.565,field-.094*(1.-shape));
    float alpha=1.-exp(-density*ds*.00118);
    // A second sample up-sun and local height provide inexpensive shading.
    float shade=textureLod(weather,uv+vec2(.010,-.014),0.).r;
    float light=smoothstep(.15,1.,h+1.65*(front.x-shade)+.3*(ripple-.25)+.12*rolls);
    vec3 col=mix(vec3(.30,.373,.546),vec3(1.173,1.08,.962),light);
    col+=vec3(.27,.19,.09)*glint*(.56+.44*ripple);
    col*=cloudLight;
    col=mix(col,horizon,.47*smoothstep(5500.,FAR_LIMIT,t));
    return vec4(col*alpha,alpha);
  }

  void main(){
    nearMist=middleMist=farMist=deck=vec4(0.);
    vec3 d=normalize(ray);
    vec2 span=interval(d);
    float start=max(span.x,NEAR_LIMIT);
    if(start>=span.y)return;
    float size=span.y-start;
    float count=clamp(9.+size/140.,8.,budget);
    float curve=smoothstep(1200.,6600.,size);
    float glint=pow(max(0.,dot(d,normalize(vec3(.55,.42,-.72)))),9.);
    // Preserve the original window onto the planet from the surface.
    // Restore full extinction before the camera enters the cloud base.
    float clearing=smoothstep(.934,.999,dot(d,normalize(vec3(.17,.32,-1.))));
    float below=smoothstep(0.,1250.,BOTTOM-cameraPosition.y);
    float extinction=1.-.78*clearing*below;
    // Vary coverage below the deck. Preserve the dense cloud interior.
    // On carrier worlds the lower bank is thin enough to keep service
    // gates visible at 2700 m. Full extinction returns by 3100 m.
    float aperture=frontier?1.-smoothstep(2790.,3100.,cameraPosition.y)
                           :smoothstep(0.,30.,BOTTOM-cameraPosition.y);
    if(frontier && cover==1.){
      // Preserve low Reach cloud cover below the service corridor.
      aperture=smoothstep(1720.,2250.,cameraPosition.y)
              *(1.-smoothstep(2300.,2550.,cameraPosition.y));
    }
    if(cover<1.||frontier) {
      // Keep the atmosphere luminous on very long grazing rays, and
      // show the new suns through breaks in the cloud at departure.
      float veil=smoothstep(.0,.18,d.y);
      extinction*=mix(1.,cover*(.04+.62*veil),aperture);
    }
    if(opacity<1.){
      float limbFade=smoothstep(0.,.055,-d.y-limbSine);
      extinction*=opacity*mix(1.,limbFade,smoothstep(0.,.24,1.-opacity));
    }
    float transmission=1.;
    // A static interleaved gradient breaks up grazing-angle bands without temporal noise.
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
    float t=start;
    for(int i=0;i<50;i++){
      if(float(i)>=count||transmission<.016)break;
      float u=min(1.,float(i+1)/count);
      float end=start+size*mix(u,u*u,curve);
      float mid=mix(t,end,.7*fract(jitter+float(i)*.618)+.15);
      vec4 sampleLight=sampleCloud(cameraPosition+d*mid,(end-t)*extinction,mid,glint);
      if(mid<CUT1) nearMist+=sampleLight*(1.-nearMist.a);
      else if(mid<CUT2) middleMist+=sampleLight*(1.-middleMist.a);
      else if(mid<CUT3) farMist+=sampleLight*(1.-farMist.a);
      else deck+=sampleLight*(1.-deck.a);
      transmission*=1.-sampleLight.a;
      t=end;
    }
    if(cover<1.||frontier){
      // Fade the underside into the limb rather than drawing a hard line
      // where nearly horizontal rays start intersecting the cloud deck.
      float fade=mix(1.,smoothstep(.0,.155,d.y),aperture);
      nearMist*=fade;
      middleMist*=fade;
      farMist*=fade;
      deck*=fade;
    }
  }
`;
const layer=`
  uniform sampler2D band;
  uniform vec2 screen;
  uniform vec2 limits;
  uniform vec2 clip;
  varying vec3 ray;
  ${intersection}
  void main(){
    vec4 fog=texture2D(band,gl_FragCoord.xy/screen);
    if(fog.a==0.)discard;
    vec2 span=interval(normalize(ray));
    float start=max(span.x,limits.x);
    float stop=min(span.y,limits.y);
    if(start>=stop)discard;
    float depth=mix(start,stop,.42)/length(ray);
    gl_FragDepth=clamp(clip.y/(clip.y-clip.x)*(1.-clip.x/depth),0.,1.);
    gl_FragColor=fog;
  }
`;

export function createClouds(scene,weather,geometry) {
  const volume=vapourTexture();
  const target=new T.WebGLRenderTarget(1,1,{count:4,depthBuffer:false});
  const defines={BOTTOM:CLOUD_BASE.toFixed(1),TOP:CLOUD_TOP.toFixed(1),NEAR_LIMIT:bounds[0].toFixed(1),
    CUT1:bounds[1].toFixed(1),CUT2:bounds[2].toFixed(1),CUT3:bounds[3].toFixed(1),FAR_LIMIT:bounds[4].toFixed(1)};
  const screen=new T.Vector2(), clip=new T.Vector2();
  const uniforms={limbSine:{value:0},opacity:{value:1},frontier:{value:false},cover:{value:1},cloudLight:{value:new T.Color()},vapour:{value:volume},weather:{value:weather},clock:{value:0},budget:{value:0},horizon:{value:new T.Color()}};
  const pass=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,defines,glslVersion:T.GLSL3,vertexShader,fragmentShader:march,depthTest:false,depthWrite:false
  }));
  pass.frustumCulled=false;
  const layers=target.textures.map((texture,i)=>{
    const uniforms={band:{value:texture},screen:{value:screen},clip:{value:clip},
      limits:{value:new T.Vector2(bounds[i],bounds[i+1])}};
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms,defines,vertexShader,fragmentShader:layer,depthWrite:false,
      transparent:true,premultipliedAlpha:true
    }));
    mesh.frustumCulled=false;
    mesh.renderOrder=-10-i;
    scene.add(mesh);
    return mesh;
  });
  return {
    hide(){for(const mesh of layers)mesh.visible=false;},
    draw(renderer,camera,quality,time,horizon,planet,frontier=false,opacity=1,limb=0){
      uniforms.limbSine.value=limb;
      uniforms.opacity.value=opacity;
      renderer.getDrawingBufferSize(screen);
      const [size,steps]=budgets[quality];
      const scale=Math.min(1,size/Math.max(screen.x,screen.y));
      target.setSize(Math.max(1,Math.round(screen.x*scale)),Math.max(1,Math.round(screen.y*scale)));
      const y=camera.position.y;
      const distance=Math.max(CLOUD_BASE-y,0,y-CLOUD_TOP);
      layers.forEach((mesh,i)=>{mesh.visible=distance<bounds[i+1];});
      clip.set(camera.near,camera.far);
      uniforms.clock.value=time;
      uniforms.budget.value=steps;
      uniforms.horizon.value.copy(horizon);
      uniforms.cover.value=planet?.cover??1;
      uniforms.frontier.value=frontier;
      uniforms.cloudLight.value.set(planet&&planet.style!=='rings'?planet.cloud:0xffffff).convertLinearToSRGB();
      renderer.setRenderTarget(target);
      renderer.render(pass,camera);
      renderer.setRenderTarget(null);
    },
    stats:()=>({visible:layers.some(m=>m.visible),width:target.width,height:target.height,steps:uniforms.budget.value,
      noiseBytes:volume.image.data.byteLength,bufferBytes:4*4*target.width*target.height}),
    dispose(){
      for(const mesh of layers){
        mesh.removeFromParent();
        mesh.material.dispose();
      }
      pass.material.dispose();
      target.dispose();
      volume.dispose();
    }
  };
}
