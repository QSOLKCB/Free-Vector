// Pilot feedback uses the rendered camera and confirmed events. Union
// traffic must never enter the player's target or damage confirmation path.
import { expect, test } from 'bun:test'
import * as T from '../vendor/three/three.module.min.js'
import { createCombatView } from '../src/combat-view.js'
import { viewport, selectPoint, project } from '../src/chart.js'
import {
  incomingContact, combatNotice, hostile, objectivePriority, focusTarget
} from '../src/combat-instruments.js'

function fixture() {
  const ship=(id,kind,x,z,ally)=>({
    id,name:id,kind,ally,air:true,pos:[x,130,z],vel:[137,0,-71],
    faction:'faction:v1:'+(ally?'union':'dominion'),radius:32,
    hp:8,maxHp:8,shield:2,maxShield:2,
  })
  const enemy=ship('lead','interceptor',-200,-800,false)
  enemy.required=true
  const ally=ship('Skua','interceptor',100,-460,true)
  const cargo=ship('Courier','cargo',380,-900,true)
  const terrain={sweep:()=>null,knot:()=>40,height:()=>40}
  const combat={objects:[enemy],allies:[ally,cargo],incoming:[],pickups:[],focus:enemy.id}
  const game={
    pos:[0,130,0],speed:155,tick:5,shots:[],sites:[],terrain,combat,
    living:{mark:cargo.id},
  }
  return {enemy,ally,cargo,game,combat}
}

test('convoy guidance can select a live Union craft without changing focus',()=>{
  const {enemy,ally,cargo,game:g,combat}=fixture()
  const view=viewport(64000,0,0,2048)
  const mark=t=>selectPoint(g,view,...project(view,t.pos[0],t.pos[2]),10)
  expect(hostile(ally)).toBe(false)
  expect(hostile(enemy)).toBe(true)
  expect(mark(ally).object).toBe(ally.id)
  expect(mark(cargo).object).toBe(cargo.id)
  expect(objectivePriority(g)).toBe(cargo)
  expect(focusTarget(combat)).toBe(enemy)
  cargo.arrived=true
  expect(mark(cargo).object).toBeUndefined()
  expect(objectivePriority(g)).toBe(enemy)
  ally.hp=0
  expect(mark(ally).object).toBeUndefined()
  expect(combatNotice({type:'destroy',name:ally.name,ally:true,victim:true},1).message).toContain('LOST')
  const bolt={life:12,pos:[0,130,-95],vel:[0,0,101]}
  combat.incoming=[{...bolt,ally:true},{...bolt,target:cargo.id}]
  const read=()=>incomingContact(g,new T.Vector3(0,0,-1))
  expect(read()).toBeNull()
  combat.incoming.push({...bolt,target:'player',pos:[0,130,-280]})
  expect(read()).toBe(combat.incoming[2])
})

test('title traffic and battle use bounded batches, unobstructed projections and ephemeral wreckage',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,16/9,.45,18000)
  const view=createCombatView(scene,new T.Texture())
  const {enemy,ally,cargo,game}=fixture()
  const opts={effects:true}
  const draw=()=>{view.draw(game,camera,opts);return view.stats()}
  camera.position.fromArray(game.pos)
  camera.updateMatrixWorld()
  view.flyby(camera,opts,1)
  const ship=scene.getObjectByName('Hull/escort')
  expect(ship.count).toBe(3)
  const positions=new T.Vector3(),a=ship.geometry.attributes.position
  for(let i=0;i<a.count;i++){
    if(positions.fromBufferAttribute(a,i).length()>100)throw Error('Union fighter exceeds contact volume')
  }
  const first=ship.instanceMatrix.array.slice()
  const count=scene.getObjectByName('Combat').children.length
  for(let i=0;i<200;i++)view.flyby(camera,opts,i+2)
  expect(scene.getObjectByName('Combat').children.length).toBe(count)
  expect(ship.instanceMatrix.array).not.toEqual(first)
  view.reset()
  const state=JSON.stringify(game)
  expect(draw().inFrame).toEqual({union:1,dominion:1,cargo:1})
  expect(ship.count).toBe(1)
  expect(JSON.stringify(game)).toBe(state)
  game.terrain.sweep=(a,b)=>b===enemy.pos ? .5 : null
  ally.pos[2]=500
  expect(draw().inFrame).toEqual({union:0,dominion:0,cargo:1})
  cargo.arrived=true
  enemy.hp=0
  view.event({...enemy,type:'destroy',ground:40},game.tick)
  expect(draw().marks).toBe(0)
  game.tick+=720
  const fallen=draw()
  expect(fallen.marks).toBe(1)
  expect(fallen.instances.Panels).toBe(3)
  expect(fallen.instances.Smoke).toBeGreaterThan(0)
  expect(fallen.inFrame).toEqual({union:0,dominion:0,cargo:0})
  game.tick+=6000
  expect(draw().instances.Panels).toBe(0)
  view.dispose()
  expect(scene.children).toHaveLength(0)
})
