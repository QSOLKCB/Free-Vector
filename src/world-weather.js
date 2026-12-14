// SPDX-License-Identifier: Apache-2.0
// Brimstone only. Sample the flight centre each 120 Hz tick, independently
// of mesh LOD. Molten rock shares the same y=0 datum as the collision floor.
export const LAVA_CLEARANCE=85;
const pulseTicks=120;

export function weatherTick(g){
  if(g.worldId!=='brimstone')return false;
  const [x,y,z]=g.pos;
  const leg=g.career,c=g.combat;
  const hot=!g.under?.inside&&y<=260&&g.terrain.height(x,z)===0;
  const exposed=hot&&y<LAVA_CLEARANCE;
  if(hot&&!leg.thermal&&g.tick>=(leg.nextHeatChime??0)){
    g.events.push({type:'warning'});
    leg.nextHeatChime=g.tick+2*pulseTicks;
  }
  leg.thermal=exposed?'Thermal exposure · climb':hot?'Lava · keep above '+LAVA_CLEARANCE+' m':'';
  leg.heatTicks=exposed?(leg.heatTicks??0)+1:0;
  // A short crossing is free. Climb or bank over solid land to cool down.
  if(leg.heatTicks<pulseTicks)return false;
  leg.heatTicks=0;
  if(g.tick<c.guardUntil)return false;
  const loss=8;
  c.hull=Math.max(0,c.hull-Math.max(0,loss-g.shield)*(g.fit?.armor??1));
  g.shield=Math.max(0,g.shield-loss);
  g.events.push({type:'impact',pos:g.pos.slice(),source:'brimstone/lava'});
  return c.hull===0;
}
