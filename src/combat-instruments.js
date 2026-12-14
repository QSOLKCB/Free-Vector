// Display data is derived on demand. No weapon state or counters live in the HUD.
import { ARSENAL, loadedProfile } from './armoury.js';
import { obstacle } from './expedition.js';
import { nextObjective } from './sorties.js';

export const contactColor = '#ff876a', pickupColor = '#86ffc1';
export const hostileColor = '#ff577f', civilianColor = '#90baff';
export const hostile=t=>!!(t&&!t.ally&&(t.role||t.air&&t.kind!=='cargo'));

// Story and escort legs can designate a friendly contact. A marker is not
// a weapons lock. On departure fall back to the remaining mission targets.
export function onStation(g,t){
  if(!t.hp)return false;
  // The freighter waits at the buoy if the pilot still owes escort time.
  return t.kind!=='cargo'||!t.arrived||g.living?.phase==='escort'&&t.id===g.living.cargo;
}

export function objectivePriority(g){
  const id=g.living?.mark;
  if(id?.pos&&(!('hp' in id)||onStation(g,id)))return id;
  if(id){
    const matches=t=>t.id===id&&onStation(g,t);
    const t=g.combat.allies.find(matches)??g.combat.objects.find(matches);
    if(t)return t;
  }
  return nextObjective(g);
}

// Only an advisory bearing. Never substitute a route node for the actual
// target used by the weapons, objective settlement or the waypoint store.
export function depthMarker(g,objective){
  const u=g.under,final=g.waypoint||objective;
  if(!u?.guide)return final;
  const f=u.facilities[u.near];
  if(g.waypoint&&(u.scenario!=='free'||g.waypoint.facility!==f.id))return final;
  if(final?.hp&&obstacle(g,g.pos,final.pos)===null)return final;
  const node=u.guide,pos=f.nodes[node];
  if(final&&!final.hp&&node===u.goal&&
      Math.hypot(...final.pos.map((v,i)=>v-pos[i]))<240)return final;
  return {name:f.rooms[node].name,pos,node,facility:f.id};
}

export function affiliation(t){
  const faction=t.faction?.split(':').at(-1)||'unknown';
  return (faction+' / '+(t.role||t.kind)).toUpperCase();
}

// A proximity warning, not an impact prediction. Show the closest live
// projectile closing relative to the Kestrel. Ignore a flyby once receding.
export function incomingContact(g,forward){
  let nearest=null,min=Infinity;
  for(const shot of g.combat.incoming||[]){
    if(!(shot.life>0)||shot.ally||shot.target&&shot.target!=='player')continue;
    const dx=g.pos[0]-shot.pos[0],dy=g.pos[1]-shot.pos[1],dz=g.pos[2]-shot.pos[2];
    const d=dx*dx+dy*dy+dz*dz;
    if(d>=min)continue;
    const [vx,vy,vz]=shot.vel;
    const closing=dx*(vx-g.speed*forward.x)+dy*(vy-g.speed*forward.y)+dz*(vz-g.speed*forward.z);
    if(closing>0){nearest=shot;min=d;}
  }
  return nearest;
}

// Both displays use shape as well as colour. The triangle indicates
// affiliation, independent of an aircraft's direction or altitude.
export function trafficGlyph(path,x,y,r,hostile) {
  const outline=hostile
    ?[x-r,y-r*.75,x+r,y-r*.75,x,y+r,x-r,y-r*.75]
    :[x-r,y-r,x+r,y-r,x+r,y+r,x-r,y+r,x-r,y-r];
  path(outline,'#041622',3);
  path(outline,hostile?hostileColor:civilianColor,1,true);
}
const pickupTints = {
  ammo:'#ffcc66', weapon:'#bcff64', shield:'#83f6ff',
  fuel:'#ffa558', guard:'#98c9ff', power:'#e0afff',
};

export function pickupLabel(p) {
  const name = ARSENAL[p.weapon]?.name;
  if (p.kind === 'weapon' && name) return name;
  if (p.kind === 'ammo' && name) return name + ' ammo';
  return p.name || p.kind;
}

export function weaponSlot(combat,id) {
  const spec=loadedProfile(combat,id);
  const ammo=id===1?'∞':String(combat.ammo[id]);
  return {
    name:spec.name.toUpperCase(), ammo, id,
    tint:'#'+spec.color.toString(16).padStart(6,'0'),
    empty:id!==1&&!combat.ammo[id],
  };
}

// One bounded notification per category prevents discovery text and gate
// confirmations from replacing the collection notice on the same tick.
export function combatNotice(e,tick) {
  switch(e.type) {
    case 'pickup':
      return {tick,message:'+  '+(e.name||pickupLabel(e)).toUpperCase(),color:pickupTints[e.kind]||pickupColor};
    case 'destroy':
      if(e.victim)return {tick,message:'LOST   '+e.name.toUpperCase(),color:hostileColor};
      if(e.ally)return {tick,message:'UNION DOWNED   '+e.name.toUpperCase(),color:civilianColor};
      return {tick,message:'DOWN   '+e.name.toUpperCase(),color:contactColor};
    default:
      return null;
  }
}

export function focusTarget(combat) {
  if(combat?.focus==null) return null;
  return combat.objects.find(t=>t.id===combat.focus&&t.hp>0)??null;
}

// The last percent belongs exclusively to a confirmed lock.
export function lockReadout(combat) {
  if(!focusTarget(combat)) return 'NO LOCK';
  return combat.lock>=1?'LOCKED':'LOCK '+Math.floor(combat.lock*100)+'%';
}
