// SPDX-License-Identifier: Apache-2.0
import {deckLight,finishPass} from './spectacle-light.js';
import {createShipDetail} from './spectacle-ships.js';

// One presentation owner per rendered scene. Events are copied on the tick
// edge. Rendering can be skipped or repeated without changing the flight.
export function spectacleLayer(scene,renderer,glow,kind,key,fill){
  const light=deckLight(renderer,scene,key,fill,kind);
  const finish=finishPass(renderer);
  const ships=createShipDetail(scene,glow);
  let disposed=false;
  function draw(g,camera,opts,time,models,menu=false){
    if(disposed)return;
    light.draw(g,opts,models);
    ships.draw(menu?{menu:true}:g,camera,opts,kind,time,models);
    renderer.render(scene,camera);
    finish.draw(opts,light.stats().region);
  }
  function stats(){
    const post=finish.stats();
    return {calls:renderer.info.render.calls+post.baseCalls,
      triangles:renderer.info.render.triangles+post.baseTriangles,
      presentation:{post,lighting:light.stats(),ships:ships.stats()}};
  }
  function reset(){
    if(disposed)return;
    ships.reset();light.reset();finish.dispose();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    ships.dispose();light.dispose();finish.dispose();
  }
  return {draw,stats,reset,dispose};
}
