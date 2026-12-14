// Bound an example traversal of both optional routes in every facility.
// The reference path supplies only mouse deltas. No pose writes or speed
// overrides. The manual controller remains responsible for actual motion.
import {Vector3,Quaternion} from '../vendor/three/three.core.min.js';
import {createGame,step,HZ} from '../src/sim.js';

const secondary={
  rift:['hub','depot','arena'],
  iron:['gate','lab','archive','arena'],
  ash:['hub','stack','flue','escape'],
  glass:['gate','mine','drift','hub'],
  verdant:['arena','cistern','weir','escape']
};
const spine=['approach','entry','gate','bend','hub','arena','escape','exit','outside'];
const upper=['hub','spur','shaft','secret','bypass','arena'];
const radius=110,speed=155,seed=49619;
const vector=a=>new Vector3(...a);
const splice=nodes=>[...spine.slice(0,spine.indexOf(nodes[0])),...nodes,...spine.slice(1+spine.indexOf(nodes.at(-1)))];

function rounded(points){
  let end=points[0];
  const segments=[];
  function straight(target){
    const start=end;
    segments.push({length:end.distanceTo(target),at:t=>start.clone().lerp(target,t)});
    end=target;
  }
  for(let i=1;i<points.length-1;i++){
    const centre=points[i];
    const u=centre.clone().sub(points[i-1]).normalize(),v=points[i+1].clone().sub(centre).normalize();
    const angle=u.angleTo(v);
    if(angle<1e-8)continue;
    const inset=radius*Math.tan(angle/2),entry=centre.clone().addScaledVector(u,-inset);
    if(entry.clone().sub(end).dot(u)<=0)throw Error('Turn does not fit');
    straight(entry);
    const normal=new Vector3().crossVectors(u,v).normalize();
    const arm=new Vector3().crossVectors(u,normal).multiplyScalar(radius);
    const origin=entry.clone().sub(arm);
    segments.push({length:angle*radius,at:t=>arm.clone().applyAxisAngle(normal,angle*t).add(origin)});
    end=centre.clone().addScaledVector(v,inset);
  }
  straight(points.at(-1));
  return segments;
}

export function traverse(start,branch){
  const g=createGame(seed,'underworld',{scenario:'free',assist:'manual',density:'peaceful',start,approach:true,
    atmosphere:{handling:'fv004'}});
  const facility=g.under.facilities[start];
  const route=splice(branch==='lift'?upper:secondary[start]);
  const segments=rounded(route.map(k=>vector(facility.nodes[k])));
  const portals=[],digest=new Bun.CryptoHasher('sha256');
  let i=0,distance=0,maxError=0,maxTurn=0;
  const mouse=n=>Math.round(n/.002)*.002;
  for(;;){
    distance+=speed/HZ;
    while(i<segments.length&&distance>segments[i].length)distance-=segments[i++].length;
    if(i===segments.length)break;
    const s=segments[i],goal=s.at(distance/s.length);
    const d=goal.clone().sub(vector(g.pos)).applyQuaternion(new Quaternion(...g.q).invert());
    const cmd={dx:mouse(Math.atan2(d.x,-d.z)),dy:mouse(Math.atan2(d.y,Math.hypot(d.x,d.z)))};
    step(g,cmd);
    const error=goal.distanceTo(vector(g.pos));
    if(!(g.status==='flying'&&error<.1&&Math.abs(g.speed-speed)<1e-6&&g.shield===100))
      throw Error(JSON.stringify({start,branch,tick:g.tick,status:g.status,speed:g.speed,shield:g.shield,goal,pos:g.pos,error}));
    maxTurn=Math.max(maxTurn,Math.hypot(cmd.dx,cmd.dy)*HZ);
    maxError=Math.max(maxError,error);
    if(g.under.cross)portals.push([g.tick,g.under.cross.key,g.under.cross.entering]);
    digest.update(JSON.stringify([cmd,g.pos,g.q]));
  }
  if(portals.length!==2||portals[0][1]!=='entry'||!portals[0][2]||
     portals[1][1]!=='exit'||portals[1][2]||g.under.inside)
    throw Error('Bad crossing sequence '+start+' '+branch);
  return {start,branch,route,ticks:g.tick,portals,maxTurn,maxError,traceSha256:digest.digest('hex')};
}
if(import.meta.main){
  const flights=Object.keys(secondary).flatMap(start=>['lift','local'].map(branch=>traverse(start,branch)));
  console.log(JSON.stringify({format:'free-vector.depth-turns.v1',runtime:Bun.version,seed,
    speed,radius,hz:HZ,flights,status:'PASS'},null,2));
}
