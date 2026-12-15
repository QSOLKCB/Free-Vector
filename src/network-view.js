// SPDX-License-Identifier: Apache-2.0
// Mesh matrices come from the actual swept boxes. Only lane projections,
// panel lighting and rock surface detail are cosmetic.
import * as T from '../vendor/three/three.module.min.js';
import {orbitalPanels} from './orbit-view.js';
import {fitOut} from './enterprise-view.js';

const rockShader=`
  varying vec2 extent;
  varying vec2 tile;
  varying float role;
  varying vec3 n;
  varying float range;
  uniform float opacity;
  uniform vec3 skyTint;
  uniform vec3 signalColor;
  float lump(vec2 p){
    vec2 i=floor(p);
    vec2 f=fract(p); f=f*f*(3.-2.*f);
    vec4 v=fract(sin(dot(i,vec2(31.69,71.01))+vec4(0.,31.69,71.01,102.7))*3317.31);
    return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
  }
  void main(){
    vec2 p=tile*extent;
    vec2 cell=mat2(.025,.007,-.008,.02)*p;
    float grain=.58*lump(cell)+.29*lump(cell*3.2)+.13*lump(cell*9.5);
    float fault=abs(fract(.33*cell.y+.17*cell.x+1.7*grain)-.5);
    float ore=(1.-smoothstep(.02,.055,fault))*step(.45,grain)*step(8.5,role);
    vec2 border=min(p,extent-p);
    float edge=smoothstep(0.,24.,min(border.x,border.y));
    float light=.46+.64*max(0.,dot(n,normalize(vec3(.6,.45,.8))));
    vec3 stone=mix(vec3(.13,.08,.12),vec3(.73,.61,.48),grain);
    stone*=light*(.54+.46*edge)*(.81+.23*smoothstep(.04,.11,fault));
    vec3 col=stone+signalColor*ore+.10*skyTint;
    gl_FragColor=vec4(mix(col,.24*skyTint,.65*smoothstep(3200.,15400.,range)),opacity);
  }
`;

// Three light paths in a single static mesh. No collision rings, magnetic
// steering or invisible barriers. The inner edge is the true capture radius.
function projections(lanes){
  const vertices=[],features=[];
  const tau=Math.PI*2;
  for(const [i,lane] of lanes.entries()){
    const along=new T.Vector3(...lane.normal);
    const u=new T.Vector3(0,1,0).cross(along).normalize();
    const v=new T.Vector3().crossVectors(along,u);
    const r=lane.radius;
    function sample(theta,rad,run,power,type){
      const a=rad*Math.cos(theta),b=rad*Math.sin(theta);
      vertices.push(lane.start[0]+u.x*a+v.x*b+along.x*run,
        lane.start[1]+u.y*a+v.y*b+along.y*run,
        lane.start[2]+u.z*a+v.z*b+along.z*run);
      features.push(i+1,run,power,type);
    }
    function strip(a,b,c,d,type){
      for(const point of [a,b,c,b,d,c])sample(...point,type);
    }
    function arc(run,radius,depth,start,sweep,segments,kind){
      for(let j=0;j<segments;j++){
        const a=start+sweep*j/segments,b=start+sweep*(j+1)/segments;
        strip([a,radius,run,1],[b,radius,run,1],[a,radius+depth,run,.18],[b,radius+depth,run,.18],kind);
      }
    }
    const count=Math.ceil(lane.length/1410);
    for(let k=0;k<=count;k++){
      const run=lane.length*k/count;
      if(k===0||k===count){
        arc(run,r,11,0,tau,64,1);
        arc(run,r+10,38,0,tau,64,2);
        for(let s=0;s<12;s++){
          arc(run,r+37,22,s*tau/12,.39,5,3);
          arc(run,r+66,50,s*tau/12,.037,1,3);
        }
      }else{
        for(let s=0;s<4;s++)arc(run,r,10,tau*s/4-.23,.46,5,0);
      }
      if(k===count)continue;
      // Four beaded rails frame the sightline. Rail lighting travels towards
      // the selected terminus, reversing on the same physical lane.
      for(let s=0;s<4;s++){
        const a=tau*(s+.5)/4,b=a+.038,end=lane.length*(k+1)/count;
        strip([a,r,run,1],[b,r,run,1],[a,r,end,1],[b,r,end,1],4);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('mark',new T.Float32BufferAttribute(features,4));
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},choice:{value:0}},
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 mark;
      varying vec4 path;
      varying float metres;
      void main(){
        path=mark;
        metres=distance(position,cameraPosition);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec4 path;
      varying float metres;
      uniform float clock;
      uniform float choice;
      void main(){
        float selected=1.-step(.25,abs(abs(choice)-path.x));
        float d=sign(choice+1.e-5);
        float glow=1.-smoothstep(8500.,15400.,metres);
        float pulse=pow(fract(d*path.y/670.-clock*.72),5.);
        float focus=.28+.72*selected;
        vec3 cyan=vec3(.05,.9,1.),gold=vec3(1.,.53,.14);
        vec3 color=mix(vec3(.31,.57,1.),cyan,selected);
        if(path.w>3.5){
          focus*=.14+.81*pulse;
        }else if(path.w>2.5){
          color=mix(gold,vec3(.92,1.,1.),selected);
        }else if(path.w>1.5){
          focus*=.46;
        }else if(path.w>.5){
          color=mix(color,vec3(.92,1.,1.),.45);
        }else{
          focus*=.74+.26*pulse;
        }
        gl_FragColor=vec4(color,glow*focus*path.z);
      }
    `
  });
  material.forceSinglePass=true;
  return new T.Mesh(geometry,material);
}

// Batch the navigation beacons rather than keeping one sprite per mast.
function lamps(layout,glow){
  const points=[],colors=[];
  for(const box of layout.boxes){
    if(!['mast','reactor','fin'].includes(box.role))continue;
    const {min,max,role}=box;
    points.push((min[0]+max[0])/2,role==='mast'?max[1]:min[1],max[2]+1);
    colors.push(...(role==='reactor'?[.13,1,1]:[1,.34,.09]));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return new T.Points(geometry,new T.PointsMaterial({size:138,map:glow,vertexColors:true,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
}

export function networkView(scene,layout,glow,planet,enterprise){
  const group=new T.Group();
  const [west,east]=layout.stations;
  const accent=new T.Color(planet.cloud).convertLinearToSRGB();
  const cyan=new T.Color(.11,.91,1).lerp(accent,.31);
  const amber=new T.Color(1,.46,.06).lerp(accent,.18);
  const batches=[];
  function pack(id,pos,boxes,color,shader){
    const mesh=orbitalPanels(boxes,planet,color,shader);
    mesh.name=id;
    group.add(mesh);
    batches.push({mesh,center:new T.Vector3(...pos)});
  }
  pack(west.id,west.pos,fitOut(west.boxes,enterprise,west.id,true),cyan);
  pack(east.id,east.pos,fitOut(east.boxes,enterprise,east.id,true),amber);
  for(const s of layout.sites)pack(s.id,s.pos,layout.remnants.filter(b=>b.site===s.id),amber);
  for(let i=0;i<4;i++){
    const groupRocks=layout.rocks.slice(16*i,16*i+16);
    const centre=layout.field.pos.slice();
    centre[2]+=(i-1.5)*3864;
    pack('belt-'+i,centre,groupRocks.flatMap(r=>r.boxes),cyan,rockShader);
  }
  const lights=lamps(layout,glow),ribbons=projections(layout.lanes);
  group.add(lights,ribbons);
  scene.add(group);
  return {
    update(camera,time,g){
      const height=T.MathUtils.smoothstep(camera.position.y,10200,15900);
      group.visible=height>0;
      if(!group.visible)return;
      for(const {mesh,center} of batches){
        const d=center.distanceTo(camera.position);
        const fade=height*(1-T.MathUtils.smoothstep(d,12100,15600));
        mesh.visible=fade>0;
        mesh.material.uniforms.opacity.value=fade;
        mesh.material.uniforms.clock.value=time;
      }
      lights.material.opacity=height*(.76+.22*Math.sin(time*3.5));
      const u=ribbons.material.uniforms;
      u.clock.value=time;
      const {from,to}=g.lane??g.career;
      let choice=0,best=Infinity;
      for(const [i,l] of layout.lanes.entries()){
        if(l.to!==to&&l.from!==to)continue;
        const forward=l.to===to;
        const p=forward?l.start:l.end,a=camera.position;
        const dist=(forward?l.from:l.to)===from?0:Math.hypot(a.x-p[0],a.y-p[1],a.z-p[2]);
        if(dist<best){best=dist;choice=forward?i+1:-(i+1);}
      }
      u.choice.value=choice;
    },
    stats:()=>({visible:group.visible,solids:layout.boxes.length,rocks:layout.rocks.length,
      batches:group.visible?batches.filter(b=>b.mesh.visible).length:0,
      lights:lights.geometry.attributes.position.count,laneTriangles:ribbons.geometry.attributes.position.count/3}),
    dispose(){
      group.removeFromParent();
      for(const mesh of group.children){
        mesh.geometry.dispose();
        mesh.material.dispose();
        if(mesh.isInstancedMesh)mesh.dispose();
      }
      group.clear();
    }
  };
}
