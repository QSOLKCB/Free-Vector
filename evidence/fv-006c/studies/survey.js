// Read-only measurements of FV-006B solids. A positive gap is a necessary
// condition for a candidate site, not admission or an operational docking test.
import assert from "node:assert/strict";
const {networkFor}=await import(process.cwd()+'/src/orbital-layout.js');
const {stationFor}=await import(process.cwd()+'/src/orbit.js');
const {WORLDS}=await import(process.cwd()+'/src/worlds.js');
const {toPlanet,toPatch,rotateVector}=await import(process.cwd()+'/src/frames.js');
const worlds=Object.keys(WORLDS);
const report={scope:"FV-006B geometry only. Metres in the original patch axes. Separation is Euclidean distance between axis-aligned boxes, with touching counted as zero.",seeds:[],worlds:[],thresholds:[]};
for(let i=0;i<144;i++)report.seeds.push(i===0?49619:(Math.imul(i,0x9e3779b1)>>>0));
const gap=(a,b)=>Math.hypot(...a.min.map((x,i)=>Math.max(0,x-b.max[i],b.min[i]-a.max[i])));
for(const w of worlds){
  const {stations,lanes}=networkFor(w,49619);
  const yard=stations[1],relay=stationFor(w);
  const box=(min,max)=>({min:min.map((x,i)=>yard.pos[i]+x),max:max.map((x,i)=>yard.pos[i]+x)});
  const candidates=[
    ['centre',box([-400,-400,-1600],[400,400,4000])],
    ['east shelf',box([3500,-2000,-3900],[12300,2000,3900])],
    ['north shelf',box([-3500,-1500,-8550],[3500,1500,-2100])],
    ['south shelf',box([-3900,-2000,1800],[3900,2000,5100])]
  ];
  const row={world:w,yard:yard.id,centre:yard.pos,boxes:yard.boxes.length,radius:yard.radius,sites:[]};
  for(const [name,zone] of candidates){
    const patchMargin=Math.min(zone.min[0]+64000,64000-zone.max[0],zone.min[2]+64000,64000-zone.max[2],zone.min[1]-16000,30000-zone.max[1]);
    const fixed=Math.min(...[...stations,relay].flatMap(s=>s.boxes.map(b=>gap(zone,b))));
    const laneBoxGap=Math.min(...lanes.map(l=>gap(zone,{min:l.start.map((x,i)=>Math.min(x,l.end[i])-l.radius),max:l.start.map((x,i)=>Math.max(x,l.end[i])+l.radius)})));
    row.sites.push({name,zone,patchMargin,fixed,laneBoxGap,solidClearance:Infinity});
  }
  for(const seed of report.seeds){
    const layout=networkFor(w,seed);
    for(const site of row.sites)site.solidClearance=Math.min(site.solidClearance,...layout.boxes.map(b=>gap(site.zone,b)));
  }
  report.worlds.push(row);
  const p=[1,12000,0],q=toPatch(w,toPlanet(w,p));
  const ties=[];
  for(const v of [[1,1,0],[1,0,-1],[0,1,-1],[1,1,-1],[-1,0,1],[-1,-1,-1]]){
    const r=rotateVector(w,rotateVector(w,v));
    const axes=d=>d.map(Math.abs).map((n,i)=>n===Math.max(...d.map(Math.abs))?i:-1).filter(i=>i>=0);
    if(String(axes(r))!==String(axes(v)))ties.push({v,r,before:axes(v),after:axes(r)});
  }
  report.thresholds.push({world:w,p,q,changed:(p[1]>=12000)!==(q[1]>=12000),ties});
}
assert(report.thresholds.find(x=>x.world==='vesper').changed);
console.log(JSON.stringify(report,null,2));
