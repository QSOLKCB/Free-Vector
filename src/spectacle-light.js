// SPDX-License-Identifier: Apache-2.0
import * as T from '../vendor/three/three.module.min.js';
import {canFinish,presentation} from './presentation.js';

// Read the resolved scene, never the HUD. The scene already mixes custom
// sRGB skies with output-encoded meshes. Grade this display signal once.
const fragmentShader=`
uniform sampler2D plate;
uniform vec2 px;
uniform vec3 tint;
uniform float gain, halo, shape;
varying vec2 uv0;
vec3 flare(vec2 d){
  vec3 v=texture2D(plate,uv0+px*d).rgb;
  float f=max(v.r,max(v.g,v.b));
  return v*smoothstep(.77,1.,f)*(.28+.72*(f-min(v.r,min(v.g,v.b))));
}
void main(){
  vec3 c=texture2D(plate,uv0).rgb;
  vec2 r=(uv0-.5)*2.;
  // Lift midtones without pushing the white instruments into clipping.
  vec3 x=clamp(c,0.,1.);
  x+=x*(1.-x)*((x-.48)*.24*shape+(gain-1.)*1.8+tint);
  if(halo>0.){
    vec3 bloom=flare(vec2(-2.,0.))+flare(vec2(2.,0.))
      +flare(vec2(0.,-2.))+flare(vec2(0.,2.))
      +flare(vec2(5.,3.))+flare(vec2(5.,-3.))
      +flare(vec2(-5.,3.))+flare(vec2(-5.,-3.));
    x+=(1.-x)*bloom*halo*.042;
  }
  float edge=smoothstep(.52,2.,dot(r,r));
  gl_FragColor=vec4(x*(1.-shape*.092*edge),1.);
}`;

export function finishPass(renderer){
  const size=new T.Vector2();
  let plane,screen,camera,img,failed=false;
  const u={plate:{value:null},px:{value:new T.Vector2()},gain:{value:1},tint:{value:new T.Vector3()},
    shape:{value:0},halo:{value:0}};
  let passes=0,baseCalls=0,baseTriangles=0;
  function clear(){
    img?.dispose();img=null;u.plate.value=null;
    plane?.geometry.dispose();plane?.material.dispose();
    plane=screen=camera=null;
  }
  function draw(opts,region){
    const p=presentation(opts);
    passes=baseCalls=baseTriangles=0;
    if(failed||(!p.grade&&!p.bloom&&p.exposure===1)){if(img)clear();return;}
    if(!renderer.getDrawingBufferSize){failed=true;return;}
    const {x:w,y:h}=renderer.getDrawingBufferSize(size);
    if(!canFinish(renderer,w,h)){clear();return;}
    const {calls,triangles}=renderer.info.render;
    try{
      if(!plane){
        screen=new T.Scene();
        camera=new T.Camera();
        plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,
          fragmentShader,depthTest:false,depthWrite:false,toneMapped:false,
          vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}'}));
        plane.frustumCulled=false;
        screen.add(plane);
      }
      if(!img||img.image.width!==w||img.image.height!==h){
        img?.dispose();
        img=new T.FramebufferTexture(w,h);
        img.minFilter=img.magFilter=T.LinearFilter;
        u.plate.value=img;
      }
      u.px.value.set(Math.max(1,h/720)/w,Math.max(1,h/720)/h);
      u.gain.value=p.exposure;u.halo.value=p.bloom?(p.flashes?1:.32):0;
      u.shape.value=p.grade?1:0;
      u.tint.value.set(...(region==='lyra'?[.085,.03,-.028]:region==='veil'?[.015,.045,.12]:
        region==='depth'?[.048,.055,.044]:[.045,.014,.028])).multiplyScalar(u.shape.value);
      renderer.copyFramebufferToTexture(img);
      const auto=renderer.autoClear;
      renderer.autoClear=false;
      try{renderer.render(screen,camera);}finally{renderer.autoClear=auto;}
      baseCalls=calls;baseTriangles=triangles;passes=1;
    }catch(error){
      failed=true;clear();
      console.warn('Optional scene finish unavailable',String(error));
    }
  }
  return {draw,dispose:clear,stats:()=>({passes,baseCalls,baseTriangles,
    rgbaBytes:img?img.image.width*img.image.height*4:0,fallback:failed})};
}

const hues={
  cinder:[0xffdebb,0xadd9ff],iskra:[0xd4ecff,0xa69df6],vesper:[0xacffdd,0xbca8ee],
  aurelia:[0xffe09b,0xb7d4ff],pelagos:[0xfff0de,0x82e3fb],brimstone:[0xff9974,0xb2bbfe],
  noctis:[0xead6ff,0x7297ef],veil:[0xa7f2ff,0x9670dd],lyra:[0xffc186,0x9cb1ee],
  reach:[0xffe6be,0x83caff],depth:[0xffa764,0x75cdca]
};

// One local key per scene. Only solid meshes in the actual vessel models
// enter this optional small shadow map. Terrain collision data is never read.
export function deckLight(renderer,scene,key,fill,kind){
  const kc=key.color.clone(),fc=fill.color.clone(),axis=key.position.clone().normalize();
  const original=key.position.clone(),target=key.target;
  const follow=new T.Object3D();scene.add(follow);
  const prior=[key.intensity,fill.intensity];
  let shadow=false,region;
  function reset(){
    key.castShadow=false;key.target=target;key.position.copy(original);
    key.color.copy(kc);fill.color.copy(fc);key.intensity=prior[0];fill.intensity=prior[1];
    if(key.shadow.map){key.shadow.map.dispose();key.shadow.map=null;}
    shadow=false;
  }
  function draw(g,opts,models){
    const p=presentation(opts),at=g.player??g;
    region=kind==='jump'?g.system:g.assignment?.system??g.worldId??g.world??'cinder';
    if(kind==='surface'&&g.under?.inside)region='depth';
    const [a,b]=hues[region]??hues.reach;
    key.color.copy(kc);fill.color.copy(fc);
    const lit=p.lights&&p.level>0;
    if(lit){key.color.lerp(new T.Color(a),.72);fill.color.lerp(new T.Color(b),.67);}
    if(kind!=='surface'){
      key.intensity=prior[0]*(lit?1.09:1);
      fill.intensity=prior[1]*(lit?.82:1);
    }
    const enabled=p.shadows&&!!renderer.shadowMap&&!!at.pos;
    if(enabled){
      const radius=Math.max(27,(at.radius??14)*1.35);
      if(!shadow){
        key.shadow.mapSize.set(512,512);
        key.shadow.bias=-.0004;key.shadow.normalBias=.12;
      }
      key.castShadow=true;key.target=follow;
      follow.position.fromArray(at.pos);
      key.position.copy(follow.position).addScaledVector(axis,2*radius);
      const c=key.shadow.camera;
      Object.assign(c,{near:.1,far:4*radius,left:-radius,right:radius,bottom:-radius,top:radius});
      c.updateProjectionMatrix();
      function cast(model){
        model?.group?.traverse(o=>{
          if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial)o.castShadow=o.receiveShadow=true;
        });
      }
      if(models instanceof Map)models.forEach(cast);else cast(models);
    }else if(shadow){
      key.castShadow=false;key.target=target;key.position.copy(original);
      key.shadow.map?.dispose();key.shadow.map=null;
    }
    if(renderer.shadowMap)renderer.shadowMap.enabled=enabled;
    shadow=enabled;
  }
  function dispose(){reset();follow.removeFromParent();}
  function baseTint(){kc.copy(key.color);fc.copy(fill.color);}
  return {draw,dispose,reset,baseTint,stats:()=>({region,shadow,shadowSize:shadow?512:0})};
}
