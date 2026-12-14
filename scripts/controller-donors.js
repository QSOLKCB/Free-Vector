// SPDX-License-Identifier: Apache-2.0
// Synthetic probes on separately supplied, read-only checkouts.
import {strict as assert} from 'node:assert';
import {resolve} from 'node:path';
function checkout(path,commit){
  if(!path)throw Error('Supply VANILLAJS and OFFLINE-GAMES checkouts');
  const cwd=resolve(path);
  const git=(...args)=>{
    const p=Bun.spawnSync(['git','--no-replace-objects',...args],{cwd});
    assert.equal(p.exitCode,0);
    return p.stdout.toString().trim();
  };
  assert.equal(git('rev-parse','HEAD'),commit);
  assert.equal(git('status','--porcelain'),'');
  return cwd;
}
const vanilla=checkout(Bun.argv[2],'a44fba969df9af058d778e92fea87824ffb574f8');
const games=checkout(Bun.argv[3],'2ccc87108316327ff19b622d62952114d555aee7');
const {FlightGamepad,deadzone}=await import(resolve(vanilla,'modules/input/index.js'));
const {createGamepadMapper,defaultGamepadProfile,captureGamepadBinding}=await import(resolve(vanilla,'modules/gamepad/index.js'));
const {PilotGamepad}=await import(resolve(games,'VAGRANT_STARS/js/controller.js'));
const {CaptainGamepad}=await import(resolve(games,'IRONWAKE/js/controller.js'));
const make = (axes=[0,0,0,0],mapping='standard')=>({index:0,id:'fixture',mapping,connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes});
for(const C of [PilotGamepad,CaptainGamepad]) {
 const p = make(), c = new C();
 p.buttons[0].pressed = true;
 const edge = (mode='flight')=>c.sample([p],mode).pressed.has('use');
 assert.equal(edge(),false);
 p.buttons[0].pressed = false; assert.equal(edge(),false);
 p.buttons[0].pressed = true; assert.equal(edge(),true); assert.equal(edge(),false);
 assert.equal(edge('dock'),false); assert.equal(edge('dock'),false);
 p.buttons[0].pressed = false; assert.equal(edge('dock'),false);
 p.buttons[0].pressed = true; assert.equal(edge('dock'),true);
 const lever=make([0,0,0,1]), c2=new C();c2.sample([lever]);
 lever.buttons[0].pressed=true;assert.equal(c2.sample([lever]).pressed.has('use'),false);
 assert.equal(new C().sample([make([0,0],'')]).connected,false);
 console.log(C.name,'=> context reset and fresh press, no arming with uncentred lever, no raw device mapping');
}
const v=new FlightGamepad();
assert.equal(v.sample([make([0,0],'')]).connected,false);assert.equal(deadzone(Infinity),0);
const p=make([0,0,0,1]);v.sample([p]);p.buttons[9].pressed=true;assert.equal(v.sample([p]).pause,false);
console.log('FlightGamepad => no raw mapping or arming with uncentred lever');
const raw=make([.8,-.8],'');assert.deepEqual(captureGamepadBinding(raw,[0,0]),null);
raw.buttons[0].pressed=true;assert.deepEqual(captureGamepadBinding(raw,[0,0]),{kind:'button',index:0});
const profile=structuredClone(defaultGamepadProfile()),mapper=createGamepadMapper(profile);
profile.buttons.primary=3;assert.equal(mapper.read(raw).primary,true);assert.equal(mapper.read(raw).x,.8);
console.log('createGamepadMapper => raw pad, independent profile copy, ignores multiple excursions but gives a single button priority over simultaneous axis movement');
