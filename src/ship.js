// SPDX-License-Identifier: Apache-2.0
// Kestrel 07 and the shipyard fleet. Sections run from the nose (-Z) towards the exhausts (+Z).
// Batch all rigid panels by finish. No loaders or per-frame geometry churn.
import { CAPTAIN_HULLS as FLEET } from './fleet.js';
import { FRAMES, hardpoints } from './fleet-geometry.js';
import * as T from '../vendor/three/three.module.min.js';

const white = 0xf4f5ef, stone = 0xbcc7ce, edge = 0x77899b;
const graphite = 0x263440, black = 0x0d151e, silver = 0xd0d7da;
const cyan = 0x66faff;
const liveries = {
  kestrel: [0xff4815, 0xbd2e13, '07'],
  swift: [0x13dfed, 0x037bb8, '24'],
  atlas: [0xffb629, 0xba6b13, '40', 0xffc560],
  peregrine:[0xff273b,0x661826,'09',0xff8761],
  nomad:[0x37e2b5,0x085351,'12',0x74ffdf],
  vindicator:[0xff9130,0x772b13,'62',0xffa24e],
  spectre:[0x9222df,0x35106f,'18',0xb46cff],
  leviathan:[0xffce38,0x934811,'76',0xff9d64],
  wraith:[0x10caff,0x00669b,'05',0x48dfff],
  starhawk:[0xfc2271,0x682746,'32',0xff6ba8],
  pathfinder:[0x35f4f9,0x067584,'48',0x5df6ff],
  corsair:[0xcfef2b,0x557413,'16',0xcaff58],
  titan:[0xfe6733,0x973922,'92',0xff9648],
  seeker:[0x17f3bf,0x066964,'03',0x49ffea],
  excavator:[0xffc219,0xba5912,'42',0x6bebff],
  mule:[0xff4825,0x662316,'66',0xffa63a],
  harvester:[0xcdfb42,0x618926,'84',0x90f9ff],
  sovereign:[0xfce482,0xad732d,'01',0xfff092]
};

function texture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createShip(hull='kestrel') {
  const [blaze,deep,serial,plasma=0xffffff] = liveries[hull];
  const frame=FRAMES[hull];
  const group = new T.Group(), panels = new Map(), flares = [], jets = [];
  // Engraved access plates, fasteners and service marks. Repeating the sheet in
  // hull space keeps even the tiny triangular cheeks on the same texel scale.
  const sheet = texture(512,512,c=>{
    c.fillStyle='#fdfdfd';
    c.fillRect(0,0,512,512);
    c.strokeStyle='#a8a8a8';
    c.lineWidth=2;
    for (const [x,y,w,h] of [[0,0,192,195],[192,0,320,195],[0,195,366,317],[366,195,146,317]]) {
      c.strokeRect(x,y,w,h);
      for (const a of [x+9,x+w-12]) for (const b of [y+10,y+h-13]) {
        c.fillStyle='#818181';
        c.fillRect(a,b,4,4);
      }
    }
    c.fillStyle='#eaeaea';
    c.fillRect(47,85,96,64);
    c.strokeRect(47,85,96,64);
    c.fillStyle='#626262';
    for (let i=0;i<4;i++) c.fillRect(60,96+10*i,61,5);
    c.fillRect(292,206,52,7);
    c.fillRect(292,218,28,4);
    c.strokeRect(406,266,52,123);
    c.fillRect(441,361,9,19);
    c.strokeRect(78,285,206,121);
    c.fillRect(85,315,6,15);
    c.fillRect(85,360,6,15);
  });
  sheet.wrapS=sheet.wrapT=T.RepeatWrapping;
  const alloy = new T.MeshPhongMaterial({vertexColors:true, side:T.DoubleSide,
    map:sheet, specular:0x434853, shininess:37});
  const light = new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide});
  const glass = new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader: `
      varying vec3 vN, vEye;
      void main() {
        vec4 pos = modelViewMatrix * vec4(position, 1.);
        vN = normalMatrix * normal;
        vEye = -pos.xyz;
        gl_Position = projectionMatrix * pos;
      }`,
    fragmentShader: `
      varying vec3 vN, vEye;
      void main() {
        vec3 n = normalize(vN), e = normalize(vEye);
        vec3 h = reflect(-e,n);
        float r = h.y, rim = max(0., 1. - abs(dot(n,e)));
        vec3 c = mix(vec3(.003,.009,.021),vec3(.014,.123,.211),smoothstep(.2,.95,r));
        float horizon = exp(-abs(r + .25*h.x - .53)*20.);
        c += vec3(.45,.74,.86) * (horizon + .6*pow(rim,3.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const decal = new T.MeshBasicMaterial({
    side:T.DoubleSide, alphaTest:0.3,
    map:texture(512,256,c=>{
      c.fillStyle='#111e28';
      c.font='italic 900 218px sans-serif';
      c.fillText(serial,8,196);
      c.fillRect(17,212,266,10);
      c.font='bold 31px monospace';
      c.fillText(FLEET[hull].maker.toUpperCase(),310,74,186);
      c.fillText(hull.toUpperCase(),310,119,186);
      for (let x=310; x<448; x+=13) c.fillRect(x,156,x%3===0?9:5,67);
    })
  });
  function face(col, points, finish=alloy) {
    if (!panels.has(finish)) panels.set(finish,{pos:[],rgb:[],uv:[]});
    const {pos,rgb,uv} = panels.get(finish), color = new T.Color(col);
    const coords = [[0,1],[1,1],[1,0],[0,0]];
    const normal = new T.Triangle(...points.slice(0,3).map(p=>new T.Vector3(...p)))
      .getNormal(new T.Vector3()).toArray().map(Math.abs);
    const axis=normal.indexOf(Math.max(...normal));
    for (let i=1; i<points.length-1; i++) {
      for (const j of [0,i,i+1]) {
        let [px,py,pz]=points[j];
        // Both variants retain the original family contact envelope.
        if(hull==='swift'&&Math.abs(px)>3.6){
          const u=Math.abs(px)-3.6;
          px=Math.sign(px)*(3.6+u*.75);
          py+=.03*u;
          pz-=.2*u;
        }
        if(hull==='atlas'&&py>1.3&&Math.abs(px)>1.5)py=1.3+(py-1.3)*.57;
        pos.push(px,py,pz);
        rgb.push(color.r,color.g,color.b);
        if (finish===decal) uv.push(...coords[j]);
        if (finish===alloy) {
          const [x,y,z]=points[j];
          uv.push((axis===0?y:Math.abs(x))*.24+.037,(axis===2?y:z)*.24+.117);
        }
      }
    }
  }
  // Cross sections [z, half width, upper y, lower y], with chamfered chines.
  function body(x, stations, colors, finish=alloy) {
    const rings=stations.map(([z,w,u,v])=>{
      const h=u-v;
      return [[-.58,u],[.58,u],[1,u-h*.29],[1,v+h*.32],
        [.64,v],[-.64,v],[-1,v+h*.32],[-1,u-h*.29]]
        .map(([r,y])=>[x+r*w,y,z]);
    });
    face(black,rings[0]);
    for (let k=1;k<rings.length;k++) {
      const a=rings[k-1],b=rings[k], col=colors[k-1];
      for (let j=0;j<8;j++) {
        const n=(j+1)%8;
        const tint=Array.isArray(col)?col[Math.min(j,8-j)]:col;
        face(tint,[a[j],a[n],b[n],b[j]],finish);
      }
    }
    face(black,rings.at(-1));
  }
  const pearl=[white,stone,graphite,edge,graphite], amber=[blaze,blaze,deep,deep,graphite];
  if(!frame){
    body(0,[[-8.35,.06,.02,-.09],[-7.7,.26,.18,-.22],[-7.42,.33,.23,-.26],
      [-4.4,.74,.5,-.57],[-2,1.13,.68,-.81],[.75,1.34,.91,-.9],
      [1.08,1.34,.89,-.9],[2.6,1.24,.78,-.78],[2.66,1.22,.76,-.78],
      [4.7,.72,.57,-.63],[5.65,.38,.14,-.31]],
      [graphite,blaze,pearl,pearl,pearl,amber,pearl,graphite,pearl,graphite]);
    body(0,[[-7.48,.075,.245,.1],[-4.1,.19,.543,.37],[-3.7,.16,.57,.4]],
      [blaze,blaze]);
    // Sill, faceted canopy, transverse brace and raised spine.
    body(0,[[-4.14,.18,.57,.4],[-2.55,.74,.92,.46],[-.62,.91,1.12,.48],
      [.69,.88,1.15,.5],[1.55,.68,.94,.5]], [black,graphite,graphite,black]);
    body(0,[[-3.91,.15,.615,.49],[-2.38,.68,1.29,.58],[-.82,.8,1.69,.68],
      [.02,.78,1.68,.78],[1.2,.65,1.13,.77]], [white,white,white,white],glass);
    body(0,[[-.03,.8,1.714,.78],[.07,.8,1.694,.78]],[graphite]);
    body(0,[[.49,.5,1.46,.93],[1.54,.68,1.28,.74],[3.2,.48,1,.56],
      [3.28,.46,.99,.55],[4.62,.28,.65,.31]],[pearl,amber,graphite,pearl]);
  }

  const blue=plasma===0xffffff;
  const haze = texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fff'); g.addColorStop(.15,blue?'#9efaffcc':'#ffffffcc');
    g.addColorStop(.34,blue?'#29ddfe55':'#fffbf955'); g.addColorStop(1,blue?'#198bff00':'#ffffff00');
    c.fillStyle=g; c.fillRect(0,0,128,128);
  });
  const plume = texture(512,64,c=>{
    for(let x=0;x<512;x++) {
      const f=x/512, w=31*(1-f)**.72;
      const g=c.createLinearGradient(0,32-w,0,32+w);
      g.addColorStop(0,blue?'#128aff00':'#ffffff00'); g.addColorStop(.18,blue?'#008cff8f':'#fffbee8f');
      g.addColorStop(.5,blue?'#ceffff':'#ffffff'); g.addColorStop(.82,blue?'#008cff8f':'#fffbee8f');
      g.addColorStop(1,blue?'#128aff00':'#ffffff00');
      c.fillStyle=g; c.globalAlpha=(1-f)**1.6; c.fillRect(x,0,1,64);
    }
  });
  const fire = new T.MeshBasicMaterial({map:plume,color:plasma,blending:T.AdditiveBlending,
    side:T.DoubleSide,transparent:true,depthWrite:false});
  const halo = new T.SpriteMaterial({map:haze,color:plasma,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false});
  const plane = new T.PlaneGeometry(1,1);
  plane.translate(.5,0,0);
  plane.rotateY(-Math.PI/2);

  function engine(x,z,r){
    const spark=new T.Sprite(halo);
    spark.position.set(x,0,z+.2);
    flares.push(spark);
    group.add(spark);
    const jet=new T.Group();
    for(let i=0;i<3;i++) {
      const ribbon=new T.Mesh(plane,fire);
      ribbon.rotation.z=Math.PI*i/3;
      jet.add(ribbon);
    }
    jet.position.set(x,0,z);
    jets.push({jet,r});
    group.add(jet);
  }
  if(frame)fleetPanels(hull,frame,{face,body,light,glass,decal,engine},blaze,deep,plasma);
  else for (const s of [-1,1]) {
    const x=1.97*s;
    body(.72*s,[[2.18,.23,.85,.48],[2.36,.31,.89,.43],[4.24,.25,.72,.31],
      [4.41,.19,.56,.26]],[edge,black,graphite]);
    for(let i=0;i<7;i++) {
      const z=2.42+i*.254, h=.9-(z-2.36)*.09;
      face(i===6?cyan:edge,[[.56*s,h,z],[.88*s,h,z],[.86*s,h+.026,z+.122],
        [.58*s,h+.026,z+.122]],i===6?light:alloy);
    }
    // Wing skins follow a single dihedral plane. Layered inlays share its slope.
    function skin(col, coords, lift=0, finish=alloy) {
      face(col,coords.map(([r,z])=>[s*r,.47-.118*r+lift,z]),finish);
    }
    function wing(coords) {
      skin(stone,coords);
      skin(graphite,coords,-.22);
      for(let j=0;j<coords.length;j++) {
        const [r,z]=coords[j], [u,v]=coords[(j+1)%coords.length];
        const a=.47-.118*r, b=.47-.118*u;
        face(j===0?white:graphite,[[s*r,a,z],[s*u,b,v],[s*u,b-.22,v],[s*r,a-.22,z]]);
      }
    }
    wing([[.79,-4.7],[3.39,-1.3],[3.27,.4],[.79,-.78]]);
    skin(white,[[1,-4.35],[2.79,-2.02],[2.54,-.43],[1,-.99]],.014);
    skin(blaze,[[2.84,-1.98],[3.39,-1.3],[3.27,.4],[2.77,.16]],.014);
    wing([[1.22,-2.14],[7.28,4.03],[7.28,5.33],[4.2,4.08],[3.97,4.84],[1.22,3.72]]);
    skin(graphite,[[1.24,-2.08],[7.26,4.09],[7.26,5.32],[2.09,3.24]],.012);
    skin(white,[[2.24,-.97],[7.2,4.12],[7.2,5.03],[2.23,3.03]],.024);
    skin(blaze,[[5.34,2.15],[7.24,4.09],[7.24,5.19],[5.34,4.39]],.034);
    skin(black,[[5.13,1.95],[5.22,2.04],[5.22,4.33],[5.13,4.29]],.035);
    skin(white,[[6.52,3.45],[6.64,3.55],[6.64,4.88],[6.52,4.82]],.045);
    skin(edge,[[2.71,3.58],[4.06,4.09],[3.89,4.66],[2.71,4.16]],.013);
    for(let i=0;i<3;i++) {
      const r=3.27+.16*i;
      skin(black,[[r,3.87],[r+.085,3.9],[r+.02,4.26],[r-.065,4.23]],.025);
    }
    const l=s>0?3.16:4.94, r=s>0?4.94:3.16;
    skin(white,[[l,1.99],[r,1.99],[r,2.89],[l,2.89]],.055,decal);
    skin(0x6af5ff,[[7.22,4.15],[7.3,4.15],[7.3,4.99],[7.22,4.99]],.065,light);
    // Outboard booster nacelle with recessed intake and grilles.
    body(x,[[-2.96,.32,.18,-.16],[-2.33,.55,.48,-.51],[-1.39,.78,.72,-.73],
      [-1.31,.79,.73,-.75],[-.94,.84,.82,-.79],[.68,.93,.91,-.9],
      [.73,.94,.92,-.9],[2.31,1.01,.96,-.98],[3.93,.96,.89,-.93],
      [4.08,.95,.87,-.92],[4.76,.88,.76,-.83],[5.11,.8,.71,-.71]],
      [amber,graphite,edge,amber,pearl,graphite,pearl,pearl,black,amber,graphite]);
    // A raised heat exchanger in the upper shoulder of each pod.
    body(x,[[.98,.29,.94,.79],[1.33,.34,1.05,.83],[3.3,.32,.98,.8],
      [3.76,.24,.902,.8]],[edge,graphite,stone]);
    for(let i=0;i<9;i++) {
      const z=1.38+i*.212, h=1.067-i*.0075;
      face(i>=7?cyan:edge,[[x-.165,h,z],[x+.165,h,z],[x+.165,h+.039,z+.087],
        [x-.165,h+.039,z+.087]],i>=7?light:alloy);
    }
    for(let i=0;i<6;i++) {
      const z=-2.27+i*.143, h=.506+i*.036;
      face(i===1?cyan:edge,[[x-.35,h,z],[x+.35,h,z],[x+.35,h+.019,z+.067],[x-.35,h+.019,z+.067]],i===1?light:alloy);
    }
    // Canted fins, dark leading edges and high-visibility tips.
    function fin(col,coords,offset) {
      face(col,coords.map(([z,y])=>[s*(1.97+.52*y+offset),y,z]));
    }
    const tail=[[.77,.59],[4.05,3],[4.79,3],[4.37,.58]];
    for(const d of [-1,1]) {
      fin(graphite,tail,.065*d);
      fin(white,[[1.36,.83],[4.12,2.91],[4.69,2.91],[4.31,.78]],.076*d);
      fin(blaze,[[2.88,1.99],[4.08,2.96],[4.73,2.96],[4.57,1.99]],.086*d);
      fin(black,[[2.67,1.81],[4.54,1.81],[4.55,1.91],[2.79,1.91]],.09*d);
      fin(graphite,[[2.6,1.2],[2.91,1.57],[3.43,1.57],[3.15,1.2]],.09*d);
      fin(blaze,[[3.26,1.2],[3.55,1.57],[3.77,1.57],[3.5,1.2]],.09*d);
    }
    for(let i=0;i<4;i++) {
      const [z,y]=tail[i], [u,v]=tail[(i+1)%4];
      face(edge,[[x+s*.52*y-.065,y,z],[x+s*.52*y+.065,y,z],
        [x+s*.52*v+.065,v,u],[x+s*.52*v-.065,v,u]]);
    }
    // Exhaust bell. Rings share edges and need no separate draw calls.
    function arc(z,r,i) {
      const a=i*Math.PI/8;
      return [x+Math.sin(a)*r,Math.cos(a)*r,z];
    }
    function belt(z,r,end,size,col,finish) {
      for(let i=0;i<16;i++) face(col || (i%2?edge:graphite),
        [arc(z,r,i),arc(z,r,i+1),arc(end,size,i+1),arc(end,size,i)],finish);
    }
    belt(4.89,.73,5.28,.81,black);
    belt(5.28,.81,5.42,.81,cyan,light);
    belt(5.42,.81,5.93,.71,null);
    belt(5.93,.71,5.97,.62,silver);
    belt(5.97,.62,5.68,.54,black);
    belt(5.68,.54,5.69,.4,0x20dfff,light);
    belt(5.69,.4,5.71,0,0xe5ffff,light);
    if(hull==='atlas'){
      // Lockable dorsal luggage and a blunt leading-edge spar.
      body(x,[[-2.74,.46,.69,-.58],[-1.75,.79,1.08,-.89],[2.4,.83,1.11,-.89],
        [3.04,.63,1.08,-.85]],[amber,pearl,amber]);
      for(const z of [-1.5,-.6,.3,1.2,2.1]){
        body(x,[[z,.8,1.137,.74],[z+.09,.8,1.137,.74]],[graphite]);
      }
      wing([[1,-4.11],[2.85,-2],[3.42,-1.15],[3.42,-.52],[1.1,-3.7]]);
    }
    engine(x,5.94,1);
  }
  // The original family retains the built-in pod and nose ports. The
  // additional Swift and Atlas mounts sit on shallow ventral adapters.
  if(hull==='swift'||hull==='atlas'){
    for(const [x,y,z] of hardpoints(hull).slice(2))if(x!==0){
      body(x,[[z,.08,y+.06,y-.06],[z+.24,.11,y+.11,y-.065],
        [z+.96,.13,y+.22,y-.055]],[edge,graphite]);
      face(cyan,[[x-.04,y-.03,z-.004],[x+.04,y-.03,z-.004],
        [x+.04,y+.03,z-.004],[x-.04,y+.03,z-.004]],light);
    }
  }
  for(const [mat,{pos,rgb,uv}] of panels) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    if(uv.length) geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);
    mesh.castShadow=mat===alloy;
    group.add(mesh);
  }
  panels.clear();
  function update(time,boosting,speed,bloom,integrity=1) {
    // Damage belongs to this model only. The tint clears on a repaired launch.
    const heat=1-Math.min(1,Math.max(0,integrity));
    alloy.color.setRGB(1-.38*heat,1-.67*heat,1-.72*heat);
    alloy.emissive.setRGB(.14*heat**2,.012*heat**2,0);
    const flicker=1-heat*(.38+.35*Math.sin(time*48));
    for(let i=0;i<jets.length;i++) {
      const k=.98+.05*Math.sin(time*38+i*5);
      const length=(boosting?16:2+speed*.013)*k;
      const {jet,r}=jets[i];
      jet.scale.set(r*1.31,r*1.31,length*r*flicker);
      flares[i].scale.setScalar((boosting?5.9:3.75)*k*r*flicker);
      flares[i].visible=!!bloom;
    }
  }
  update(0,false,120,true);
  return {group,update,dispose() {
    for(const child of group.children) if(child.isMesh) child.geometry.dispose();
    plane.dispose();
    for(const mat of [alloy,glass,light,decal,fire,halo]) {
      mat.map?.dispose();
      mat.dispose();
    }
    group.removeFromParent();
    group.clear();
  }};
}

// The same component stations feed both the shipyard stand and the in-flight
// airframe. Decorations are additional faces within the declared envelopes.
function fleetPanels(id,h,{face,body,light,glass,decal,engine},blaze,deep,plasma){
  const armour={wraith:0x33455b,leviathan:0xadb5b2,vindicator:0x697786,
    starhawk:0x8995ae,pathfinder:0xffeecc,corsair:0x4c5862,titan:0x9cabb7,
    seeker:0xc9ddeb,excavator:0x4d5c68,mule:0xa7a893,harvester:0x384558,
    sovereign:0x434356,nomad:0xfff2e0}[id]??white;
  const skin=[armour,armour,edge,graphite,graphite],rim=[blaze,blaze,deep,graphite,black];
  body(0,h.body,h.body.slice(1).map((_,i)=>i===0?rim:skin));
  const [start,end,width,top]=h.cabin;
  const station=(t,w,r)=>[start+(end-start)*t,width*w,top*r,.07];
  body(0,[station(0,.24,.39),station(.32,1,.82),station(.77,1,.88),station(1,.5,.55)],[graphite,black,skin]);
  body(0,[station(.05,.23,.44),station(.36,.86,.99),station(.65,.93,1),station(.96,.57,.69)],
    [white,white,white],glass);
  body(0,[station(.65,.98,1.02),station(.68,.98,1.01)],[rim]);
  if(h.crates){
    // Top loading rail between both banks of cargo pods.
    for(let i=0;i<9;i++) {
      const a=-4+i*1.19, y=1.27+i*.01;
      body(0,[[a,.88,y+.035,y-.14],[a+.21,.88,y+.2,y-.12],[a+.88,.85,y+.092,y-.12]],
        [graphite,i%3===2?rim:skin]);
    }
  }
  if(h.tower){
    const [a,b]=h.tower;
    body(0,[[a,1.25,1.68,1],[a+.5,1.39,2.62,1],[b-1,1.38,2.62,1],[b,1.2,1.68,1]],[rim,skin,graphite]);
    for(let j=0;j<9;j++){
      const z=a+.83+j*.38;
      face(j===0?plasma:black,[[-.68,2.63,z],[.68,2.63,z],[.68,2.63,z+.12],[-.68,2.63,z+.12]],light);
    }
  }
  for(const [x,y,z] of hardpoints(id)){
    body(x,[[z,.11,y+.11,y-.14],[z+.35,.11,y+.11,y-.14],[z+.42,.17,y+.37,y-.15],
      [z+1.52,.16,y+.46,y-.12]],[silver,blaze,graphite]);
    face(plasma,[[x-.07,y-.05,z-.006],[x+.07,y-.05,z-.006],[x+.07,y+.05,z-.006],[x-.07,y+.05,z-.006]],light);
  }

  for(const sign of [-1,1]){
    for(const wing of h.wings)for(let j=1;j<wing.length;j++){
      const a=wing[j-1],b=wing[j];
      // Interpolate leading to trailing edge on each rib and bridge ribs.
      function strip(color,a0,a1,b0=a0,b1=a1,lift=0,finish,under=false){
        const p=(r,t)=>[sign*r[0],r[under?4:3]+lift,r[1]+(r[2]-r[1])*t];
        face(color,[p(a,a0),p(b,b0),p(b,b1),p(a,a1)],finish);
      }
      strip(armour,0,1);
      strip(graphite,0,1,0,1,0,undefined,true);
      strip(blaze,.027,.145,.027,.245,.016);
      strip(black,.17,.205,.269,.32,.016);
      strip(deep,.79,.975,.79,.975,.016);
      strip(plasma,.81,.835,.81,.835,.027,light);
      for(const i of [1,2]){
        face(i===1?edge:graphite,[[sign*a[0],a[3],a[i]],[sign*b[0],b[3],b[i]],
          [sign*b[0],b[4],b[i]],[sign*a[0],a[4],a[i]]]);
      }
      if(j===wing.length-1)face(blaze,[[sign*b[0],b[3],b[1]],[sign*b[0],b[3],b[2]],
        [sign*b[0],b[4],b[2]],[sign*b[0],b[4],b[1]]]);
    }
    if(h.cutter){
      // Paired optical heads with recessed lenses and ribbed ceramic jackets.
      const [offset,z,Z,r]=h.cutter,x=sign*offset;
      const ring=(t,w)=>[z+t*(Z-z),r*w,r*w,-r*w];
      body(x,[ring(0,.87),ring(.08,1),ring(.26,.93),ring(.32,.87),ring(.85,.87),ring(1,.65)],
        [edge,rim,black,skin,graphite]);
      for(let i=0;i<6;i++){
        const t=.33+i*.078;
        body(x,[ring(t,.94),ring(t+.04,.94)],[i%2?black:blaze]);
      }
      for(let i=0;i<8;i++){
        const point=(j,v)=>[x+r*v*Math.cos(j*Math.PI/4),r*v*Math.sin(j*Math.PI/4),z-.005];
        face(plasma,[point(i,.6),point(i+1,.6),point(i+1,.41),point(i,.41)],light);
        face(cyan,[point(i,.23),point(i+1,.23),[x,0,z-.005]],light);
      }
    }
    if(h.fin){
      const [x,z,Z,height,cant]=h.fin;
      const pt=(t,u,shift)=>[sign*(x+cant*u+shift),.29+(height-.29)*u,z+(Z-z)*t];
      const polygon=(points,d)=>points.map(([t,u])=>pt(t,u,d));
      const shape=[[0,0],[.63,1],[1,1],[.87,0]];
      for(const d of [-.09,.09]){
        face(armour,polygon(shape,d));
        face(blaze,polygon([[.48,.75],[.63,1],[1,1],[.967,.75]],d*1.1));
        face(graphite,polygon([[.43,.67],[.456,.71],[.96,.71],[.95,.67]],d*1.1));
      }
      shape.forEach((p,i)=>{
        const line=[p,shape[(i+1)%4]];
        face(graphite,[...polygon(line,-.09),...polygon(line.reverse(),.09)]);
      });
    }
    if(h.crates)for(const [z,Z] of h.crates){
      const x=sign*3.42;
      body(x,[[z,1.28,1.18,-1.12],[z+.23,1.63,1.57,-1.4],[Z-.23,1.63,1.57,-1.4],[Z,1.28,1.18,-1.12]],
        [graphite,rim,graphite]);
      for(let i=0;i<6;i++){
        const p=z+.43+i*.55;
        body(x,[[p,1.64,1.66,-1.44],[p+.12,1.64,1.66,-1.44]],[i%5?deep:graphite]);
      }
    }
    for(const [centre,z,Z,r] of h.engines){
      const x=sign*centre;
      const length=Z-z;
      const ring=(t,w)=>[z+length*t,r*w,r*w,-r*w];
      body(x,[ring(0,.48),ring(.07,.73),ring(.12,.75),ring(.22,.88),ring(.24,.9),
        ring(.34,.92),ring(.41,.91),ring(.74,1),ring(.78,1),ring(.84,.88),ring(.85,.74)],
        [graphite,rim,skin,black,rim,graphite,skin,rim,graphite,black]);
      // The intake stays clear of the pylon and lights the forward arc.
      for(let j=-1;j<=1;j++){
        const y=.2*r*j,w=(j===0?.395:.28)*r;
        face(j===0?plasma:edge,[[x-w,y,z-.004],[x+w,y,z-.004],
          [x+w,y+.078*r,z-.004],[x-w,y+.078*r,z-.004]],j===0?light:undefined);
      }
      // Recessed intake vanes and a service stripe on the shoulder.
      for(let j=0;j<6;j++){
        const A=z+length*(.17+j*.025),B=A+length*.014;
        face(j===5?plasma:graphite,[[x-.26*r,.93*r,A],[x+.26*r,.93*r,A],
          [x+.26*r,.965*r,B],[x-.26*r,.965*r,B]],j===5?light:undefined);
      }
      body(x,[[z+length*.46,.48*r,.91*r,.53*r],[z+length*.52,.56*r,1.04*r,.53*r],
        [z+length*.71,.56*r,1.1*r,.53*r]],[skin,skin]);
      if(r>.6){
        const a=z+length*.522,b=z+length*.70,u=.312*r;
        face(white,[[x-u,1.052*r,a],[x+u,1.052*r,a],[x+u,1.11*r,b],[x-u,1.11*r,b]],decal);
      }
      // Tapered alloy collars and stepped luminous exhaust nozzle.
      const point=(t,f,i)=>[x+r*f*Math.sin(i*Math.PI/8),r*f*Math.cos(i*Math.PI/8),z+length*t];
      function band(t,f,T,F,color,finish){
        for(let j=0;j<16;j++){
          const points=[point(t,f,j),point(t,f,j+1),point(T,F,j+1)];
          if(F>0)points.push(point(T,F,j));
          face(color??(j%2?edge:graphite),points,finish);
        }
      }
      band(.81,.75,.87,.87,black);
      band(.87,.87,.905,.88,plasma,light);
      band(.905,.88,.99,.79);
      band(.99,.79,1,.715,silver);
      band(1,.715,.976,.64,black);
      band(.976,.64,.965,.35,plasma,light);
      band(.965,.35,.97,0,white,light);
      engine(x,Z-.05,r);
    }
  }
}
