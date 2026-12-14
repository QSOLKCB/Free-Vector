// Deterministic geometry qualification. No browser or active mission required.
import { createWorld } from '../src/terrain.js';
import { layout } from '../src/atlas.js';
import { crossing, installDepths, inside, path } from '../src/depths.js';
import { boxContact, boxSweep, hullSweep } from '../src/hull.js';

const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
const at=(p,n,d)=>p.map((v,i)=>v+n[i]*d);
const belongs=(p,box)=>p.every((v,i)=>v>=box.min[i]&&v<=box.max[i]);

// Reference uses air only. Split a chord at all possible air or support
// transitions. Classify its open intervals directly without ray/slab tests,
// ignoring the production rock decomposition and the spatial index.
// These endpoints lie inside the rectangular body at Y below its summit.
function independent(f,a,b){
  const cuts=new Set([0,1]);
  const supports=f.boxes.filter(item=>item.role==='pier');
  for(const room of [...f.voids,...supports]){
    for(let i=0;i<3;i++)for(const face of [room.min,room.max]){
      const u=(face[i]-a[i])/(b[i]-a[i]);
      if(u>0&&u<1)cuts.add(u);
    }
  }
  const stops=[...cuts].sort((a,b)=>a-b);
  for(let j=1;j<stops.length;j++){
    const p=mix(a,b,(stops[j-1]+stops[j])/2);
    if(!f.voids.some(room=>belongs(p,room))||supports.some(item=>belongs(p,item)))return stops[j-1];
  }
  return null;
}

export function qualify(count=1000){
  const failures=[];
  const report={format:'free-vector.depths.v1',runtime:'Bun '+Bun.version,
    seeds:[0,count-1],layouts:0,staticLinks:0,staticLinkPadding:90,
    clearChords:0,blockedChords:0,comparisons:0,portals:{},traversals:0,
    blockedControls:0,maxStaticBoxes:0,failures};
  const hash=new Bun.CryptoHasher('sha256');
  let rng=0x75a34d21;
  const random=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
  for(let seed=0;seed<count;seed++){
    function check(ok,label,data){
      if(!ok)failures.push({seed,label,...data});
    }
    try{
      const base=createWorld(seed);
      const g={seed,terrain:base,boxes:[]};
      const catalogue=Object.values(installDepths(g));
      report.maxStaticBoxes=Math.max(report.maxStaticBoxes,g.boxes.length);
      const portals=[];
      for(const f of catalogue){
        report.layouts++;
        for(const [a,b] of f.edges){
          const p=f.nodes[a],q=f.nodes[b];
          check(g.terrain.sweep(p,q,90)===null&&path(f,'approach',a).length>0,
            'unreachable link',{id:f.id,a,b});
          report.staticLinks++;
        }
        for(const p of f.portals)portals.push([f,p]);
        const names=['arena','secret','hub','bend','shaft','bypass','escape','spur'];
        const key=names[Math.floor(names.length*random())],a=f.nodes[key];
        const b=seed%5===0?mix(a,f.nodes.arena,.04):
          [f.centre[0]+(random()-.5)*4798,50+random()*1570,f.centre[2]+(random()-.5)*7198];
        const ref=independent(f,a,b),actual=boxContact(f.boxes,a,b)?.t??null;
        check(ref===null?actual===null:actual!==null&&Math.abs(actual-ref)<1e-9,
          'air and rock disagree',{id:f.id,a,b,ref,actual});
        if(ref===null)report.clearChords++;else report.blockedChords++;
        report.comparisons++;
        hash.update(JSON.stringify([seed,f.id,f.nodes,f.boxes,ref,actual]));
      }
      for(const s of layout(seed)){
        check(base.height(s.x,s.z)===g.terrain.height(s.x,s.z),'atlas height',{site:s.id});
      }
      // Rotate both entrance and direction coverage. Normal 120 Hz hull
      // displacements start and end on opposite sides of the actual plane.
      const [f,p]=portals[seed%portals.length];
      const record=report.portals[p.id]??={inbound:0,outbound:0};
      const n=p.normal,side=[n[2],0,-n[0]];
      const middle=at(at(p.pos,side,320*random()-160),[0,1,0],260*random()-130);
      const angle=Math.PI*random(),q=[0,0,Math.sin(angle),Math.cos(angle)];
      const dq=[0,0,Math.sin(angle+.014),Math.cos(angle+.014)];
      const half=[65,155,330,620,800][seed%5]/240;
      for(const sign of [-1,1]){
        const a=at(middle,n,half*sign),b=at(middle,n,-half*sign);
        const event=crossing(f,a,b);
        check(event?.key===p.key&&event.entering===(sign>0)&&inside(f,b)===(sign>0)&&
          inside(f,a)!==inside(f,b)&&!hullSweep(g.terrain,g.boxes,a,b,q,dq)&&
          !boxContact(g.boxes,a,b),'crossing',{id:p.id,a,b});
        const jamb=at(p.pos,side,sign*(p.width/2+24));
        const x=at(jamb,n,50),y=at(jamb,n,-50);
        check(!crossing(f,x,y)&&!!hullSweep(g.terrain,g.boxes,x,y,q,dq)&&
          boxSweep(g.boxes,x,y)!==null,'jamb',{id:p.id,x,y});
        report.blockedControls++;
        report.traversals++;
        record[sign>0?'inbound':'outbound']++;
      }
    }catch(error){
      failures.push({seed,error:String(error.message)});
    }
  }
  report.status=failures.length?'FAIL':'PASS';
  report.traceSha256=hash.digest('hex');
  return report;
}
if(import.meta.main){
  const result=qualify();
  console.log(JSON.stringify(result,null,2));
  if(result.failures.length)process.exitCode=1;
}
