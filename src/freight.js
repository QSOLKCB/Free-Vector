// The timetable is evaluated at the flight tick. Culling never starts,
// advances or suspends a service. Metres, seconds, +X east, +Z south.
import { CELL } from './terrain.js'
import { layout } from './atlas.js'
import { ORBIT_FLOOR } from './orbit.js'

const games = new WeakMap(), worlds = new WeakMap()
const RADIUS = 50, RANGE = 7200, HZ = 120, STRIDE = 260
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const blend = (a,b,t) => a+(b-a)*t

// Each quadratic span lies in the convex hull of two midpoints and b.
// Bound every intersected terrain triangle by all four enclosing cell knots.
// The 10 m reserve also keeps the sphere strictly off the sea plane.
function ceiling(terrain,sites,a,b,c) {
  const left = b.x + .5*Math.min(0,a.x-b.x,c.x-b.x) - RADIUS
  const right = b.x + .5*Math.max(0,a.x-b.x,c.x-b.x) + RADIUS
  const north = b.z + .5*Math.min(0,a.z-b.z,c.z-b.z) - RADIUS
  const south = b.z + .5*Math.max(0,a.z-b.z,c.z-b.z) + RADIUS
  let h = 0
  for (let j=Math.floor(north/CELL); j<=Math.ceil(south/CELL); j++)
    for (let i=Math.floor(left/CELL); i<=Math.ceil(right/CELL); i++)
      h = Math.max(h,terrain.mapHeight(i*CELL,j*CELL))
  for (const s of sites) {
    if (s.x+430<left || s.x-430>right || s.z+270<north || s.z-270>south) continue
    // Original site envelopes include every intact structure even after
    // a player clears its physical boxes. See tests/freight.test.js.
    h = Math.max(h, s.top)
  }
  return h+RADIUS+10
}

function line(terrain,sites,name,stops,seconds,lift) {
  const points = [], offsets = []
  let from = stops[0], to
  for (let i=0; i<stops.length; i++) {
    const a=stops[i], b=stops[(i+1)%stops.length]
    if (a.id) {
      from=a
      to=stops.slice(i+1).find(s=>s.id) ?? stops[0]
    }
    if (a.dispatch) offsets.push(points.length)
    const count=Math.max(1,Math.round(distance(a,b)/STRIDE))
    for (let k=0; k<count; k++) points.push({
      x:blend(a.x,b.x,k/count), z:blend(a.z,b.z,k/count), y:0, from, to
    })
  }
  const n=points.length
  for (let i=0; i<n; i++) {
    const a=points[(i+n-1)%n], b=points[i], c=points[(i+1)%n]
    const y=ceiling(terrain,sites,a,b,c)+lift
    for (const p of [a,b,c]) p.y=Math.max(p.y,y)
  }
  // Limit the grade by raising lower controls only. Two laps carry each
  // constraint across the wrap, in both directions.
  for (const sign of [1,-1]) for (let k=0; k<2*n; k++) {
    const i=(n+sign*(k%n))%n, a=points[i], b=points[(i+n+sign)%n]
    b.y=Math.max(b.y,a.y-.40*distance(a,b))
  }
  const span=seconds*HZ
  return {name,points,span,period:n*span,departures:offsets.map((index,i)=>({
    id:'ship:v1:union/'+name+'/'+(i+1), name:name+' '+String(i+1).padStart(2,'0'),
    phase:span*index+((terrain.seed^Math.imul(i+5,16777619))>>>0)%span
  }))}
}

function network(terrain) {
  const sites=layout(terrain.seed,terrain.extent,terrain.worldId)
  // Bounds of the permanent map catalogue. Its sites all have level centres.
  for (const s of sites) s.top=terrain.height(s.x,s.z)+476
  if(terrain.worldId&&terrain.worldId!=='cinder'){
    // Local commerce runs between the actual service platforms. Traffic
    // follows both directions independently of the aggregate stock ledger.
    const ports=sites.slice(0,3).map(s=>({...s,dispatch:true}))
    const name=terrain.worldId+'-'
    return [line(terrain,sites,name+'Line',ports,2,180),
      line(terrain,sites,name+'Express',ports.slice().reverse(),1.5,420)]
  }
  const find=id=>sites.find(s=>s.id===id)
  const pad=find('pad'), town=find('outpost')
  const via=(x,z,dispatch=true)=>({x,z,dispatch})
  const service=(...args)=>line(terrain,sites,...args)
  const lines=[
    service('Meridian',[
      pad,via(13380,-11400),via(12700,-14300,false),town,
      via(14440,-16300),via(14640,-11900)
    ],3,80),
    // Air mail between Meridian and Courier Deck passes
    // over the Ashlands, Great Rift, Verdant Basin and Glass Desert.
    service('Traverse',[
      town,via(-1100,-16500),via(-13600,-14300),via(-13400,-10700),
      via(-3200,-7900),via(165,-5100,false),via(165,1510),via(165,3150,false),
      via(-6750,9200),via(-13700,14350),via(-1500,15100),via(14360,15500),
      via(14900,2100),pad
    ],2,220)
  ]
  const east=sites.filter(s=>s.kind==='settlement' && s.x>20500 && s.z>-27000)
    .sort((a,b)=>distance(pad,a)-distance(pad,b))[0]
  if (east) lines.push(service('Relay',[
    {...town,dispatch:true},{...east,dispatch:true},pad
  ], 2.5,360))
  return lines
}

// Evaluate position and its analytic first derivative on a closed uniform
// quadratic B-spline. Position and velocity match across every join.
function sample(route,ship,tick,eye) {
  const {points,period,span}=route, n=points.length
  const time=(tick%period+ship.phase)%period, i=Math.floor(time/span)
  const a=points[(i+n-1)%n], b=points[i], c=points[(i+1)%n]
  const u=time%span/span, p=.5*(1-u)**2, q=.5*u*u
  const x=b.x+p*(a.x-b.x)+q*(c.x-b.x)
  const z=b.z+p*(a.z-b.z)+q*(c.z-b.z)
  if (Math.abs(x-eye[0])>RANGE || Math.abs(z-eye[2])>RANGE) return
  const y=b.y+p*(a.y-b.y)+q*(c.y-b.y)
  if ((x-eye[0])**2+(y-eye[1])**2+(z-eye[2])**2 > RANGE**2) return
  const velocity=axis=>blend(b[axis]-a[axis],c[axis]-b[axis],u)*HZ/span
  const {from,to}=u<.5?a:b
  return {air:true,kind:'cargo',id:ship.id,name:ship.name,faction:'faction:v1:union',
    radius:RADIUS,pos:[x,y,z],vel:[velocity('x'),velocity('y'),velocity('z')],
    from:from.name,to:to.name,originId:'site:v1:'+from.id,destinationId:'site:v1:'+to.id}
}

export function freight(g) {
  if (!g.combat) return []
  if (g.combat.density==='peaceful') {
    // Peaceful crews follow the same clock without combat or loot.
    return g.network && g.pos[1]>=ORBIT_FLOOR ? orbitalFreight(g).slice(0,6) : []
  }
  let lines=games.get(g)
  if (!lines) {
    lines=worlds.get(g.terrain) ?? network(g.terrain)
    worlds.set(g.terrain,lines)
    games.set(g,lines)
  }
  const traffic=[]
  for (const route of lines) for (const ship of route.departures) {
    const cargo=sample(route,ship,g.tick,g.pos)
    if (cargo) traffic.push(cargo)
  }
  if (traffic.length<=6) return traffic
  const range=t=>(g.pos[0]-t.pos[0])**2+(g.pos[1]-t.pos[1])**2+(g.pos[2]-t.pos[2])**2
  return traffic.sort((a,b)=>range(a)-range(b)).slice(0,6)
}

// Orbital traffic has a six-direction timetable, separate from paid freight.
// The epoch and serial identify one departure even when the player doubles
// back. One berth handoff at either end leaves the player aperture clear.
const services=[
  ['Longspur Bulk','hauler'],['Wayfarer','explorer'],['Mica Survey','research'],
  ['Latch Salvage','salvage'],['Union Packet','shuttle'],['Foundry Lift','hauler']
];
const interval=32*HZ, slots=6, cruise=200;
const schedules=new WeakMap();
function servicesFor(g){
  const rows=[];
  for(const lane of g.network.lanes)for(const reverse of [false,true]){
    const n=lane.normal.map(v=>reverse?-v:v);
    const h=Math.hypot(n[0],n[2]);
    // Starboard offset and an underpass below passenger traffic. Extend
    // from the lane rings to approach buoys 600 m short of station axes.
    const shift=[-120*n[2]/h,-320,120*n[0]/h];
    const move=(p,d)=>p.map((v,i)=>v+shift[i]+n[i]*d);
    const origin=move(reverse?lane.end:lane.start,-1900);
    const destination=move(reverse?lane.start:lane.end,1900);
    const from=reverse?lane.to:lane.from,to=reverse?lane.from:lane.to;
    const dock=id=>id==='orbit'?g.orbit.station:g.network.stations.find(s=>s.id===id);
    const index=rows.length;
    const phase=(Math.imul(g.seed+17*index,2654435761)>>>0)%interval;
    rows.push({index,origin,destination,phase,vel:n.map(x=>x*cruise),
      duration:(lane.length+3800)*HZ/cruise,from:dock(from),to:dock(to)});
  }
  schedules.set(g.network,rows);
  return rows;
}

// At 200 m/s the longest leg takes under 168 s, so a slot repeats
// only after its previous occupant's 192 s window is closed.
export function orbitalFreight(g){
  const nearby=[];
  const rows=schedules.get(g.network)??servicesFor(g);
  for(const lane of rows){
    const time=g.tick+lane.phase+interval*slots;
    const latest=Math.floor(time/interval);
    for(let serial=latest;serial>latest-slots;serial--){
      const age=time-serial*interval;
      if(age>=lane.duration)break;
      const a=lane.origin,v=lane.vel,p=g.pos;
      const x=a[0]+v[0]*age/HZ, y=a[1]+v[1]*age/HZ, z=a[2]+v[2]*age/HZ;
      const square=(x-p[0])**2+(y-p[1])**2+(z-p[2])**2;
      if(square>RANGE*RANGE)continue;
      const pos=[x,y,z],d=Math.sqrt(square);
      const [label,service]=services[(serial+lane.index+g.seed)%services.length];
      const slot=lane.index*slots+serial%slots;
      const id=['packet:v1',g.seed,g.worldId,g.captain.rev,lane.index,serial].join('/');
      nearby.push({id,pos,d,service,slot,serial,kind:'cargo',air:true,radius:RADIUS,
        faction:'faction:v1:union',name:label+' '+String(slot+1).padStart(2,'0'),
        from:lane.from.name,to:lane.to.name,originId:lane.from.id,destinationId:lane.to.id,
        speed:cruise,vel:lane.vel.slice(),destination:lane.destination.slice()});
    }
  }
  return nearby.sort((a,b)=>a.d-b.d);
}
