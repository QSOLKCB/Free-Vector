// SPDX-License-Identifier: Apache-2.0
// The outpost silhouettes are the same axis-aligned solids swept by flight,
// shots and drones. Detail lives on the faces. The soft lights have no mass.
import * as T from '../vendor/three/three.module.min.js';

const roles=['spine','reactor','array','gantry','habitat','fin','mast','wreck','basalt','mineral'];
const vertexShader=`
  attribute float kind;
  varying float role;
  varying vec3 n;
  varying vec2 extent;
  varying vec2 tile;
  varying float range;
  void main(){
    n=normal;
    role=kind;
    vec3 size=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    extent=abs(n.y)>.5?size.xz:abs(n.x)>.5?size.zy:size.xy;
    tile=uv;
    vec4 world=instanceMatrix*vec4(position,1.);
    range=length(world.xyz-cameraPosition);
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`;

const fragmentShader=`
  varying vec2 extent;
  varying vec2 tile;
  varying float role;
  varying vec3 n;
  varying float range;
  uniform float clock;
  uniform float opacity;
  uniform vec3 skyTint;
  uniform vec3 signalColor;
  float stripe(float t,float r){
    return 1.-smoothstep(r,r+max(.006,fwidth(t)),abs(t));
  }
  float grate(vec2 uv,float k){
    vec2 r=abs(fract(uv)-.5);
    return smoothstep(k,.5,max(r.x,r.y));
  }
  void main(){
    int part=int(role+.5);
    vec2 sz=extent, uv=tile;
    if(sz.y>sz.x){sz=sz.yx;uv=uv.yx;}
    vec2 xy=uv*sz, border=min(xy,sz-xy);
    float edge=min(border.x,border.y);
    float ambient=.53+.28*dot(n,vec3(.45,.34,-.75));
    float direct=max(0.,dot(n,vec3(.63,.67,-.39)));
    vec3 light=vec3(.61,.81,1.)*ambient+vec3(1.,.92,.74)*direct;
    vec2 plates=uv*max(vec2(1.),floor(sz/vec2(23.,15.)));
    float hash=fract(dot(floor(plates),vec2(.3747,.8235)));
    float fine=1.-smoothstep(1150.,4500.,range);
    float panel=.67+.25*hash-.32*grate(plates,.443);
    vec3 col=mix(vec3(.19,.275,.37),vec3(.88,.93,.99),panel);
    float band=abs(fract(uv.x*max(1.,floor(sz.x/94.)))-.5);
    vec3 hot=vec3(1.,.41,.092), ice=signalColor;
    vec3 emit=vec3(0.);
    if(part==7){
      col=mix(vec3(.18,.08,.04),vec3(.25,.35,.42),hash)*panel;
      emit=hot*stripe(band-.42,.016)*step(.81,hash)*(.6+.4*sin(clock*6.));
    }else if(part==2){
      // Solar collectors, bus bars and narrow iridescent cell boundaries.
      col=vec3(.032,.105,.225)+vec3(.082,.03,.21)*hash;
      col+=.20*grate(plates,.465)+.13*fine*grate(plates*4.,.43);
      col+=.52*skyTint*stripe(band-.465,.022);
      if(edge<2.)col=vec3(.88,.93,1.);
    }else{
      if(part==0||part==3||part==6){
        float spar=abs(fract(plates.x*.5)-.5);
        col*=.38+.44*stripe(spar-.5,.088)+.32*stripe(abs(fract(plates.x*.5)-.5)-abs(uv.y-.5),.053);
      }
      if(part==1){
        col*=.29;
        emit=hot*(.59+.16*sin(clock*2.8+uv.x*11.))*(1.-grate(plates,.28));
        emit+=stripe(band-.33,.012)*ice;
      }else if(part==4){
        // A window ribbon with intermittent unlit rooms, navigation paint
        // and a brighter top deck, still legible across a dark approach.
        float windowBand=stripe(abs(uv.y-.5)-.155,.062);
        col*=1.-windowBand*.93;
        emit=windowBand*mix(vec3(1.,.72,.32),ice,step(.65,hash))*
          mix(.54,(1.-grate(plates*vec2(3.,2.),.36))*step(.10,hash),fine);
        if(band<.09)col=vec3(.87,.36,.1);
      }else{
        emit=ice*stripe(abs(uv.y-.5)-.32,.03)*smoothstep(.03,.08,band);
        col=mix(col,hot,.88*stripe(band-.37,.052));
      }
      float stripeWidth=min(3.,sz.y*.055);
      float lip=stripe(edge-stripeWidth,stripeWidth*.32);
      col*=1.-.52*lip;
      if(part==3||part==5)emit+=lip*hot;
    }
    vec3 painted=col*light+emit;
    painted+=.07*skyTint;
    vec3 fog=mix(painted,skyTint*.28,smoothstep(2500.,16500.,range)*.63);
    gl_FragColor=vec4(fog,opacity);
  }
`;

// Each physical face, from a relay to a ruined freighter, uses a shared
// axis-aligned unit cube. The station and field batches own their resources.
export function orbitalPanels(boxes,planet,signalColor=new T.Vector3(.15,.93,1.),shader=fragmentShader){
  const geometry=new T.BoxGeometry(1,1,1);
  geometry.setAttribute('kind',new T.InstancedBufferAttribute(
    Float32Array.from(boxes,b=>Math.max(0,roles.indexOf(b.role))),1));
  const uniforms={
    clock:{value:0}, opacity:{value:1}, signalColor:{value:signalColor},
    skyTint:{value:new T.Color(planet.sky).convertLinearToSRGB()}
  };
  const panels=new T.InstancedMesh(geometry,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:shader,transparent:true
  }),boxes.length);
  // Transparent for the distant fade only, otherwise write depth before
  // projecting the beacons and service aperture.
  panels.renderOrder=-19;
  const m=new T.Matrix4();
  boxes.forEach(({min,max},i)=>{
    m.makeScale(...min.map((v,k)=>max[k]-v)).setPosition(...min.map((v,k)=>(max[k]+v)/2));
    panels.setMatrixAt(i,m);
  });
  return panels;
}

export function orbitalView(scene,station,glow,planet){
  const root=new T.Group();
  root.name=station.name;
  const boxes=station.boxes,panels=orbitalPanels(boxes,planet);
  const {geometry}=panels,{uniforms}=panels.material;
  const marker=new T.SpriteMaterial({map:glow,color:0xff7030,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});
  const blue=marker.clone();blue.color.setHex(0x37efff);
  const centre=new T.Vector3(...station.pos);
  boxes.forEach(({min,max,role})=>{
    const [x,y,z]=min.map((v,k)=>(max[k]+v)/2);
    if(['mast','gantry','fin','reactor','array'].includes(role)){
      const lamp=new T.Sprite(role==='gantry'||role==='reactor'?blue:marker);
      lamp.scale.setScalar(role==='reactor'?142:84);
      lamp.position.set(x<centre.x?min[0]:max[0],y<centre.y?min[1]:max[1],max[2]);
      root.add(lamp);
    }
  });
  root.add(panels);
  scene.add(root);
  return {
    update(camera,time){
      const distance=camera.position.distanceTo(centre);
      const opacity=(1-T.MathUtils.smoothstep(distance,11500,16000))*
        T.MathUtils.smoothstep(camera.position.y,8000,11700);
      root.visible=opacity>0;
      uniforms.clock.value=time;
      uniforms.opacity.value=opacity;
      marker.opacity=opacity*(.65+.34*Math.sin(4.6*time));
      blue.opacity=opacity;
    },
    stats:()=>({visible:root.visible,solids:boxes.length,lights:root.children.length-1}),
    dispose(){
      root.removeFromParent();
      geometry.dispose();
      panels.material.dispose();
      panels.dispose();
      marker.dispose();
      blue.dispose();
      root.clear();
    }
  };
}
