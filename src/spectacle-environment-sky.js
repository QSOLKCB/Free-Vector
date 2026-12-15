// SPDX-License-Identifier: Apache-2.0
import * as T from '../vendor/three/three.module.min.js';

// A periodic field shared by cirrus, mineral dust, nebulae and the aperture.
// The two noise channels have different bandwidths. The other channels store
// stellar brightness and hue. Never sample the terrain or simulation RNG.
function weatherField(){
  const n=128,bytes=new Uint8Array(4*n*n);
  let seed=0x53384656;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const source=Float32Array.from({length:n*n},random);
  const mix=(a,b,f)=>a+(b-a)*f*f*(3-2*f);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const idx=(y*n+x)*4;
    function field(period){
      const u=x/period,v=y/period,i=Math.floor(u),j=Math.floor(v);
      const at=k=>mix(source[n*k+i],source[n*k+(i+1)%(n/period)],u-i);
      return mix(at(j),at((j+1)%(n/period)),v-j);
    }
    const detail=.52*field(4)+.31*field(2)+.17*field(1);
    bytes[idx]=255*(.38*field(32)+.29*field(16)+.18*field(8)+.15*detail);
    bytes[idx+1]=255*detail;
    bytes[idx+2]=random()<.018?90+165*random():0;
    bytes[idx+3]=255*random();
  }
  const texture=new T.DataTexture(bytes,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

// Draw at the clear depth only, preserving the opaque terrain, hulls and all
// foreground instruments. RGB is already weighted and may include emission.
const vertexShader=`
  varying vec3 ray;
  varying vec2 screen;
  void main(){
    screen=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    ray=vec3(screen,-1.)*mat3(viewMatrix);
    gl_Position=vec4(position.xy,1.,1.);
  }`;

const fragmentShader=`
  varying vec3 ray;
  varying vec2 screen;
  uniform sampler2D grain;
  uniform vec3 dawn,shade,vein,cloud,deep;
  uniform float t,high,upper,limb,storm,arc,sunrise,night,fold,fade,field,day;
  uniform int systemId;
  vec2 winds(vec2 uv){return texture2D(grain,uv).rg;}
  // Soft forward scattering near the horizon. A wind-sheared deck breaks
  // the light into shafts. Its shape is fixed in the planetary frame.
  vec4 air(vec3 d){
    vec3 light=normalize(vec3(mix(.55,-.397,sunrise),mix(.42,.131,sunrise),mix(-.72,-1.,sunrise)));
    float altitude=max(.0,d.y);
    float horizon=exp(-6.8*abs(d.y+limb));
    float radial=length(d-light);
    vec2 p=d.xz/(.47+altitude);
    vec2 uv=vec2(.31*p.x+.06*p.y,.54*p.y)+vec2(field*.173+t*.0021,field*.344);
    vec2 a=winds(uv);
    vec2 b=winds(vec2(uv.x*2.1,uv.y*3.85)+.097*a-t*.0029);
    float sheet=a.r*.62+.3*b.x+.08*a.y;
    float filament=high*(winds(uv*7.7+.13*b).y-.5);
    float cover=smoothstep(.37,.73,sheet+.15*filament+storm*.13);
    float contour=abs(sheet-.526+filament*.04);
    float rim=1.-smoothstep(.0,.048,contour);
    float front=smoothstep(.017,.10,altitude)*(1.-smoothstep(.4,.79,altitude));
    float height=front*(1.-upper);
    float nearSun=1./(1.+radial*radial*8.);
    vec2 delta=d.xy-light.xy;
    vec2 radialUV=delta/max(length(delta),.012);
    float beam=winds(.54*radialUV+vec2(.05,.004*t)).g;
    float scattering=nearSun*(.55+.95*beam)*(.65+.35*a.y);
    float halo=day*scattering+night*.18;
    float weather=height*mix(.29,.72,storm);
    vec3 wall=mix(shade,mix(dawn,vec3(1.),.35),min(1.,.13+b.y*.27+halo+.52*rim));
    wall=mix(wall,shade*.55,storm*cover);
    float density=weather*(.26+.74*cover);
    float veil=horizon*(.17+sunrise*.25+storm*.2);
    vec3 colour=wall*density+dawn*veil;
    colour+=dawn*(.21*halo+.13*rim*height*day)*(1.-storm*.65);
    colour+=vein*night*height*(.03+rim*.22)*a.y;
    // Slow in-cloud sheet illumination. The bright core stays behind the
    // deck. The CPU suppresses the pulse with flashes or motion disabled.
    vec2 stormDist=(d.xy-vec2(-.29,.23))*vec2(2.4,4.);
    float flash=arc*max(0.,-d.z)/(1.+dot(stormDist,stormDist)*4.);
    colour+=cloud*flash*(.04+height*(.19+.61*b.g))*cover;
    float alpha=clamp(density+veil,0.,.83);
    if(sunrise>0.){
      vec3 dusk=mix(vec3(1.,.341,.092),vec3(.165,.089,.29),smoothstep(.0,.57,altitude));
      float wash=.51*sunrise*(1.-smoothstep(.43,.94,altitude));
      // Mask Cinder's daytime disc in the alternate sunrise lighting.
      float noon=length(d-normalize(vec3(.55,.42,-.72)));
      wash=max(wash,1.-smoothstep(.055,.27,noon));
      colour=mix(colour,dusk+halo*vec3(.8,.37,.07),wash);
      alpha=mix(alpha,1.,wash);
      float disc=1.-smoothstep(.054,.057,radial);
      colour+=vec3(1.,.73,.34)*(disc+.37/(1.+radial*radial*154.))*sunrise;
    }
    return vec4(colour,alpha);
  }
  // Stars and dark dust lanes are painted beyond the existing planetary
  // silhouettes. Preserve the depth transition at the curved terrain limb.
  vec4 stellar(vec3 d){
    // Orthogonal projections avoid long star streaks at grazing angles.
    vec3 blend=d*d;
    blend*=blend;
    vec4 stars=texture2D(grain,d.xy*2.18)*blend.z+
      texture2D(grain,d.yz*2.41)*blend.x+texture2D(grain,d.zx*2.34)*blend.y;
    return stars/dot(blend,vec3(1.));
  }
  vec4 heavens(vec3 d){
    float region=float(systemId);
    vec2 p=d.xy+vec2(.43,-.55)*d.z+region*.632;
    vec2 a=winds(p*.16);
    vec2 b=winds(p*.54+.151*a);
    vec2 c=winds(p*1.37-.21*b);
    float cloudiness=.46*a.r+.33*b.g+.21*c.r;
    float axis=d.y+d.x*mix(.48,-.29,step(1.5,region))-.2;
    float path=axis+.46*(cloudiness-.5);
    float spine=exp(-5.3*abs(path));
    float lane=1.-smoothstep(.011,.10,abs(path+.051+.12*(c.g-.5)));
    float flare=pow(max(0.,cloudiness-.21),2.)*spine;
    vec3 filaments=mix(deep,cloud,smoothstep(.3,.72,.48*b.x+.52*c.g));
    vec4 v=stellar(d);
    float stars=v.b*(.47+.8*spine);
    if(high>.5)stars+=texture2D(grain,p.yx*3.26+.71).b*.22;
    vec3 light=mix(vec3(.62,.79,1.),vec3(1.,.72,.4),v.a);
    vec3 colour=filaments*(.53*spine*cloudiness+1.52*flare)*(1.-.91*lane)+light*stars;
    float coverage=.51*spine*lane+.13*spine;
    if(systemId<0){
      float edge=d.y+limb;
      float rim=exp(-abs(edge)*43.);
      float above=smoothstep(-.002,.025,edge);
      colour=colour*above+mix(cloud,vein,.37)*rim*.33;
      coverage*=above;
    }else{
      // The three centres and angular radii belong to jump-view's backdrop.
      float body=max(dot(d,normalize(vec3(-.72,-.58,-1.)))-.86603,
        max(dot(d,normalize(vec3(-.86,.48,1.)))-.94742,dot(d,normalize(vec3(.64,.31,-1.)))-.99755));
      float rim=exp(-abs(body)*223.);
      float outside=1.-smoothstep(-.004,.0001,body);
      colour=colour*outside+rim*cloud*(.10+.28*max(0.,d.x));
      coverage*=outside;
    }
    return vec4(colour,coverage);
  }
  // A moving wave of colour along the rim of the existing transit tunnel.
  // Nothing covers the centre reticle. No time-dependent pass in quiet mode.
  vec4 corridor(){
    float r=length(screen);
    vec2 polar=screen/max(r,.01);
    float phase=log(.04+r);
    vec2 distortion=winds(polar*vec2(.94,.87)+phase*.018);
    float lean=distortion.g*.1;
    float run=fract(phase*1.32-1.33*t+lean);
    float front=1.-smoothstep(.0,.072,abs(run-.85));
    float tail=smoothstep(.3,.86,run)*(1.-smoothstep(.86,.99,run));
    float jets=smoothstep(.62,.78,distortion.r+.32*(distortion.g-.46));
    vec3 col=mix(cloud,deep,run)*(.20*tail+.19*front+jets*.44);
    return vec4(col*smoothstep(.025,.47,r)*fold,0.);
  }
  void main(){
    vec3 d=normalize(ray);
    if(fold>0.)gl_FragColor=corridor();
    else if(upper>=1.)gl_FragColor=heavens(d)*fade;
    else if(upper<=0.)gl_FragColor=air(d)*fade;
    else gl_FragColor=mix(air(d),heavens(d),upper)*fade;
  }`;

function sheet(scene,grain){
  const uniforms={grain:{value:grain}};
  for(const key of ['dawn','shade','vein','cloud','deep'])uniforms[key]={value:new T.Color()};
  for(const key of ['t','high','upper','limb','storm','arc','sunrise','night','fold','fade','field','day','systemId'])
    uniforms[key]={value:0};
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,premultipliedAlpha:true
  }));
  mesh.name='Spectacle / horizon';
  mesh.frustumCulled=false;
  mesh.renderOrder=-4;
  scene.add(mesh);
  return mesh;
}

function induction(scene,grain){
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{grain:{value:grain},t:{value:0},charge:{value:0},hue:{value:new T.Color()}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy*1.68;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float t,charge;
      uniform sampler2D grain;
      uniform vec3 hue;
      void main(){
        float r=length(p);
        if(r<.51||r>1.6)discard;
        vec2 d=p/r;
        float a=atan(d.y,d.x);
        float coil=.5+.5*cos(a*6.-t*1.8);
        float field=texture2D(grain,d*.57+vec2(r*.12,t*.012)).g;
        float trace=abs((1.11+.196*coil+.14*(field-.5))-r);
        float arc=exp(-42.*trace);
        float fringe=exp(-13.*abs(.93-r))*(.27+.79*field);
        float veil=smoothstep(.52,1.,r)*(1.-smoothstep(1.3,1.57,r));
        vec3 col=mix(hue,vec3(.50,.98,1.),coil);
        gl_FragColor=vec4(col,(fringe+.64*arc+.24*veil*field)*charge);
      }`
  }));
  mesh.name='Spectacle / gate induction';
  mesh.material.forceSinglePass=true;
  scene.add(mesh);
  return mesh;
}
const axis=new T.Vector3(0,0,1);
export function environmentSky(scene){
  const grain=weatherField(),sky=sheet(scene,grain),halo=induction(scene,grain);
  const u=sky.material.uniforms,dir=new T.Vector3();
  function clear(){sky.visible=halo.visible=false;}
  clear();
  return {
    u,clear,
    show(){sky.visible=true;},
    aperture(gate,charge,t,tint){
      halo.position.fromArray(gate.pos);
      halo.quaternion.setFromUnitVectors(axis,dir.fromArray(gate.normal));
      halo.scale.setScalar(gate.radius*1.68);
      const field=halo.material.uniforms;
      field.charge.value=charge;
      field.t.value=t;
      field.hue.value.set(tint).convertLinearToSRGB();
      halo.visible=true;
    },
    stats:()=>({sky:sky.visible,gate:halo.visible}),
    dispose(){
      for(const mesh of [sky,halo]){
        mesh.removeFromParent();
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
      grain.dispose();
    }
  };
}
