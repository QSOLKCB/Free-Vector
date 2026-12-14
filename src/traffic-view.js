// Original local-space airframes. One shared set of indexed panels per family.
// -Z is the nose. Coordinates are hundredths of the contact radius.
import * as T from '../vendor/three/three.module.min.js';

const graphite=0x273145, edge=0x455268, joint=0x121628, glass=0x15617c;
const ice=0xcbdbe1, rust=0xc42831, gold=0xffb13d, violet=0x6040a3;
const rose=0xff364f, blue=0x30ecff, white=0xfff8ec;
const nose={scout:-66,interceptor:-94,heavy:-77,guardian:-55,escort:-84,cutters:-72,veil:-87};

function airframe(kind){
  const positions=[], colors=[], indices=[], jets=[], lamps=[];
  const paint=new T.Color();
  function plate(vertices,tint){
    const offset=positions.length/3;
    paint.setHex(tint);
    for(const [x,y,z] of vertices){
      positions.push(x,y,z);
      colors.push(paint.r,paint.g,paint.b);
    }
    for(let j=1;j<vertices.length-1;j++)indices.push(offset,offset+j,offset+j+1);
  }
  function shell(rings,tints){
    plate(rings[0],joint);
    for(let i=1;i<rings.length;i++){
      const a=rings[i-1], b=rings[i];
      for(let j=0;j<a.length;j++){
        const n=(j+1)%a.length;
        plate([a[j],a[n],b[n],b[j]],tints[i-1]);
      }
    }
    plate(rings.at(-1),joint);
  }

  // Each cross section gives z, half-width, half-height and optional elevation.
  function hull(x,sections,tints){
    const octagon=[[-.6,1],[.6,1],[1,.44],[1,-.47],[.59,-1],[-.59,-1],[-1,-.47],[-1,.44]];
    shell(sections.map(([z,w,h,y=0])=>octagon.map(([u,v])=>[x+u*w,y+v*h,z])),tints);
  }
  // Paired lifting surfaces follow their own leading, trailing and tip profiles.
  function wings(sections,tints){
    for(const s of [-1,1])shell(sections.map(([x,y,lead,tail,h])=>[
      [x*s,y,lead],[x*s,y+h,lead+(tail-lead)*.22],
      [x*s,y+h*.6,tail],[x*s,y-h*.6,tail],[x*s,y-h,lead+(tail-lead)*.22],
    ]),tints);
  }
  function fins(x,y,z,h,tilt,tint){
    for(const s of [-1,1])shell([[0,0,0,28],[.77,.77,16,31],[1,1,22,32]].map(([u,v,f,b])=>{
      const a=s*(x+tilt*u), k=y+h*v;
      return [[a-1,k,z+f],[a+1,k,z+f],[a+1,k,z+b],[a-1,k,z+b]];
    }),[tint,ice]);
  }
  function canopy(y,z,w,h,long){
    hull(0,[[z,w*.4,1,y],[z+long*.36,w,h,y],[z+long*.63,w,h,y],
      [z+long*.68,w*1.03,h*1.06,y],[z+long,w*.65,2,y]],[joint,glass,ice,graphite]);
  }
  function jet(x,y,z,r){
    hull(x,[[z-r*1.7,r*1.16,r,y],[z-r*.8,r*1.3,r*1.14,y],
      [z-r*.5,r*1.3,r*1.14,y],[z,r,r,y]],[joint,ice,edge]);
    jets.push([x,y,z,r]);
  }
  switch(kind){
    case 'escort': {
      // Union Skua. Forward-swept wingtips, blue spinal stripe and split
      // tail make the silhouette legible even when seen head-on.
      const cobalt=0x1676bb;
      hull(0,[[-84,2,2],[-62,8,6],[-32,15,11],[12,19,13],[44,15,10],[62,7,6]],
        [ice,cobalt,ice,graphite,cobalt]);
      wings([[9,0,-33,51,8],[29,1,-8,51,6],[43,2,-11,47,5],
        [69,7,-29,18,3],[73,8,-32,14,3],[85,12,-44,-7,1]],
        [cobalt,graphite,ice,cobalt,ice]);
      canopy(10,-51,11,10,51);
      fins(23,6,17,32,24,cobalt);
      for(const s of [-1,1]){
        hull(27*s,[[-32,5,5],[-18,9,9],[-14,11,10],[22,12,11],[45,9,9]],
          [joint,blue,ice,cobalt]);
        jet(s*27,0,56,9);
        lamps.push([s*83,12,-40,blue],[s*26,0,-33,blue]);
      }
      break;
    }
    case 'scout':
      // A short, upturned gull wing with a split rudder and one large engine.
      hull(0,[[-66,3,3],[-41,16,12],[-30,18,14],[-4,22,17],[40,14,12]],
        [graphite,gold,ice,graphite]);
      wings([[10,0,-45,36,9],[34,3,-24,24,7],[53,-6,-16,13,4],
        [59,-5,-9,15,4],[77,12,17,34,3],[83,21,22,40,1]],
        [rust,graphite,ice,rust,gold]);
      canopy(10,-40,12,11,42);
      fins(9,5,3,29,12,rust);
      jet(0,0,48,13);
      for(const s of [-1,1])lamps.push([s*81,18,27,rose]);
      break;
    case 'interceptor':
      // Long needle nose flanked by two recessed red intake pods.
      hull(0,[[-94,1,1],[-57,8,6],[-53,9,7],[-20,14,12],[14,17,14],[56,7,6]],
        [ice,rust,graphite,rust,joint]);
      wings([[6,-1,-42,42,7],[35,2,-23,47,6],[50,1,9,41,4],
        [62,0,28,53,3],[65,-1,31,55,3],[75,-4,49,60,1]],
        [graphite,edge,rust,ice,rust]);
      canopy(9,-47,9,10,45);
      fins(30,8,6,30,18,rust);
      for(const s of [-1,1]){
        hull(31*s,[[-53,2,2],[-16,9,8],[-6,12,11],[2,12,11],
          [30,13,12],[40,10,10]],[rust,joint,ice,graphite,rust]);
        jet(31*s,0,53,9);
        lamps.push([31*s,0,-54,rose],[s*72,-2,49,rose]);
      }
      break;
    case 'heavy':
      // Twin armoured shoulders, four stacked engine bells and a ventral keel.
      hull(0,[[-77,12,6],[-48,29,17],[-40,31,18],[-5,30,21],[46,27,19],[58,15,13]],
        [edge,rust,graphite,edge,joint]);
      hull(0,[[-50,7,6,-12],[-7,16,12,-18],[45,9,10,-15]],[rust,graphite]);
      wings([[14,0,-29,40,13],[49,4,-43,45,14],[70,4,-19,38,11],
        [76,4,-15,36,11],[89,1,-8,27,6]],[rust,graphite,ice,rust]);
      canopy(17,-52,16,10,48);
      fins(47,12,8,32,7,graphite);
      for(const s of [-1,1]){
        hull(47*s,[[-56,9,12],[-41,15,20],[-35,16,20],[-6,18,23],
          [7,18,23],[41,14,21]],[rust,gold,graphite,rust,edge]);
        for(const h of [-10,10])jet(47*s,h,56,9);
        lamps.push([47*s,0,-57,rose],[87*s,3,0,rose]);
      }
      break;
    case 'guardian':
      // A forked crescent, tall gold sail and metallic violet centre.
      hull(0,[[-55,4,5],[-22,23,19],[4,29,27],[32,24,22],[56,17,16]],
        [gold,violet,edge,violet]);
      wings([[12,2,-20,49,12],[38,8,-26,51,10],[51,9,-48,35,9],
        [58,7,-59,28,8],[67,3,-68,7,5],[72,0,-67,-46,2]],
        [graphite,violet,gold,violet,ice]);
      canopy(17,-34,14,17,43);
      fins(7,10,-14,55,15,gold);
      for(const s of [-1,1]){
        jet(16*s,0,57,11);
        lamps.push([s*67,2,-69,0xff64cc],[s*20,60,9,gold]);
      }
      break;
    case 'cutters': {
      // The Cutters fly a broad, rust-red hook with forward prongs.
      // A narrow centre spar leaves a window between the nose and tips.
      const orange=0xff652e;
      hull(0,[[-72,5,3],[-42,12,10],[-21,13,14],[25,17,10],[52,13,6]],
        [ice,orange,graphite,rust]);
      wings([[10,0,-16,43,7],[38,-5,2,51,5],[57,-8,-18,47,6],
        [72,0,-60,27,4],[77,4,-62,4,1]],[rust,joint,orange,ice]);
      canopy(9,-39,9,12,43);
      for(const s of [-1,1]){
        hull(s*54,[[-40,2,3,-4],[-14,7,9,-5],[32,9,11,-5],[50,6,7,-5]],
          [gold,graphite,rust]);
        jet(s*54,-5,62,9);
        lamps.push([s*76,3,-59,orange],[s*55,-4,-35,rose]);
      }
      fins(10,7,7,29,9,orange);
      jet(0,0,61,11);
      break;
    }
    case 'veil': {
      // Veil Jackal. Split dark sail, violet nacelles and luminous barb.
      const lilac=0xd33cf2;
      hull(0,[[-87,2,2],[-57,8,6],[-52,10,8],[-33,12,9],[18,18,14],[57,15,8]],
        [joint,lilac,violet,edge,joint]);
      canopy(10,-45,9,9,44);
      wings([[8,0,-35,39,6],[30,8,-18,50,7],[49,9,5,52,6],[53,9,11,51,4],
        [76,3,38,54,1]],[graphite,violet,lilac,joint]);
      fins(18,9,4,45,17,violet);
      for(const s of [-1,1]){
        hull(28*s,[[-40,2,3,5],[-10,9,10,6],[2,11,12,6],
          [35,10,10,6],[44,9,7,6]],[joint,lilac,graphite,violet]);
        jet(28*s,6,57,10);
        lamps.push([s*73,4,43,lilac],[s*28,6,-37,rose],[s*35,53,28,lilac]);
      }
      break;
    }
    case 'tug': {
      // Latch salvage tug. Gold fork, underslung coupler and paired winches.
      hull(0,[[-33,12,9],[-19,25,18],[19,25,22],[45,20,13]],
        [gold,edge,graphite]);
      canopy(19,-24,15,13,42);
      wings([[13,0,-18,37,15],[44,0,-16,33,10],[50,0,-12,29,8]],[ice,graphite]);
      for(const s of [-1,1]){
        hull(41*s,[[-70,9,9],[-62,12,12],[-52,8,9],[-22,8,9],
          [-18,13,14],[24,13,14],[35,11,12]],[gold,joint,gold,graphite,gold,edge]);
        hull(32*s,[[-69,7,5],[-56,7,5]],[joint]);
        jet(s*34,0,54,12);
        lamps.push([s*41,9,-67,gold],[s*53,2,-15,blue]);
      }
      hull(0,[[-12,12,9,-19],[3,12,9,-19],[9,7,5,-19]],[gold,joint]);
      break;
    }
    case 'survey': {
      // Outrigger observatory. Twin panel paddles surround an exposed dome.
      hull(0,[[-83,5,5],[-38,9,7],[-30,14,14],[4,17,15],[24,14,14],[60,11,9]],
        [ice,graphite,glass,ice,edge]);
      canopy(11,-30,11,12,39);
      wings([[10,0,-6,16,5],[38,0,-4,18,3],[40,0,-37,37,2],
        [56,0,-37,37,2],[60,0,-37,37,2],[76,0,-37,37,2],
        [78,0,-37,37,1]],[graphite,ice,glass,ice,glass,gold]);
      fins(7,6,4,26,0,ice);
      for(const s of [-1,1]){
        jet(10*s,0,69,8);
        lamps.push([s*77,0,-35,blue],[s*77,0,36,blue]);
      }
      break;
    }
    case 'cargo':
      // Civilian packet hauler. Raised bridge, three paired freight cassettes.
      hull(0,[[-88,15,8],[-72,23,18],[-50,25,18],[-43,25,18],
        [-40,18,13],[45,19,13],[49,31,19],[67,29,17]],
        [ice,0x168788,gold,joint,edge,gold,ice]);
      canopy(14,-80,17,12,34);
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const z=-40+i*28, tint=[0xe98732,0x2a9699,ice][i];
          hull(s*24,[[z,14,16],[z+2,15,17],[z+6,15,17],[z+22,15,17],
            [z+25,14,16]],[joint,graphite,tint,edge]);
        }
        jet(17*s,0,79,12);
        lamps.push([s*22,13,-71,blue],[s*38,4,-38,blue],[s*38,4,40,blue]);
      }
      break;
    default: throw new RangeError('Unknown traffic hull');
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return {geometry,jets,lamps};
}

// Traffic batches are created lazily, registered with the combat view
// and released by its normal disposer. Lights, trails and crowns share pools.
export function createTrafficView({batch,origin,part,strip,panel,flare,beam,shard,loop}){
  const models=new Map();
  const q=new T.Quaternion(), roll=new T.Quaternion(), course=new T.Matrix4();
  const zero=new T.Vector3(), up=new T.Vector3(0,1,0), axis=new T.Vector3(0,0,1);
  const velocity=new T.Vector3();
  function align(t,bank=0){
    velocity.fromArray(t.vel);
    q.setFromRotationMatrix(course.lookAt(zero,velocity,up));
    q.multiply(roll.setFromAxisAngle(axis,bank));
    origin(t.pos,q);
  }
  function ship(t,time,fx){
    const cargo=t.kind==='cargo';
    const civilian=t.service==='salvage'?'tug':
      t.service==='research'||t.service==='explorer'?'survey':'cargo';
    const kind=cargo?civilian:t.pirate??(t.faction==='faction:v1:union'?'escort':t.kind);
    if(!models.has(kind)){
      const model=airframe(kind);
      const material=new T.MeshPhongMaterial({
        vertexColors:true,side:T.DoubleSide,shininess:38,specular:0x394454
      });
      model.mesh=batch('Hull/'+kind,model.geometry,material,cargo?14:12);
      models.set(kind,model);
    }
    const {mesh,jets,lamps}=models.get(kind);
    const beat=time*1.5+t.radius;
    const bank=t.state==='evade'?.76:t.state==='pursuit'?.34:t.state==='attack'?.17:.07;
    align(t,cargo?0:bank*Math.sin(beat));
    const k=t.radius/100;
    part(mesh,t.hp<=t.maxHp/2?0xffac8f:0xffffff,0,0,0,k);
    const hot=kind==='tug'?gold:cargo||kind==='escort'?blue:
      kind==='guardian'||kind==='veil'?0xff6cf5:kind==='cutters'?0xff963d:rose;
    const pulse=1+.09*Math.sin(beat*18);
    for(const [x,y,z,r] of jets){
      const d=r*k, tail=k*z;
      const length=d*(1.6+Math.min(6,velocity.length()/44))*pulse;
      part(shard,white,k*x,k*y,tail,d*.76,d*.76,d*1.28);
      part(beam,hot,k*x,k*y,tail+length/2,d,d,length,Math.PI);
      if(fx)part(flare,hot,k*x,k*y,tail+d*.66,6*d*pulse,6*d*pulse,1);
    }
    for(const [x,y,z,col] of lamps){
      const d=k*(cargo?2.6:2);
      part(strip,col,k*x,k*y,k*z,d*1.6,d,d*1.85);
      if(fx)part(flare,col,k*x,k*y,k*z,d*13*pulse,d*13*pulse,1);
    }
    if(!cargo){
      const d=k*(t.state==='attack'?2.4:1.4);
      const z=k*nose[kind];
      part(strip,hot,0,0,z,5*k,k,k);
      if(fx)part(flare,hot,0,0,z-k,d*37,d*8,1);
    }
  }

  function incoming(s){
    align(s);
    const seeker=s.kind==='seeker', r=seeker?3.4:2.2;
    const c=s.ally?blue:seeker?0xff315e:0xff3522, len=seeker?69:44;
    part(beam,c,0,0,len/2,r*1.2,r*1.2,len,Math.PI);
    part(shard,white,0,0,0,r*.8,r*.8,3.9*r);
    part(flare,c,0,0,0,r*14,r*14,1);
    if(seeker)for(const s of [-1,1])
      part(beam,c,s*r*1.4,0,len*.41,r*.55,r*.55,len*.8,Math.PI);
  }

  function crown(t,time){
    origin(t.pos);
    const r=t.radius, c=t.state==='attack'?0xff3424:0xffb151;
    if(t.role==='sentry'){
      for(let i=0;i<2;i++){
        const d=r*(.71+i*.13);
        part(loop,i?c:edge,0,0,0,d,d,d,1.12,time*2+i*.44);
      }
      for(const s of [-1,1])part(strip,c,0,s*.62*r,0,.06*r,.54*r,.06*r);
    }else if(t.role==='silo'){
      for(let i=0;i<3;i++){
        const a=2*Math.PI*i/3, x=.62*r*Math.cos(a), z=.62*r*Math.sin(a);
        part(panel,graphite,x,0,z,r*.24,r*.88,r*.24,0,-a);
        part(strip,c,x,r*.46,z,r*.19,.052*r,r*.19,0,-a);
        part(loop,c,x,.31*r,z,.18*r,.18*r,.18*r,Math.PI/2);
      }
    }else{
      for(const s of [-1,1]){
        const x=s*.57*r;
        part(panel,edge,x,0,0,.27*r,.77*r,.31*r);
        part(panel,graphite,x,0,0,.29*r,.19*r,.89*r);
        part(strip,c,x,0,0,.14*r,.11*r,.96*r);
        part(strip,c,x,.4*r,0,.22*r,.04*r,.23*r);
      }
    }
  }
  return {ship,incoming,crown};
}
