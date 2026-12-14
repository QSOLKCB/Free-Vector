// Seeded geography and seam receipt. Run with the declared Bun version.
import { Ray, Vector3 } from '../vendor/three/three.core.min.js'
import { createWorld, CELL, SIDE, CHUNK, chunkPositions } from '../src/terrain.js'
import { layout, CIRCUIT, RIFT } from '../src/atlas.js'

function check(ok, seed, reason) {
  if (!ok) throw new Error('Seed '+seed+' · '+reason)
}

// Independent oracle. Cast a 3-D ray through every triangle of both chunks.
// The physical water/lava plane is tested analytically at Y=0. This never
// evaluates the production barycentric height or grid walk to find contact.
export function rayTest(chunks,a,b) {
  const origin = new Vector3(...a), dir = new Vector3(...b).sub(origin)
  const length = dir.length(), ray = new Ray(origin,dir.normalize())
  const nw = new Vector3(), ne = new Vector3(), sw = new Vector3(), se = new Vector3()
  const hit = new Vector3(), row=(SIDE+1)*3
  let earliest = b[1]<=0 ? a[1]/(a[1]-b[1]) : Infinity
  for (const data of chunks) for (let z=0;z<SIDE;z++) for (let x=0;x<SIDE;x++) {
    const k=3*x+row*z
    nw.fromArray(data,k)
    ne.fromArray(data,k+3)
    sw.fromArray(data,k+row)
    se.fromArray(data,k+row+3)
    if (ray.intersectTriangle(nw,sw,ne,false,hit))
      earliest=Math.min(earliest,origin.distanceTo(hit)/length)
    if (ray.intersectTriangle(sw,se,ne,false,hit))
      earliest=Math.min(earliest,origin.distanceTo(hit)/length)
  }
  return earliest<=1 ? earliest : null
}

export function corpus() {
  const hash = new Bun.CryptoHasher('sha256')
  const report = {
    format:'free-vector.geography.v1', seedFirst:0, seedLast:999,
    widthsKm:[64,128], seeds:0, chunks:0, reversedOrderPairs:0, evictionsTested:0,
    seamVertices:0, traversals:0, crossedHits:0, hits:0, clear:0,
    courseQueries:0, sites:0, independentRayTolerance:1e-8,
  }
  for (let seed=report.seedFirst; seed<=report.seedLast; seed++) {
    const extent=seed%7<3?32000:64000
    const half=extent/CHUNK
    const world=createWorld(seed,extent), other=createWorld(seed,extent)
    const cx=(seed*29+7)%(half*2-1)-half, cz=(seed*31+19)%(half*2-1)-half
    // Adjacent X and Z seams. Generate each pair again in the reverse order.
    const dx=seed%2, dz=1-dx
    const here=chunkPositions(world,cx,cz)
    const next=chunkPositions(world,cx+dx,cz+dz)
    const reverse=chunkPositions(other,cx+dx,cz+dz)
    const back=chunkPositions(other,cx,cz)
    const same=(a,b)=>Buffer.from(a.buffer).equals(Buffer.from(b.buffer))
    check(same(here,back) && same(next,reverse),seed,'chunk order')
    report.chunks+=4
    report.reversedOrderPairs++
    for (let k=0;k<=SIDE;k++) {
      const edge=3*(k*dz+k*dx*(SIDE+1))
      const near=edge+3*SIDE*(dx+dz*(SIDE+1))
      for (let axis=0;axis<3;axis++)
        check(here[near+axis]===next[edge+axis],seed,'seam coordinate')
      report.seamVertices++
    }
    // Force exactly the same cache slot to serve unrelated geography.
    const alias=cx+(cx<0?32:-32)
    world.knot(alias*SIDE,cz*SIDE)
    check(world.stats().evicted>0 && same(here,chunkPositions(world,cx,cz)),seed,'eviction')
    report.chunks++
    report.evictionsTested++
    const offset=12+(seed*247)%(CHUNK-24)
    const sx=(cx+dx)*CHUNK+dz*offset, sz=(cz+dz)*CHUNK+dx*offset
    const sign=seed%4<2?-1:1
    const ax=sx-dx*sign*1.8, az=sz-dz*sign*1.8
    const altitude=world.height(ax,az)+(seed%3 ? .7 : 24)
    // One 620 m/s step has length 5 1/6 metres. The endpoints straddle
    // an actual tile boundary even when the crossing is blocked by relief.
    const a=[ax,altitude,az]
    const b=[sx+dx*sign*1.8,altitude-Math.sqrt((620/120)**2-3.6**2),sz+dz*sign*1.8]
    const ref=rayTest([here,next],a,b), result=world.sweep(a,b)
    check(ref===null ? result===null :
      result!==null && Math.abs(ref-result)<report.independentRayTolerance,seed,'sweep')
    if (result===null) report.clear++
    else {
      report.hits++
      if (result>.5) report.crossedHits++
    }
    report.traversals++
    // Exercise the actual compiled routes on both sides of each centreline.
    for (const course of [RIFT,CIRCUIT]) {
      for (let j=1;j<course.length;j++) {
        const [x,z]=course[j-1], [u,v]=course[j]
        const length=Math.hypot(u-x,v-z)
        for (let t=0;t<=16;t++) for (const d of [-190,0,190]) {
          const px=x+(u-x)*t/16+(z-v)*d/length, pz=z+(v-z)*t/16+(u-x)*d/length
          const h=world.height(px,pz)
          check(h<=(course===RIFT?103:580)+1e-8,seed,'course approach')
          report.courseQueries++
        }
      }
    }
    const sites=layout(seed,extent)
    check(JSON.stringify(sites)===JSON.stringify(layout(seed,extent)),seed,'atlas regeneration')
    check(new Set(sites.map(s=>s.id)).size===sites.length,seed,'duplicate site')
    for (const site of sites) {
      const {x,z,region}=site
      check(Math.max(Math.abs(x),Math.abs(z))<extent-900 && world.region(x,z)===region,seed,'site')
      report.sites++
    }
    hash.update(here).update(next).update(JSON.stringify(sites))
    report.seeds++
  }
  check(report.crossedHits>0 && report.clear>0, -1,'missing sweep classes')
  return {...report, chunkAndSiteSha256:hash.digest('hex'), status:'PASS'}
}

if (import.meta.main) console.log(JSON.stringify(corpus(),null,2))
