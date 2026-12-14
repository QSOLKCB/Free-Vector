// Optional steering input only. Manual flight and pilot commands win.
// Use an edge-local lookahead instead of steering at a remote endpoint.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {path} from './depths.js';
import {obstacle} from './expedition.js';

const clamp=(x,m)=>Math.max(-m,Math.min(m,x));
export function updateGuide(g){
  const u=g.under,f=u.facilities[u.near];
  const pin=u.scenario==='free'&&g.waypoint?.facility===f.id?g.waypoint.node:null;
  const goal=pin??(u.region===u.near?u.goal:null);
  u.guide=null;
  if(goal&&Object.hasOwn(f.nodes,goal)){
    const route=path(f,u.node,goal);
    u.guide=route[1]??goal;
    if(u.node===goal&&Math.hypot(...g.pos.map((v,i)=>v-f.nodes[goal][i]))<120)u.guide=null;
  }
}

export function assistFlight(g,input){
  const u=g.under;
  if(u.assist==='manual'||input.dx||input.dy||input.yaw||input.pitch||input.roll)return input;
  const f=u.facilities[u.near],guided=u.assist==='guided';
  if(!u.inside&&f.portals.every(p=>Math.hypot(...p.pos.map((v,i)=>v-g.pos[i]))>1700))return input;
  if(!u.guide&&['arena','secret'].includes(u.node))return input;
  const q=new Quaternion().fromArray(g.q),pos=new Vector3(...g.pos);
  const nose=new Vector3(0,0,-1).applyQuaternion(q);
  const look=Math.max(160,g.speed*.78);
  let best=Infinity,aim;
  for(const [a,b] of f.edges){
    const start=new Vector3(...f.nodes[a]),end=new Vector3(...f.nodes[b]);
    const axis=end.clone().sub(start),length=axis.length();
    if(!length)continue;
    axis.divideScalar(length);
    const signed=nose.dot(axis);
    if(Math.abs(signed)<.46)continue;
    const towards=signed>0?b:a;
    const along=pos.clone().sub(start).dot(axis);
    const d=signed>0?length-along:along;
    if(d<20)continue;
    const nearest=start.clone().addScaledVector(axis,Math.max(0,Math.min(length,along)));
    const distance=pos.distanceTo(nearest);
    if(distance>400)continue;
    const score=distance+120*(1-Math.abs(signed))-(u.guide===towards?90:0);
    if(score>=best)continue;
    const p=start.addScaledVector(axis,along+Math.sign(signed)*Math.min(look,d));
    if(obstacle(g,g.pos,p.toArray(),12)!==null)continue;
    best=score;
    aim=p;
  }
  if(!aim)return input;
  const local=aim.sub(pos).applyQuaternion(q.invert());
  if(local.z>=-5)return input;
  const max=(guided?1.05:.4)/120,gain=(guided?3.7:1.65)/120;
  return {...input,dx:clamp(Math.atan2(local.x,-local.z)*gain,max),
    dy:clamp(Math.atan2(local.y,Math.hypot(local.x,local.z))*gain,max)};
}
