// SPDX-License-Identifier: Apache-2.0
// Remote work orders advance on the port clock. Show each local consignment
// on one inbound trip, never dispatch or consume goods from a display tick.
import {ALL_PORTS,NETWORK_PORTS} from './orbital-economy.js';

export function industrialTraffic(g){
  if(!g.prospect)return [];
  const rows=[];
  for(const [i,site] of g.prospect.sites.entries()){
    if(!site.remaining||i%3!==0)continue;
    // Survey tenders fly along the exposed normal, clear of the target.
    const phase=g.tick/360+i,range=136+62*Math.cos(phase);
    const pos=site.pos.map((v,k)=>v+site.normal[k]*range+(k===2?58:0));
    rows.push({id:'tender/'+site.id,role:'assay',pos,target:site.pos,phase});
  }
  for(const [i,shipment] of g.captain.industry.transit.entries()){
    const {id,from,to,good,qty}=shipment,a=ALL_PORTS[from],b=ALL_PORTS[to];
    if(a.world!==g.captain.world)continue;
    const orbit=Object.hasOwn(NETWORK_PORTS,from);
    const offset=orbit?[0,-230-i*42,520]:[0,490+i*42,0];
    const start=a.pos.map((x,k)=>x+offset[k]);
    const target=b.pos.map((x,k)=>x+offset[k]);
    const duration=Math.hypot(...target.map((v,k)=>v-start[k]))/165;
    const seconds=g.tick/120-i*2;
    if(seconds<0||seconds>=duration)continue;
    const pos=start.map((x,k)=>x+(target[k]-x)*seconds/duration);
    rows.push({id,role:'freighter',from,to,good,qty,pos,target,phase:seconds});
  }
  return rows;
}
