// Hold a single keyboard command against the stock simulator in clear air.
// Inject a qualifying initial speed and hold propulsion without changing steering.
import {createGame,step} from '../src/sim.js'
import {REFERENCE} from '../src/lab.js'
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js'
const samples=[]
for(const speed of [65,155,330,620,800]){
  for(const axis of ['yaw','pitch']){
    const g=createGame(49619,'free',{atmosphere:{handling:speed===800?'classic-v1':'fv004',departure:'upper'}})
    g.speed=speed
    const launch=g.pos.slice()
    let d=0
    while(g.status==='flying'&&g.tick<360){
      // Reset the speed for the steering measurement as the boost curve
      // cannot sustain maximum speed at 7,600 metres.
      g.speed=speed
      const desired=speed<=330?(speed-65)/265:1
      g.throttle=desired
      step(g,{[axis]:1,boost:speed>330})
      d+=g.speed/120
      const n=new Vector3(0,0,-1).applyQuaternion(new Quaternion().fromArray(g.q))
      if(n.z>=0)break
    }
    if(g.status!=='flying')throw Error(g.reason)
    samples.push({speed,axis,ticks:g.tick,travel:+d.toFixed(1),forward:+(launch[2]-g.pos[2]).toFixed(1),lateral:+(g.pos[axis==='pitch'?1:0]-launch[axis==='pitch'?1:0]).toFixed(1),steadyRadius:+(speed/REFERENCE[axis+'Rate']).toFixed(1)})
  }
}
console.log(JSON.stringify({runtime:Bun.version,description:'Instrumented FV-004B steering fixture. Start at datum speed every tick to isolate handling. At 800 m/s the existing upper air controller brakes by 235/120 per tick. Other speeds are physically sustained. First tick reaching at least 90 degrees.',samples},null,2))
