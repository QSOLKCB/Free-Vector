// SPDX-License-Identifier: Apache-2.0
import {createEnvironment} from './spectacle-environment.js';
import {createSpectacleFx} from './spectacle-fx.js';
import {deckLight,finishPass} from './spectacle-light.js';
import {createShipDetail} from './spectacle-ships.js';

// One presentation owner per rendered scene. Events are copied on the tick
// edge. Rendering can be skipped or repeated without changing the flight.
export function spectacleLayer(scene,renderer,glow,kind,key,fill){
  const light=deckLight(renderer,scene,key,fill,kind);
  const finish=finishPass(renderer);
  const ships=createShipDetail(scene,glow);
  const environment=createEnvironment(scene,glow);
  const fx=createSpectacleFx(scene,glow);
  let disposed=false;
  function event(e,tick,g,opts){fx.event(e,tick,g,kind,opts);}
  function draw(g,camera,opts,time,models,menu=false){
    if(disposed)return;
    light.draw(g,opts,models);
    ships.draw(menu?{menu:true}:g,camera,opts,kind,time,models);
    if(menu){
      environment.reset();
      fx.reset();
    }else{
      environment.draw(g,camera,opts,kind,time);
      fx.draw(g,camera,opts);
    }
    renderer.render(scene,camera);
    finish.draw(opts,light.stats().region);
  }
  function stats(){
    const post=finish.stats();
    return {calls:renderer.info.render.calls+post.baseCalls,
      triangles:renderer.info.render.triangles+post.baseTriangles,
      presentation:{post,lighting:light.stats(),ships:ships.stats(),environment:environment.stats(),fx:fx.stats()}};
  }
  function reset(){
    if(disposed)return;
    fx.reset();environment.reset();ships.reset();light.reset();finish.dispose();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    fx.dispose();environment.dispose();ships.dispose();light.dispose();finish.dispose();
  }
  return {draw,event,baseTint:light.baseTint,stats,reset,dispose};
}
