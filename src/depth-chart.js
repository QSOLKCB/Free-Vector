// Interior topology and a separate, metrically scaled geology inspector.
// All map state remains local to the paused chart except an explicit pin.
import { path, depthClearance, inside, nearestNode } from './depths.js';
import { labEnabled } from './lab.js';
import { obstacle } from './expedition.js';
import { objectivePriority, pickupColor, hostileColor } from './combat-instruments.js';

const ice='#8af9ff',amber='#ffbe56',white='#fcffff',mint='#7bf0a9',muted='#9dbecb',navy='#0b2331';
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const known=(u,f,key)=>u.visited.includes(f.id+'/'+key);
const station=(u,f,key)=>key==='secret'&&!known(u,f,key)&&(u.region!==f.id||u.goal!==key)?'Unknown signal':f.rooms[key].name;

export function* portalSymbols(g){
  if(!g.under)return;
  for(const f of Object.values(g.under.facilities))for(const p of f.portals){
    yield {x:p.pos[0],z:p.pos[2],facility:f.id,node:p.key,pos:p.pos,name:f.name+' / '+f.rooms[p.key].name};
  }
}

export const underground=(g,p)=>!!g.under&&Object.values(g.under.facilities).some(f=>inside(f,p));

// Spread the graph horizontally and project altitude along a diagonal so
// the endpoints of a vertical lift remain independently selectable.
export function chartProjection(f,left,top,side,slice=false){
  const profile=([x,y,z])=>slice?[x,z]:[x*1.9+(y-560),z-(y-560)*.64];
  const coords=Object.values(f.nodes).map(profile);
  const [xs,zs]=[0,1].map(i=>coords.map(p=>p[i]));
  const anchor=a=>(Math.min(...a)+Math.max(...a))/2;
  const span=a=>Math.max(...a)-Math.min(...a);
  const scale=(side-92)/Math.max(span(xs),span(zs));
  const x0=left+side/2-scale*anchor(xs),z0=top+side/2-scale*anchor(zs);
  return pos=>{
    const [x,z]=profile(pos);
    return [x0+x*scale,z0+z*scale];
  };
}

// This is a frozen inspection of one horizontal plane. Trace segments are
// current velocity extrapolations, clipped to the first wall (no homing).
function section(g,f,y,at,{rect,line,text,left,top,side}){
  const intersects=b=>b.min[1]<=y&&b.max[1]>=y;
  function paint(b,tint){
    const [x,z]=at(b.min),[end,far]=at(b.max);
    rect(x,z,Math.max(1,end-x),Math.max(1,far-z),tint);
  }
  if(intersects(f.bounds))paint(f.bounds,'#0b353f');
  const boxes=g.boxes.filter(b=>b.facility===f.id);
  for(const b of boxes){
    if(b.envelope&&intersects(b.envelope))paint(b.envelope,'#ffe1695d');
    if(intersects(b))paint(b,b.envelope?amber:b.role==='barrier'?hostileColor:'#48647a');
  }
  for(const t of g.combat.objects){
    if(!t.hp||t.depth!==f.id||!t.air)continue;
    const route=t.patrol?.length?t.patrol.map(key=>f.nodes[key]):t.route||[];
    if(route.length)line([t.pos,...route].flatMap(at),'#ed87bc99',2);
  }
  for(const shot of [...g.shots,...g.combat.incoming]){
    const end=shot.pos.map((v,i)=>v+shot.vel[i]*.5);
    const fraction=obstacle(g,shot.pos,end)??1;
    line([...at(shot.pos),...at(end.map((n,i)=>shot.pos[i]+fraction*(n-shot.pos[i])))],white,2);
  }
  const info=[
    'CUT   '+y+' M',
    boxes.length+' SOLIDS   /   '+f.voids.length+' VOIDS',
    f.edges.length+' LINKS   /   '+f.portals.length+' PORTALS',
    (g.shots.length+g.combat.incoming.length)+' SHOTS   /   '+g.combat.objects.filter(t=>t.hp&&t.depth===f.id).length+' UNITS',
    'MOUTHS LOS   '+f.portals.filter(p=>obstacle(g,g.pos,p.pos)===null).length+'/'+f.portals.length,
    'FLOOR GAP   '+Math.round(depthClearance(g))+' M',
    'ASSIST   '+g.under.assist.toUpperCase(),
    'GUIDE   '+(g.under.guide||'NONE').toUpperCase(),
  ];
  rect(left+8,top+8,193,info.length*20+14,'#041923e8');
  info.forEach((label,i)=>text(label,left+18,top+23+20*i,12,i?muted:amber));
  text('ROCK',left+16,top+side-78,12,'#a4c5dd');
  text('LEAF / SWEEP',left+16,top+side-58,12,amber);
  text('AI PATROL',left+16,top+side-38,12,'#ed87bc');
  text('SHOT · 0.5 s',left+16,top+side-18,12,white);
}

export function drawDepthChart(ui){
  const {c,g,left,top,side,right,width,text,rect,button,buttons,circle,line,hover,depth,show,cut}=ui;
  const u=g.under,f=u.facilities[depth];
  const debug=labEnabled&&cut!==null;
  const at=chartProjection(f,left,top,side,debug);
  const bottom=top+side,edge=left+side;
  const local=u.near===depth;
  const mark=objectivePriority(g);
  const here=local?u.node:'approach';
  const pin=g.waypoint?.facility===depth?g.waypoint.node:null;
  const objective=u.region===depth?(u.goal||(mark&&inside(f,mark.pos)?nearestNode(f,mark.pos):null)):null;
  const goal=u.alarm&&objective?objective:pin||objective;
  const route=goal?path(f,here,goal):[];
  const accent=u.alarm?hostileColor:pin?ice:amber;
  const mouths=new Set(f.portals.map(p=>p.key));
  const hot=([x,y])=>hover&&Math.abs(x-hover.x)<14&&Math.abs(y-hover.y)<14;
  const pick=Object.keys(f.nodes).find(k=>hot(at(f.nodes[k])));
  const key=pick||goal||here;
  const coord=f.nodes[key];
  const name=station(u,f,key);
  const highlight=(a,b)=>route.includes(a)&&route.includes(b)&&Math.abs(route.indexOf(a)-route.indexOf(b))===1;
  text(f.name.toUpperCase(),left,top-31,22,white,'left',side-200);
  text(debug?'N ↑  /  HORIZONTAL CUT':'N ↑  /  SCHEMATIC',edge,top-30,14,ice,'right');
  text(u.alarm?'EMERGENCY ROUTE':'FACILITY MAP',right,top-30,16,accent);
  text('FLIGHT PAUSED',right+width,top-30,14,amber,'right');
  rect(left,top,side,side,'#061b29');
  c.save(); c.beginPath(); c.rect(left,top,side,side); c.clip();
  for(let i=1;i<20;i++){
    const x=left+i*side/20,y=top+i*side/20;
    line([x,top,x,bottom],i%5?'#8af9ff0e':'#8af9ff20');
    line([left,y,edge,y],i%5?'#8af9ff0e':'#8af9ff20');
  }
  if(debug)section(g,f,cut,at,ui);
  else{
    // Wide outlines show connectivity only. The inspector draws real solids.
    for(const [a,b] of f.edges){
      const span=[...at(f.nodes[a]),...at(f.nodes[b])];
      const vertical=Math.abs(f.nodes[a][1]-f.nodes[b][1])>420;
      line(span,vertical?'#414177':'#1b4051',16);
      line(span,vertical?'#716497':'#2a5970',9);
      line(span,vertical?'#c8b9ff':'#739daa',1);
    }
    for(const [a,b] of f.edges)if(highlight(a,b)){
      const pos=route.indexOf(a)<route.indexOf(b);
      const [x,y]=at(f.nodes[pos?a:b]),[X,Y]=at(f.nodes[pos?b:a]);
      line([x,y,X,Y],accent,3);
      const angle=Math.atan2(Y-y,X-x);
      c.save(); c.translate((x+X)/2,(y+Y)/2); c.rotate(angle);
      line([-6,-6,3,0,-6,6],accent,3); c.restore();
    }
    for(const key of ['gate','escape']){
      const [x,y]=at(f.nodes[key]);
      line([x-18,y,x+18,y],amber,3);
    }
    for(const t of g.combat.objects){
      if(!t.hp||!inside(f,t.pos))continue;
      const [x,y]=at(t.pos);
      circle(x,y,3,hostileColor,1,true);
    }
    for(const p of g.combat.pickups){
      if(p.taken||!inside(f,p.pos))continue;
      const [x,y]=at(p.pos);
      line([x-4,y,x+4,y],pickupColor,2); line([x,y-4,x,y+4],pickupColor,2);
    }
  }

  // Never place a label over another station or an existing label.
  const blocks=Object.values(f.nodes).map(pos=>{
    const [x,y]=at(pos);
    return [x-13,y-13,x+13,y+13];
  });
  function caption(x,y,label,tint){
    const len=label.length*7.9+10;
    for(const [a,b] of [[20,-10],[-len-20,-10],[-len/2,-36],[-len/2,16]]){
      const l=x+a,t=y+b,r=l+len,d=t+20;
      if(l<left+2||t<top+2||r>edge-2||d>bottom-2)continue;
      if(blocks.some(([a,b,c,d2])=>l<c&&r>a&&t<d2&&d>b))continue;
      rect(l,t,len,20,'#071b28de');
      text(label,l+5,t+10,13,tint);
      blocks.push([l-3,t-3,r+3,d+3]);
      break;
    }
  }

  for(const [node,pos] of Object.entries(f.nodes)){
    const [x,y]=at(pos),mouth=mouths.has(node),seen=known(u,f,node);
    const name=station(u,f,node);
    if(debug){
      if(!mouth)continue;
      const p=f.portals.find(p=>p.key===node),axis=p.normal[0]?2:0;
      const span=pos.map((v,i)=>i===axis?v-p.width/2:v);
      const end=pos.map((v,i)=>i===axis?v+p.width/2:v);
      line([...at(span),...at(end)],Math.abs(pos[1]-cut)<=p.height/2?mint:muted,3);
    }else{
      buttons.push({x:x-13,y:y-13,w:26,h:26,fn:()=>{
        g.waypoint={facility:depth,node,pos:pos.slice(),name};
      }});
      const tint=goal===node?accent:mouth?ice:seen?mint:muted;
      const size=node==='arena'?13:node==='hub'?10:7;
      circle(x,y,size+2,'#041923',1,true);
      if(mouth)line([x-8,y-8,x+8,y-8,x+8,y+8,x-8,y+8,x-8,y-8],tint,2);
      else circle(x,y,size,tint,2,seen);
      if(node===pick||node===goal)circle(x,y,size+6,node===pick?white:accent,2);
      const vertical=['shaft','spur','flue','stack'].includes(node);
      if(vertical){
        const upper=pos[1]>800;
        text(upper?'↑':'↓',x,y,12,seen?'#08202b':'#e4ddff','center');
      }
      caption(x,y,name.toUpperCase(),tint);
    }
  }
  if(mark&&u.region===depth){
    const [x,y]=at(mark.pos);
    line([x,y-16,x+16,y,x,y+16,x-16,y,x,y-16],amber,2);
  }
  if(local){
    const [x,y]=at(g.pos),[a,b,d,e]=g.q;
    c.save(); c.translate(x,y); c.rotate(Math.atan2(-2*(a*d+b*e),1-2*(a*a+b*b)));
    const glyph=[0,-12,-8,8,0,4,8,8,0,-12];
    line(glyph,'#031622',4);line(glyph,ice,1,true);
    c.restore();
  }
  c.restore();
  c.strokeStyle='#41849a';c.lineWidth=1;c.strokeRect(left,top,side,side);
  if(debug){
    text('MOUTH COORDS  /  X  Y  Z',left,bottom+27,13,mint);
    text(f.portals.map(p=>p.pos.join(' ')).join('    /    '),edge,bottom+27,13,white,'right',side-211);
  }else{
    const legend=[['□ PORTAL',ice],['○ VISITED',mint],['↕ LIFT','#c8b9ff'],['━ MACHINE',amber],['+ CACHE',pickupColor],['● HOSTILE',hostileColor]];
    legend.forEach(([label,col],i)=>text(label,left+i*side/legend.length,bottom+27,13,col));
  }

  const a=right+16,b=right+width-16;
  rect(right,top,width,166,navy);
  text(pick?'STATION':pin&&goal===pin?'WAYPOINT':objective?'NEXT OBJECTIVE':local?'NEAREST':'APPROACH',a,top+22,13,ice);
  text(known(u,f,key)?'VISITED':mouths.has(key)?'PORTAL':'UNMAPPED',b,top+22,13,muted,'right');
  text(name.toUpperCase(),a,top+50,18,white,'left',width-32);
  const delta=Math.round(coord[1]-g.pos[1]);
  text('ALT '+coord[1]+' M    Δ '+(delta>0?'+':'')+delta+' M',a,top+78,14,ice);
  text((dist(g.pos,coord)/1000).toFixed(2)+' KM',b,top+78,14,white,'right');
  if(g.waypoint)button('CLEAR WAYPOINT',a,top+106,width-32,42,()=>{g.waypoint=null;});
  else if(debug)text('SLICE Y    '+cut+' M',a,top+125,14,amber);
  else if(pick&&['gate','escape'].includes(key)){
    const machine=u.hazards.find(b=>b.key===key&&b.facility===depth);
    if(machine)text(machine.role.toUpperCase()+'   /   '+(machine.period/120).toFixed(2)+' s CYCLE',a,top+125,14,amber);
  }else text(ui.pad?'A  Mark station    X  Clear':'CLICK A STATION TO SET A BEARING',a,top+125,14,white);
  text('FACILITIES',right,top+191,14,ice);
  text(u.assist.toUpperCase()+'  /  '+u.visits+' TRANSITS',right+width,top+191,13,muted,'right');
  const step=(side-376)/5;
  for(const [i,site] of Object.values(u.facilities).entries()){
    const y=top+210+i*step;
    button(site.name.toUpperCase(),right,y,width,step-4,()=>show(site.id),site.id===depth?ice:white,'left');
    const count=u.visited.filter(id=>id.split('/')[0]===site.id).length;
    const label=u.inside&&u.near===site.id?'HERE':count+' SEEN';
    text(label,b,y+step/2-2,12,count?mint:muted,'right');
  }
  button('SURFACE MAP',right,bottom-145,labEnabled?166:width,39,()=>show(null));
  if(labEnabled)button(debug?'ROUTE MAP':'LAB  /  CUT',right+172,bottom-145,166,39,
    ()=>show(depth,debug?null:Math.round(g.pos[1])),amber);
  if(debug){
    for(const [i,label] of ['− 50 M','PILOT','+ 50 M'].entries())button(label,right+i*114,bottom-97,108,36,
      ()=>show(depth,i===1?Math.round(g.pos[1]):cut+(i-1)*50),white);
  }else{
    text(u.alarm?'EVACUATE  /  FOLLOW RED':'MISSION',right,bottom-80,14,accent);
    text((g.living.objective||'Explore the facility').toUpperCase(),right,bottom-53,14,white,'left',width);
  }
  text(ui.pad?'LB/RB  Facility   Y  Surface   B  Back':'ESC  Return to pause menu',right,bottom-11,14,ice);
}
