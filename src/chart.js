import {chartDeposits,depositPin,nextDeposit,assay,hexagon,seamTint} from './prospect-chart.js';
import { orbitalSites, SPACE_NAMES } from './orbit.js';
import { WORLDS } from './worlds.js';
import { PLANETS } from './planets.js';
import { cyclePort } from './career-flight.js';
// North-up chart. Bounds use metres and the canvas uses logical HUD pixels.
import {
  contactColor, pickupColor, pickupLabel, hostile, trafficGlyph, hostileColor, civilianColor, affiliation, objectivePriority, onStation,
} from './combat-instruments.js';
import { chartProjection, drawDepthChart, portalSymbols, underground } from './depth-chart.js';
import { HUBS, REGIONS } from './atlas.js';

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const ice='#8af9ff', amber='#ffbe56', white='#fcffff', mint='#7bf0a9';
const faint='#aac5cd', panel='#0b2331', lit='#1d4351';
const relief=224;
// Blend the same four material weights used on the planet. A zero
// contribution from all four leaves the mauve of the central rift.
const neutral=[0,0,0,0];

export const degrees=radians=>String(Math.round(radians*180/Math.PI+360)%360).padStart(3,'0')+'°';
export const range=n=>n>=1500?(n/1000).toFixed(n>=10000?1:2)+' KM':Math.round(n)+' M';
export function course(from,to) {
  const [x,y,z]=to.map((v,i)=>v-from[i]);
  return {bearing:x||z?degrees(Math.atan2(x,-z)):'—',distance:range(Math.hypot(x,y,z))};
}

export function viewport(extent,x=0,z=0,span=2*extent) {
  span=clamp(span,Math.min(2048,2*extent),2*extent);
  const limit=extent-span/2;
  return {x:limit?clamp(x,-limit,limit):0,z:limit?clamp(z,-limit,limit):0,span,extent};
}

export function project(view,x,z) {
  return [.5+(x-view.x)/view.span,.5+(z-view.z)/view.span];
}
export function unproject(view,u,v) {
  return [view.x+(u-.5)*view.span,view.z+(v-.5)*view.span];
}
export function zoom(view,factor,u=.5,v=.5) {
  const span=viewport(view.extent,0,0,view.span*factor).span;
  return viewport(view.extent,view.x+(u-.5)*(view.span-span),view.z+(v-.5)*(view.span-span),span);
}

// An installation may have a floating supply directly over its core. Offset
// the glyph only, keeping the waypoint anchored to the actual pickup altitude.
function* combatSymbols(g,view,metresPerPixel) {
  if(!g.combat)return;
  const stacked=new Set();
  for(const t of g.combat.objects)if(t.hp>0&&!underground(g,t.pos)){
    const [x,,z]=t.pos;
    stacked.add(x+','+z);
    yield {x,z,pos:t.pos,name:t.name,object:t.id,required:t.required,
      traffic:hostile(t),label:(hostile(t)?affiliation(t)+'   ':'')+t.name+'  '+t.hp+'/'+t.maxHp+' HP'};
  }
  for(const t of g.combat.freighters||[]){
    const [x,,z]=t.pos;
    yield {x,z,pos:t.pos,name:t.name,object:t.id,traffic:true,civilian:true,
      label:affiliation(t)+'   '+t.name+'   '+t.from+' → '+t.to};
  }
  for(const t of g.combat.allies||[]){
    if(!onStation(g,t)||underground(g,t.pos))continue;
    const [x,,z]=t.pos;
    yield {x,z,pos:t.pos,name:t.name,object:t.id,traffic:true,civilian:true,
      required:t.id===g.living?.mark||t===g.living?.mark,label:affiliation(t)+'   '+t.name+'  '+t.hp+'/'+t.maxHp+' HP'};
  }
  if(view.span>48000)return;
  for(const p of g.combat.pickups)if(!p.taken&&!underground(g,p.pos)){
    const [x,,z]=p.pos;
    if(Math.abs(x-view.x)>view.span/2)continue;
    let offset=stacked.has(x+','+z)?16*metresPerPixel:0;
    if(x+offset>view.x+view.span/2)offset=-offset;
    const name=p.wreck?'Wreck · '+pickupLabel(p):pickupLabel(p);
    yield {x:x+offset,z,pos:p.pos,name,pickup:p.id,label:name};
  }
}

function orbitMarks(g){
  return g.orbit&&!g.career.mission?(g.orbitalSignals??orbitalSites(g.worldId)).filter(s=>!g.career.known.includes(s.id)):[];
}

export function selectPoint(g,view,u,v,threshold) {
  const [x,z]=unproject(view,clamp(u,0,1),clamp(v,0,1));
  let nearest=null;
  // Gate and discovery semantics remain distinct from a seam's surface
  // normal. Give an exact tie to an existing gate or signal.
  if(g.prospect)for(const site of chartDeposits(g)){
    const [a,,b]=site.pos;
    const d=Math.hypot(x-a,z-b);
    const [u,v]=project(view,a,b);
    if(d<=threshold&&u>=0&&u<=1&&v>=0&&v<=1){
      nearest=site;
      threshold=d;
    }
  }
  const deposit=nearest;
  if(g.career&&!g.career.mission){
    for(const item of [...g.career.gates,g.career.signal,...orbitMarks(g)]){
      if(!item)continue;
      const [a,,b]=item.pos;
      const d=Math.hypot(x-a,z-b);
      const [u,v]=project(view,a,b);
      if(d<=threshold&&u>=0&&u<=1&&v>=0&&v<=1){
        nearest=item;
        threshold=d;
      }
    }
    if(nearest&&nearest!==deposit){
      const pin={name:nearest.name,pos:nearest.pos.slice()};
      if(!nearest.normal)pin.discovery=nearest.id;
      else pin.port=nearest.port;
      return pin;
    }
  }
  if(deposit)return depositPin(deposit);
  const symbols=combatSymbols(g,view,threshold/13);
  for(const site of [...(g.sites||[]),...symbols,...portalSymbols(g)]){
    const d=Math.hypot(site.x-x,site.z-z);
    const [a,b]=project(view,site.x,site.z);
    if(a>=0&&a<=1&&b>=0&&b<=1&&d<=threshold){
      nearest=site;
      threshold=d;
    }
  }
  if(nearest){
    const point={name:nearest.name,pos:nearest.pos.slice()};
    if(nearest.facility)Object.assign(point,{facility:nearest.facility,node:nearest.node});
    if(nearest.object)point.object=nearest.object;
    if(nearest.pickup)point.pickup=nearest.pickup;
    return point;
  }
  // A pilot mark is a bearing aid, never a guaranteed traffic corridor.
  const sample=g.under&&g.terrain.mapHeight||g.terrain.height;
  return {name:'Pilot mark',pos:[x,sample(x,z)+150,z]};
}

// A single bounded raster stays live while the chart is open. The uncached
// overview query does not warm or evict authoritative flight tiles.
function drawRelief(sheet,terrain,view) {
  const ctx=sheet.getContext('2d');
  const data=ctx.createImageData(relief,relief);
  const previous=new Float32Array(relief);
  const sample=terrain.mapHeight||terrain.height;
  const spacing=view.span/relief;
  let offset=0;
  for(let j=0;j<relief;++j){
    let west=0;
    for(let i=0;i<relief;++i){
      const [x,z]=unproject(view,(i+.5)/relief,(j+.5)/relief);
      const y=sample(x,z);
      const edge=(i?y-west:0)+(j?y-previous[i]:0);
      const light=clamp(edge/Math.max(145,spacing*1.7),-.4,.4);
      const scale=.51+light+Math.min(.55,y/1800);
      const [ash,iron,green,sand]=terrain.weights?.(x,z)||neutral;
      const rift=1-ash-iron-green-sand;
      data.data[offset++]=y?(137*rift+142*ash+97*iron+57*green+193*sand)*scale:12;
      data.data[offset++]=y?(110*rift+83*ash+122*iron+153*green+149*sand)*scale:111;
      data.data[offset++]=y?(122*rift+65*ash+141*iron+116*green+85*sand)*scale:154;
      data.data[offset++]=255;
      previous[i]=west=y;
    }
  }
  ctx.putImageData(data,0,0);
}

export function tacticalChart(canvas,c,setup,text,path,circle) {
  let game,view,sheet,raster,layout,drag,hover,frame;
  const buttons=[];
  let depth=null,cut=null;
  let cursor=null, motion=null;
  function show(id,level=null){
    depth=id;
    cut=level;
  }
  const inside=(p,b)=>p&&p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h;
  function request(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;render();});
  }
  function reticle(){
    if(!cursor)return;
    const {x,y}=hover;
    for(const [color,width] of [['#01141f',5],[white,2]]){
      circle(x,y,10,color,width);
      for(const i of [-1,1]){
        path([x+6*i,y,x+17*i,y],color,width);
        path([x,y+6*i,x,y+17*i],color,width);
      }
    }
  }
  function render(){
    const g=game;
    const {w,h}=setup(true);
    const side=Math.min(h-130,w-424,760),left=(w-side-360)/2,top=(h-side)/2;
    const right=left+side+22,width=338;
    layout={w,h,x:left,y:top,wMap:side};
    if(cursor)hover={x:left+side*cursor.u,y:top+side*cursor.v};
    const at=(x,z)=>{const [u,v]=project(view,x,z);return [left+u*side,top+v*side];};
    const visible=(x,z)=>x>=left&&x<=left+side&&z>=top&&z<=top+side;
    function rect(x,y,a,b,col){c.fillStyle=col;c.fillRect(x,y,a,b);}
    function button(label,x,y,a,b,fn,color=ice,align='center'){
      const area={x,y,w:a,h:b,fn};
      buttons.push(area);
      const hot=inside(hover,area);
      rect(x,y,a,b,hot?lit:panel);
      path([x,y+b,x+a,y+b],hot?ice:'#2b4754');
      text(label,align==='center'?x+a/2:x+13,y+b/2,14,color,align);
    }
    function diamond(x,y,r,col,fill=false){
      const points=[x,y-r,x+r,y,x,y+r,x-r,y,x,y-r];
      path(points,'#03131d',4);
      path(points,col,2,fill);
    }
    buttons.length=0;
    rect(0,0,w,h,'rgba(1,11,19,.94)');
    if(depth){
      drawDepthChart({c,g,left,top,side,right,width,text,rect,button,buttons,circle,line:path,hover,depth,show,cut,pad:!!cursor});
      reticle();
      canvas.style.cursor=buttons.some(b=>inside(hover,b))?'pointer':'default';
      return;
    }
    text((PLANETS[g.career?.planet]??PLANETS.pad).name.toUpperCase(),left,top-31,24,white);
    text('N ↑   /   '+range(view.span)+' ACROSS',left+side,top-30,14,ice,'right');
    const traffic=g.combat?.density&&g.combat.density!=='peaceful';
    const high=g.orbit&&g.pos[1]>=10000;
    text(g.orbit?SPACE_NAMES[g.orbit.domain].toUpperCase()+' · '+(g.pos[1]/1000).toFixed(1)+' KM':traffic?'MAP  /  '+g.combat.density.toUpperCase():'TACTICAL MAP',right,top-30,16,ice);
    text('FLIGHT PAUSED',right+width,top-30,14,amber,'right');

    // Reuse the old sheet during an active drag. Redraw at the new
    // coordinates on release, so map movement never queues terrain jobs.
    if(!raster||(!drag&&raster!==view)){
      drawRelief(sheet,g.terrain,view);
      raster=view;
    }
    c.save();c.beginPath();c.rect(left,top,side,side);c.clip();
    rect(left,top,side,side,'#092334');
    const [rx,ry]=at(raster.x-raster.span/2,raster.z-raster.span/2);
    c.drawImage(sheet,rx,ry,side*raster.span/view.span,side*raster.span/view.span);
    for(let i=1;i<8;i++){
      const x=left+i*side/8,y=top+i*side/8;
      path([x,top,x,top+side],'#cafbff25');
      path([left,y,left+side,y],'#cafbff25');
    }
    if(high)rect(left,top,side,side,'rgba(1,9,26,.56)');
    const wide=view.span>48000;
    const [px,py]=at(g.pos[0],g.pos[2]);
    const route=g.route||[],active=route[g.progress];
    const projectTarget=t=>at(t.pos[0],t.pos[2]);
    if(g.network&&high){
      // Project the actual rock envelopes and the trimmed lane endpoints.
      for(const rock of g.network.rocks){
        const [x,y]=projectTarget(rock);
        if(visible(x,y))circle(x,y,Math.max(1.5,rock.radius*side/view.span),amber,1,true);
      }
      for(const l of g.network.lanes){
        const a=at(l.start[0],l.start[2]),b=at(l.end[0],l.end[2]);
        path([...a,...b],'#2cefeeab',2);
        for(const [x,y] of [a,b])circle(x,y,4,ice,1.6);
      }
    }
    const targets=g.targets.filter(t=>t.hp);
    const objective=g.combat?objectivePriority(g):active||targets[0];
    const target=g.waypoint||objective;
    // The remaining route and personal bearing have different colours.
    const points=[px,py];
    for(const t of route.slice(g.progress))points.push(...projectTarget(t));
    if(g.career){
      const {field,cleared,dock}=g.career;
      if(field&&!cleared)points.push(...projectTarget(field));
      points.push(...projectTarget(dock));
    }
    c.setLineDash([6,5]);
    if(points.length>2)path(points,'#ffc573c0',1.5);
    if(g.waypoint)path([px,py,...projectTarget(g.waypoint)],ice,1.5);
    c.setLineDash([]);
    let tooltip,nearest=13;
    for(const site of g.sites||[]){
      const [x,y]=at(site.x,site.z);
      if(!visible(x,y))continue;
      const found=g.discovered.includes(site.id);
      if(wide&&!found){
        path([x,y-3,x+3,y,x,y+3,x-3,y,x,y-3],'#c3d4d7b3',1.4);
      }else diamond(x,y,found?6:4,found?mint:'#d9e7ed',found);
      if(hover){
        const d=Math.hypot(x-hover.x,y-hover.y);
        if(d<=nearest){
          tooltip={name:site.name,x,y};
          nearest=d;
        }
      }
    }
    for(const portal of portalSymbols(g)){
      const [x,y]=at(portal.x,portal.z);
      if(!visible(x,y))continue;
      rect(x-7,y-7,14,14,'#05222d');
      path([x-6,y-6,x+6,y-6,x+6,y+6,x-6,y+6,x-6,y-6],ice,2);
      if(hover){
        const d=Math.hypot(x-hover.x,y-hover.y);
        if(d<=nearest){
          tooltip={name:portal.name,x,y};
          nearest=d;
        }
      }
    }
    if(g.under&&objective&&!underground(g,objective.pos))diamond(...projectTarget(objective),10,amber);
    for(const marker of combatSymbols(g,view,view.span/side)){
      const [x,y]=at(marker.x,marker.z);
      if(!visible(x,y))continue;
      if(marker.traffic){
        const r=wide?4:marker.civilian?5:7;
        if(marker.required)circle(x,y,r+3,amber,2);
        trafficGlyph(path,x,y,r,!marker.civilian);
      }else if(marker.pickup){
        for(const [col,stroke] of [['#06212d',5],[pickupColor,2]]){
          path([x-5,y,x+5,y],col,stroke);
          path([x,y-5,x,y+5],col,stroke);
        }
      }else{
        const r=marker.object===objective?.id?8:(wide?3:5);
        circle(x,y,r,'#06121c',4);
        circle(x,y,r,marker.required?amber:contactColor,2);
      }
      if(hover){
        const d=Math.hypot(x-hover.x,y-hover.y);
        if(d<=nearest){
          tooltip={name:marker.label,x,y};
          nearest=d;
        }
      }
    }
    if(view.span===2*view.extent&&g.terrain.region){
      for(const [key,[x,z]] of Object.entries(HUBS)){
        const u=left+side*(.5+.263*Math.sign(x)), v=top+side*(z ? .5+.29*Math.sign(z) : .14);
        text((WORLDS[g.worldId]?.regions??REGIONS)[key].toUpperCase(),u,v,14,'#ecf8ffde','center');
      }
    }
    for(const t of [...targets,...route.slice(g.progress)]){
      const [x,y]=projectTarget(t);
      const r=t===objective?8:4;
      circle(x,y,r,'#071a26',5);
      circle(x,y,r,amber,2);
    }
    const seams=g.prospect?chartDeposits(g):[];
    for(const site of seams){
      const [x,y]=projectTarget(site);
      if(!visible(x,y))continue;
      const tint=site.scanned?site.remaining?mint:faint:seamTint;
      hexagon(path,x,y,wide?5:8,tint);
      if(site.scanned&&!site.remaining)path([x-5,y+5,x+5,y-5],tint,2);
      const d=hover?Math.hypot(x-hover.x,y-hover.y):Infinity;
      if(d<=nearest){
        tooltip={name:site.name+' · '+assay(site),x,y};
        nearest=d;
      }
    }
    if(g.waypoint){
      const [x,y]=projectTarget(g.waypoint);
      diamond(x,y,10,ice);
      circle(x,y,3,ice,1,true);
    }
    if(g.career){
      const {gates,dock,cleared,signal}=g.career;
      let closest=13;
      for(const gate of gates){
        const [x,y]=projectTarget(gate);
        if(!visible(x,y))continue;
        const size=gate===dock?13:9;
        if(gate.orbital){
          circle(x,y,size+5,ice,1);
          if(!wide)text(gate.name.toUpperCase()+'  ↑'+(gate.pos[1]/1000).toFixed(1),x+size+10,y,12,ice);
        }
        circle(x,y,size,'#092334',5);
        circle(x,y,size,gate===dock?(cleared?ice:amber):white,2);
        const d=hover?Math.hypot(x-hover.x,y-hover.y):Infinity;
        if(d<=closest){
          closest=d;
          tooltip={name:gate.name+' · '+gate.pos[1]+' m',x,y};
        }
      }
      for(const site of orbitMarks(g)){
        const [x,y]=projectTarget(site);
        if(!visible(x,y)||(wide&&!g.network))continue;
        diamond(x,y,7,mint);
        if(hover&&Math.hypot(x-hover.x,y-hover.y)<=closest)tooltip={name:site.name+' · '+site.pos[1]+' m',x,y};
      }
      if(signal){
        const [x,y]=projectTarget(signal);
        diamond(x,y,9,mint,true);
        if(hover&&Math.hypot(x-hover.x,y-hover.y)<=closest)tooltip={name:signal.name,x,y};
      }
    }
    // Project the quaternion's forward axis onto the XZ map plane.
    const [a,b,d,e]=g.q;
    const heading=Math.atan2(-2*(a*d+b*e),1-2*(a*a+b*b));
    c.save();c.translate(px,py);c.rotate(heading);
    const aircraft=[0,-13,-9,9,0,5,9,9,0,-13];
    path(aircraft,'#00111f',5);path(aircraft,ice,1,true);
    c.restore();
    if(tooltip){
      const label=tooltip.name.toUpperCase();
      const size=Math.min(side,label.length*8.5+20);
      const x=clamp(tooltip.x-size/2,left,left+side-size);
      const y=tooltip.y<top+35?tooltip.y+13:tooltip.y-39;
      rect(x,y,size,26,'#041723');
      text(label,x+size/2,y+13,14,white,'center',size-12);
    }
    c.restore();
    c.strokeStyle='#74bcc7';c.lineWidth=1;c.strokeRect(left,top,side,side);
    reticle();

    rect(right,top,width,151,panel);
    const cx=right+16,color=g.waypoint?ice:amber;
    const seam=g.prospect?.sites.find(s=>s.id===g.waypoint?.deposit);
    text(seam?'SEAM  /  '+assay(seam):g.waypoint?'WAYPOINT':objective?'NEXT OBJECTIVE':'WAYPOINT',
      cx,top+23,13,seam?seamTint:ice,'left',width-32);
    if(target){
      const {bearing,distance}=course(g.pos,target.pos);
      const label=target.name||'Drone '+target.id;
      text(label.toUpperCase(),cx,top+51,Math.min(18,485/label.length),white);
      if(seam){
        const face=seam.domain==='orbit'?(seam.normal[0]>0?'EAST':'WEST'):'TOP';
        text(bearing+'   '+distance+'   '+face+' FACE   '+Math.round(seam.pos[1])+' M',cx,top+78,14,color,'left',width-32);
      }else text('BRG  '+bearing+'     '+distance,cx,top+78,16,color);
    }else{
      text('Choose a destination',cx,top+54,18,white);
      text(traffic?'Select a ship, site or open ground':'Select a diamond or open ground',cx,top+80,14,faint);
    }
    if(g.waypoint){
      button('CLEAR WAYPOINT',cx,top+97,width-32,36,()=>{g.waypoint=null;});
    }else{
      if(g.orbit&&target){
        const [dx,dy,dz]=target.pos.map((v,i)=>v-g.pos[i]);
        const angle=Math.round(180/Math.PI*Math.atan2(dy,Math.hypot(dx,dz)));
        text('ALT '+Math.round(target.pos[1])+' M    PITCH '+(angle>0?'+':'')+angle+'°',cx,top+119,14,ice);
      }else text('SELECT ON MAP',cx,top+119,13,ice);
    }

    const gap=(side-356)/5;
    if(high&&!g.career.mission&&!g.orbit.surfaceOnly){
      const leg=g.career;
      const descent=leg.dock.orbital?leg.gates.find(p=>p.port===g.orbit.station.hub):leg.dock;
      const list=g.network?[...leg.gates.filter(p=>p.orbital),descent,...g.network.sites]:
        [leg.gates.find(p=>p.orbital),descent,...orbitalSites(g.worldId)];
      const row=(side-356)/list.length;
      text(g.network?'ORBITAL NETWORK':'SERVICE CORRIDOR',right,top+179,14,ice);
      text('LIMIT 30 KM',right+width,top+179,13,faint,'right');
      list.forEach((t,i)=>{
        const y=top+198+i*row,logged=leg.known.includes(t.id);
        // Discovery records also have a sponsoring port; only gates have a normal.
        const gate=!!t.normal;
        const label=gate?(t.orbital?'↑ ':'↓ ')+t.name:t.kind+' · '+t.name.split(' · ').at(-1);
        button(label.toUpperCase(),right,y,width,row-4,()=>{
          if(gate)cyclePort(g,t.port);
          else g.waypoint={name:t.name,pos:t.pos.slice(),discovery:t.id};
          view=viewport(view.extent,t.pos[0],t.pos[2],12288);
        },logged?faint:gate?white:mint,'left');
        text(logged?'LOGGED':(t.pos[1]/1000).toFixed(2)+' KM',right+width-12,y+row/2-2,12,ice,'right');
      });
    }else if(g.terrain.region){
      text('REGIONS     '+g.visited.length+' / 5',right,top+179,14,ice);
      const status=g.combat?'SITES FOUND  '+g.discovered.length:g.discovered.length+' / '+g.sites.length+' SITES';
      text(status,right+width,top+179,13,faint,'right');
      // The regional focus buttons pan the chart without moving the pilot.
      for(const [i,[key,hub]] of Object.entries(HUBS).entries()){
        const y=top+198+i*gap;
        const visited=g.visited.includes(key);
        button((WORLDS[g.worldId]?.regions??REGIONS)[key].toUpperCase(),right,y,width,gap-4,
          ()=>{view=viewport(view.extent,hub[0],hub[1],16384);},visited?white:faint,'left');
        text(visited?'VISITED':'LOCATE',right+width-13,y+gap/2-2,12,visited?mint:ice,'right');
      }
    }else{
      text('FIRST FLIGHT    /    FV-001',right,top+179,14,ice);
      for(const [i,t] of g.targets.entries()){
        const y=top+198+i*gap;
        button('DRONE  '+t.id,right,y,width,gap-4,
          ()=>{view=viewport(view.extent,t.pos[0],t.pos[2],4096);},t.hp?white:faint,'left');
        text(t.hp?'ACTIVE':'DOWN',right+width-13,y+gap/2-2,12,t.hp?amber:ice,'right');
      }
    }
    const bottom=top+side;
    button('WORLD',right,bottom-138,104,40,()=>{view=viewport(view.extent);});
    button('PILOT',right+110,bottom-138,104,40,()=>{view=viewport(view.extent,g.pos[0],g.pos[2],8192);});
    button('−',right+220,bottom-138,56,40,()=>{view=zoom(view,2);});
    button('+',right+282,bottom-138,56,40,()=>{view=zoom(view,.5);});
    text(cursor?'MOVE TO EDGE  Pan   LB/RB  Zoom':'DRAG  Pan    SCROLL  Zoom',right,bottom-71,14,white);
    if(seams.length)button(cursor?'R3  NEXT DEPOSIT':'NEXT DEPOSIT',right,bottom-59,192,37,markNext,seamTint);
    if(g.under){
      button(cursor&&seams.length?'Y  FACILITY MAP':'FACILITY MAP',right+203,bottom-59,135,37,()=>show(g.waypoint?.facility||g.under.near));
      const open=g.career&&!g.career.mission;
      const guide=open?'○ CHOOSE SERVICE GATE':'□ PORTAL  /  CLICK TO MARK';
      if(!seams.length)text(cursor?'A  Mark   X  Clear'+(open?'   L3  Gate':''):guide,right,bottom-42,13,ice);
    }else if(!seams.length)text(cursor?'A  Mark   X  Clear':'CLICK  Set waypoint',right,bottom-45,14,white);
    if(seams.length){
      hexagon(path,right+7,bottom-10,7,seamTint);
      text(cursor?'A Mark  X Clear  L3 Gate  B Back':'Deposit   /   ESC  Return to menu',
        right+24,bottom-10,13,ice);
    }else text(cursor?(g.under?'Y  Facility    B  Back':'B  Back'):'ESC  Return to pause menu',right,bottom-11,14,ice);

    const legend=g.combat
      ? [['CORE',contactColor],['SUPPLY',pickupColor],['OBJECTIVE',amber],[traffic?'MARK':'PILOT / MARK',ice]]
      : [['SITE',white],['FOUND',mint],['OBJECTIVE',amber],['PILOT / MARK',ice]];
    if(traffic)legend.push([g.network&&high?'HOSTILE':'DOMINION',hostileColor],['UNION',civilianColor]);
    for(const [i,[label,color]] of legend.entries()){
      const x=left+i*side/legend.length, y=bottom+29;
      if(i>=4)trafficGlyph(path,x+6,y,5,i===4);
      else if(i===2||g.combat&&i===0)circle(x+6,y,5,color,2);
      else if(g.combat&&i===1){
        path([x+1,y,x+11,y],color,2);
        path([x+6,y-5,x+6,y+5],color,2);
      }else diamond(x+6,y,5,color,i===1);
      text(label,x+22,y,13,color,'left',side/legend.length-25);
    }
    canvas.style.cursor=drag?'grabbing':buttons.some(b=>inside(hover,b))?'pointer':
      hover&&visible(hover.x,hover.y)?'crosshair':'default';
  }
  function pointer(e){
    cursor=motion=null;
    const box=canvas.getBoundingClientRect();
    const x=(e.clientX-box.left)*layout.w/box.width,y=(e.clientY-box.top)*layout.h/box.height;
    const u=(x-layout.x)/layout.wMap,v=(y-layout.y)/layout.wMap;
    return {x,y,u,v,onMap:!depth&&u>=0&&u<=1&&v>=0&&v<=1};
  }
  function down(e){
    if(drag||e.button!==0)return;
    const p=hover=pointer(e);
    if(p.onMap){
      canvas.setPointerCapture(e.pointerId);
      drag={...p,view,id:e.pointerId,moved:false};
    }else buttons.find(b=>inside(p,b))?.fn();
    request();
  }
  function move(e){
    if(drag&&e.pointerId!==drag.id)return;
    const p=hover=pointer(e);
    if(drag){
      drag.moved||=Math.hypot(p.x-drag.x,p.y-drag.y)>4;
      const {x,z,span,extent}=drag.view;
      if(drag.moved)view=viewport(extent,x+(drag.u-p.u)*span,z+(drag.v-p.v)*span,span);
    }
    request();
  }
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(e.type==='pointerup'){
      move(e);
      if(!drag.moved&&hover.onMap)mark(hover);
    }
    drag=null;request();
  }
  function markNext(){
    const pin=nextDeposit(game);
    if(!pin)return;
    game.waypoint=pin;
    const [x,,z]=pin.pos;
    view=viewport(view.extent,x,z,8192);
    if(cursor){
      const [u,v]=project(view,x,z);
      cursor={u,v};
    }
  }
  function mark({u,v}){
    const pin=selectPoint(game,view,u,v,13*view.span/layout.wMap);
    if(pin.port)cyclePort(game,pin.port);
    else game.waypoint=pin;
  }
  // A pad owns a normalised cursor, never a second source of waypoints.
  // Start on a real station on the schematic, including on a vertical lift.
  function startCursor(){
    if(!depth)return {u:.5,v:.5};
    const f=game.under.facilities[depth],side=layout.wMap;
    const node=game.under.near===depth?game.under.node:'approach';
    const [x,y]=chartProjection(f,0,0,side,cut!==null)(f.nodes[node]||f.nodes.approach);
    return {u:x/side,v:y/side};
  }
  function moveCursor(dx,dy,now){
    // Nudge six logical pixels per tap, then repeat by elapsed time.
    // Cap catch-up after suspension below the station picking radius.
    let px=6;
    if(motion&&motion.dx===dx&&motion.dy===dy){
      if(now<motion.repeat)return false;
      const pulses=1+Math.floor((now-motion.repeat)/20);
      motion.repeat+=pulses*20;
      px*=Math.min(2,pulses);
    }else motion={dx,dy,repeat:now+140};
    const scale=px/(layout.wMap*Math.hypot(dx,dy));
    let u=cursor.u+dx*scale,v=cursor.v+dy*scale;
    if(!depth&&(u<0||u>1||v<0||v>1)){
      // Page the relief half a sheet at a time. Keep the world point
      // under the cursor and avoid regenerating the raster every frame.
      const [x,z]=unproject(view,u,v);
      const {extent,span}=view;
      const next=viewport(extent,u<0||u>1?x:view.x,v<0||v>1?z:view.z,span);
      if(next.x!==view.x||next.z!==view.z)view=next;
      [u,v]=project(view,x,z);
    }
    cursor={u:clamp(u,0,1),v:clamp(v,0,1)};
    return true;
  }
  function padMap({held,pressed},now=performance.now()){
    if(!game||drag)return;
    const dx=Number(held.has('right'))-Number(held.has('left'));
    const dy=Number(held.has('down'))-Number(held.has('up'));
    if(!dx&&!dy)motion=null;
    if(!pressed.size&&!dx&&!dy)return;
    cursor??=startCursor();
    if(dx||dy){
      if(!moveCursor(dx,dy,now))return;
    }else if(pressed.size===1){
      const key=pressed.values().next().value;
      if(key==='clear')game.waypoint=null;
      if(key==='deposit'&&!depth&&game.prospect)markNext();
      if(key==='port'&&cyclePort(game)){
        show(null);
        const [x,,z]=game.career.dock.pos;
        view=viewport(view.extent,x,z,8192);
        cursor=startCursor();
      }
      if(key==='layer'&&game.under){
        show(depth?null:game.waypoint?.facility||game.under.near);
        cursor=startCursor();
      }
      if(key==='tabLeft'||key==='tabRight'){
        const next=key==='tabRight';
        if(depth){
          const ids=Object.keys(game.under.facilities);
          show(ids[(ids.indexOf(depth)+ids.length+(next?1:-1))%ids.length]);
          cursor=startCursor();
        }else{
          const anchor=unproject(view,cursor.u,cursor.v);
          view=zoom(view,next ? .5 : 2,cursor.u,cursor.v);
          const [u,v]=project(view,...anchor);
          cursor={u,v};
        }
      }
      if(key==='use'){
        if(depth){
          const p={x:layout.x+cursor.u*layout.wMap,y:layout.y+cursor.v*layout.wMap};
          buttons.find(b=>inside(p,b))?.fn();
        }else mark(cursor);
      }
    }
    render();
  }
  function wheel(e){
    e.preventDefault();
    if(drag||!e.deltaY)return;
    const p=pointer(e);
    if(!p.onMap)return;
    view=zoom(view,e.deltaY>0?2:.5,p.u,p.v);
    request();
  }
  const events={pointerdown:down,pointermove:move,pointerup:release,
    pointercancel:release,lostpointercapture:release,wheel};
  function closeMap(){
    if(!game)return;
    for(const [type,fn] of Object.entries(events))canvas.removeEventListener(type,fn);
    if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    show(null);
    cursor=motion=null;
    game=sheet=view=raster=drag=hover=layout=null;
    buttons.length=0;
    canvas.style.pointerEvents=canvas.style.cursor=canvas.style.touchAction='';
    canvas.setAttribute('aria-label','Flight instruments');
  }
  function map(g){
    if(g!==game){
      closeMap();
      game=g;
      if(g.under&&(g.under.inside||g.under.goal))show(g.under.near);
      view=g.orbit&&g.pos[1]>=10000?
        viewport(g.terrain.extent,g.pos[0],g.pos[2],Math.max(g.network?88000:26000,2.3*Math.hypot(
          g.orbit.station.pos[0]-g.pos[0],g.orbit.station.pos[2]-g.pos[2]))):
        g.combat?viewport(g.terrain.extent,g.pos[0],g.pos[2],8192):viewport(g.terrain.extent||9000);
      sheet=document.createElement('canvas');
      sheet.width=sheet.height=relief;
      canvas.style.pointerEvents='auto';
      canvas.style.touchAction='none';
      canvas.setAttribute('aria-label',g.under?'Tactical map. Switch between facility and surface maps. Click to mark a route. Escape for menu.':
        'Tactical map. Click to set a waypoint, drag to pan, wheel to zoom. Escape for menu.');
      for(const [type,fn] of Object.entries(events))canvas.addEventListener(type,fn,{passive:false});
    }
    render();
  }
  return {map,closeMap,padMap};
}
