import { expect, test } from 'bun:test'
import { prepare } from '../src/expedition.js'
import { freight } from '../src/freight.js'
import { boxSweep } from '../src/hull.js'
import { createGame, step } from '../src/sim.js'

test('traffic appears before the first frame and remains trackable outside the combat roster',()=>{
  for (const density of ['frontier','hostile','warzone']) {
    const g=createGame(49619,'free',{density})
    const cargo=g.combat.freighters[0]
    expect(cargo.kind).toBe('cargo')
    g.waypoint={object:cargo.id,pos:cargo.pos.slice()}
    for(let tick=0;tick<120;tick++)step(g)
    const contact=g.combat.freighters.find(t=>t.id===cargo.id)
    expect(contact.pos).not.toEqual(cargo.pos)
    expect(g.waypoint.pos).toEqual(contact.pos)
    expect(g.combat.objects.some(t=>t.id===cargo.id)).toBe(false)
    expect(g.combat.focus).not.toBe(cargo.id)
  }
  expect(freight(createGame(49619,'free'))).toEqual([])
  expect(freight(createGame(49619,'lab',{density:'hostile'}))).toEqual([])
})

function departure(seed=49619,start='rift',extent=64000) {
  const game={mode:'free',seed,tick:0,pos:[0,215,3100],combat:{density:'frontier'}}
  prepare(game,extent,start)
  return game
}

test('Union has observable departures in five regions and remains independent of combat',()=>{
  for (const start of ['rift','iron','ash','glass','verdant']) {
    const g=departure(49619,start), [x,,z]=g.pos
    const initial=freight(g)
    expect(initial.some(t=>t.pos[2]<z && Math.hypot(t.pos[0]-x,t.pos[2]-z)<2500)).toBe(true)
    const quiet={...g,combat:{density:'peaceful'}}
    expect(freight(quiet)).toEqual([])
    g.sites=g.sites.filter(s=>['settlement','pad'].includes(s.kind))
    g.boxes=[]
    g.tick=9843
    const later=freight(g)
    g.tick=0
    expect(freight(g)).toEqual(initial)
    // Skip all intervening ticks, including a visit outside the network.
    const replay=departure(49619,start)
    expect(freight({...replay,pos:[-58000,800,-58000]})).toEqual([])
    replay.tick=9843
    expect(freight(replay)).toEqual(later)
  }
})

test('cargo routes retain stable identities without any terrain lookups after dispatch',()=>{
  const g=departure(27,'iron',32000)
  let calls=0
  const {height,mapHeight}=g.terrain
  g.terrain={...g.terrain,
    height(...args){calls++;return height(...args)},
    mapHeight(...args){calls++;return mapHeight(...args)}
  }
  const initial=freight(g), built=calls
  expect(built).toBeGreaterThan(0)
  for(let i=0;i<3000;i++){
    g.tick=i*113
    const ships=freight(g)
    if(ships.length>6 || new Set(ships.map(t=>t.id)).size!==ships.length)
      throw Error('Duplicate or excessive cargo traffic')
    for(const t of ships){
      if(Math.hypot(...t.pos.map((v,k)=>v-g.pos[k]))>7200)throw Error('Out of bounds')
    }
  }
  expect(calls).toBe(built)
  expect(freight(departure(27,'iron',32000))).toEqual(initial)
  expect(freight(departure(28,'iron',32000))).not.toEqual(initial)
})

test('civilian clearance envelopes enclose every physical site part',()=>{
  for(const seed of [0,27,49619,0xffffffff]){
    const g=departure(seed), byId=new Map(g.sites.map(s=>[s.id,s]))
    for(const {site,min,max} of g.boxes){
      const s=byId.get(site)
      if(min[0]<s.x-430||max[0]>s.x+430||min[2]<s.z-270||max[2]>s.z+270||max[1]>s.ground+476)
        throw Error('Expanded structure envelope '+site)
    }
    expect(g.boxes.length).toBeGreaterThan(1000)
  }
})

test('follow complete routes through joins and wraps, checking clearance, derivative and destinations',()=>{
  const g=departure(49619,'iron')
  const stops=new Map(g.sites.filter(s=>['pad','settlement'].includes(s.kind)).map(s=>['site:v1:'+s.id,s]))
  for(const name of ['Meridian 01','Traverse 05','Relay 01']){
    const sample=tick=>{
      g.tick=tick
      const ship=freight(g).find(s=>s.name===name)
      if(!ship)throw Error('Lost '+name+' at tick '+tick)
      return ship
    }
    g.pos=name==='Traverse 05'?[0,215,3100]:[12500,900,-17000]
    const initial=sample(0), visited=new Set(), regions=new Set()
    let last=initial, wrapped=false
    for(let tick=60;tick<=120*1400;tick+=60){
      g.pos=last.pos
      const ship=sample(tick), {pos,vel,radius,originId,destinationId}=ship
      const from=stops.get(originId), to=stops.get(destinationId)
      if(ship.id!==initial.id || ship.faction!=='faction:v1:union'||ship.kind!=='cargo'||
          from===to||from?.name!==ship.from||to?.name!==ship.to) throw Error('Bad identity')
      if(last.originId!==originId && Math.hypot(pos[0]-from.x,pos[2]-from.z)>165)
        throw Error('Remote handover '+ship.name)
      visited.add(originId)
      regions.add(g.terrain.region(pos[0],pos[2]))
      const before=sample(tick-1),after=sample(tick+1)
      if(!vel.every((v,i)=>Math.abs((after.pos[i]-before.pos[i])*60-v)<.5)||
         !(Math.hypot(...vel)>0&&Math.hypot(...vel)<180))throw Error('Velocity mismatch')
      if(boxSweep(g.boxes,last.pos,pos,radius)!==null)throw Error('Structure on route')
      // Independent side and centre sweeps along half-second chords.
      for(const [x,z] of [[0,0],[0,radius],[0,-radius],[radius,0],[-radius,0]]){
        const offset=p=>[p[0]+x,p[1],p[2]+z]
        if(g.terrain.sweep(offset(last.pos),offset(pos),radius)!==null)throw Error('Unsafe terrain')
      }
      if(pos.every((v,i)=>v===initial.pos[i])){
        expect(ship).toEqual(initial)
        wrapped=true
        break
      }
      last=ship
    }
    expect(wrapped).toBe(true)
    expect(visited.size).toBe(name==='Relay 01'?3:2)
    if(name==='Traverse 05')expect(regions.size).toBe(5)
  }
},15000)
