// Kestrel 07. Sections run from the nose (-Z) towards the exhausts (+Z).
// Batch all rigid panels by finish. No loaders or per-frame geometry churn.
import * as T from '../vendor/three/three.module.min.js';

const white = 0xf4f5ef, stone = 0xbcc7ce, edge = 0x77899b;
const graphite = 0x263440, black = 0x0d151e, silver = 0xd0d7da;
const cyan = 0x66faff;
const liveries = {
  kestrel: [0xff4815, 0xbd2e13, '07'],
  swift: [0x13dfed, 0x037bb8, '24'],
  atlas: [0xffb629, 0xba6b13, '40']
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
  const [blaze,deep,serial] = liveries[hull];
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
      c.fillText('FV   //',310,74);
      c.fillText(hull.toUpperCase(),310,119);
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
        pos.push(...points[j]);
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

  const haze = texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fff'); g.addColorStop(.15,'#9efaffcc');
    g.addColorStop(.34,'#29ddfe55'); g.addColorStop(1,'#198bff00');
    c.fillStyle=g; c.fillRect(0,0,128,128);
  });
  const plume = texture(512,64,c=>{
    for(let x=0;x<512;x++) {
      const f=x/512, w=31*(1-f)**.72;
      const g=c.createLinearGradient(0,32-w,0,32+w);
      g.addColorStop(0,'#128aff00'); g.addColorStop(.18,'#008cff8f');
      g.addColorStop(.5,'#ceffff'); g.addColorStop(.82,'#008cff8f');
      g.addColorStop(1,'#128aff00');
      c.fillStyle=g; c.globalAlpha=(1-f)**1.6; c.fillRect(x,0,1,64);
    }
  });
  const fire = new T.MeshBasicMaterial({map:plume,blending:T.AdditiveBlending,
    side:T.DoubleSide,transparent:true,depthWrite:false});
  const halo = new T.SpriteMaterial({map:haze,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false});
  const plane = new T.PlaneGeometry(1,1);
  plane.translate(.5,0,0);
  plane.rotateY(-Math.PI/2);

  for (const s of [-1,1]) {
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
    const spark=new T.Sprite(halo);
    spark.position.set(x,0,6.14);
    flares.push(spark);
    group.add(spark);
    const jet=new T.Group();
    for(let i=0;i<3;i++) {
      const ribbon=new T.Mesh(plane,fire);
      ribbon.rotation.z=Math.PI*i/3;
      jet.add(ribbon);
    }
    jet.position.set(x,0,5.94);
    jets.push(jet);
    group.add(jet);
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
  function update(time,boosting,speed,bloom) {
    for(let i=0;i<jets.length;i++) {
      const k=.98+.05*Math.sin(time*38+i*5);
      const length=(boosting?16:2+speed*.013)*k;
      jets[i].scale.set(1.31,1.31,length);
      flares[i].scale.setScalar((boosting?5.9:3.75)*k);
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
