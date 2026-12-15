// SPDX-License-Identifier: Apache-2.0
// The chart observes one paused frame. Buttons submit orders to the input
// adapter only. Neither the sensors nor the chart own a flight or career.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {shortKey} from './controls.js';
import {point} from './carrier.js';
import {WING_ORDERS,dockingInfo} from './capital.js';
import {HULLS} from './capital-hulls.js';
import {CAPTAIN_HULLS} from './fleet.js';
import {SECTORS,BATTERIES} from './capital-combat.js';

const ice='#80ecff', mint='#92ffc5', amber='#ffcc73', red='#ff7794', white='#f2fdff';
const dim='#acc6d7', glass='rgba(5,19,35,.86)', border='#396277', deep='#081625';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const range=m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m';
const pct=f=>Math.ceil(clamp(f,0,1)*100)+'%';
const vital=f=>f>.55?mint:f>.25?amber:red;
const degrees=angle=>Math.round(angle*180/Math.PI);
const bearing=(ship,p)=>{
  const relative=new Vector3().fromArray(p).sub(new Vector3().fromArray(ship.pos))
    .applyQuaternion(new Quaternion().fromArray(ship.q).conjugate());
  const {x,y,z}=relative;
  const yaw=degrees(Math.atan2(x,-z)),pitch=degrees(Math.atan2(y,Math.hypot(x,z)));
  return (yaw<0?'L':'R')+Math.abs(yaw)+'°   '+(pitch<0?'↓':'↑')+Math.abs(pitch)+'°';
};

const live=s=>s.hp>0&&!s.retired;
const label=s=>CAPTAIN_HULLS[s.airframe]?.name??HULLS[s.hull].name;
const number=s=>String(s.formation).padStart(2,'0');
const callsign=s=>label(s)+' #'+number(s);
const friend=s=>s.side==='union';
const find=(b,id)=>b.ships.find(s=>s.id===id&&live(s));
const threat=b=>find(b,b.target);
const unitName=id=>id.replace(/^turret(\d+)$/,(_,n)=>'turret '+(Number(n)+1)).toUpperCase();
const reticle=(b,s)=>s.systems[b.subsystem]?point(s,s.systems[b.subsystem].pos):s.pos;
const homeName=b=>b.home.hull==='ark'?'Dawn Ark':'External slip';
const displayName=order=>({
  target:'Next hostile',subsystem:'Next subsystem',turret:'Turret mode',wing:'Wing order',
  shield:'Shift shields',battery:'Cycle battery',dock:'Return to dock',assistFleet:'Approach target',salvage:'Recover salvage',
  attack:'Pursuit',resume:'Resume flight'
})[order];

export function capitalHud(canvas,opts,onOrder){
  const c=canvas.getContext('2d');
  let w,h,scale,paused,focus=0,buttons=[];
  const key=name=>shortKey(opts.keys[name]).toUpperCase();
  function setup(){
    const ratio=Math.min(devicePixelRatio,2);
    scale=Math.min(1.7,innerWidth/1220,innerHeight/710);
    w=innerWidth/scale;h=innerHeight/scale;
    const width=Math.round(innerWidth*ratio),height=Math.round(innerHeight*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    c.setTransform(scale*ratio,0,0,scale*ratio,0,0);
    c.clearRect(0,0,w,h);
    c.lineJoin='round';c.textBaseline='middle';
  }
  function text(str,x,y,size=14,colour=white,align='left',width=w){
    c.fillStyle=colour;
    c.font='bold '+size+'px monospace';c.textAlign=align;
    c.fillText(str,x,y,width);
  }
  function bar(x,y,width,height,colour){
    c.fillStyle=colour;c.fillRect(x,y,width,height);
  }
  function line(points,colour,weight=1,fill=false){
    c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(fill){c.fillStyle=colour;c.fill();}
    else{c.strokeStyle=colour;c.lineWidth=weight;c.stroke();}
  }
  function ring(x,y,r,colour,weight=1){
    c.strokeStyle=colour;c.lineWidth=weight;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.stroke();
  }
  function panel(x,y,width,height,accent=ice,bg=glass){
    const p=[x,y,x+width,y,x+width,y+height-10,x+width-10,y+height,x,y+height,x,y];
    line(p,bg,1,true);line(p,border);
    bar(x,y,38,3,accent);
  }
  function meter(x,y,width,f,colour,height=5){
    bar(x,y,width,height,'#294454');bar(x,y,width*clamp(f,0,1),height,colour);
  }
  function glyph(type,x,y,r,colour,weight=1.8){
    const left=x-r,right=x+r,top=y-r,base=y+r;
    switch(type){
      case 'fighter':line([left,base,x,top,right,base,x,y+r*.5,left,base],colour,weight);break;
      case 'ark':line([left,top,left,base,right,base,right,top],colour,weight);bar(x-2,top,4,r*1.4,colour);break;
      case 'packet':line([left,top,right,top,right,base,left,base,left,top,left,base,right,top],colour,weight);break;
      case 'berth':ring(x,y,r,colour,weight);bar(x-2,y-2,4,4,colour);break;
      case 'salvage':line([left,y,right,y],colour,weight);line([x,top,x,base],colour,weight);break;
      default:line([x,top,right,y,x,base,left,y,x,top],colour,weight);
    }
  }
  function bracket(x,y,r,colour){
    for(const i of [-1,1])for(const j of [-1,1])
      line([x+i*r,y+j*r*.45,x+i*r,y+j*r,x+i*r*.45,y+j*r],colour,2.5);
  }
  function contacts(b){
    const list=[];
    for(const s of b.ships){
      if(s===b.player||!live(s))continue;
      const home=s===b.home,enemy=!friend(s),packet=s===b.convoy;
      const cmd=home?'dock':(enemy?'target:':'protect:')+s.id;
      list.push({pos:home?b.gate:s.pos,cmd,name:home?homeName(b):callsign(s),
        selected:s.id===b.target,home,enemy,ship:s,type:packet?'packet':s.hull,
        colour:enemy?red:home?mint:packet?amber:ice});
    }
    for(const item of b.wrecks)list.push({pos:item.pos,cmd:'salvage:'+item.id,
      name:'Salvage',type:'salvage',colour:amber});
    return list;
  }
  function sights(b,camera,marks,dock){
    const x=w/2,y=h/2,selected=threat(b);
    const projection=new Vector3();
    // Behind-camera points need camera-local signs, not the mirrored NDC.
    function project(pos,priority){
      projection.fromArray(pos).applyMatrix4(camera.matrixWorldInverse);
      const behind=projection.z>=0;
      if(!behind)projection.applyMatrix4(camera.projectionMatrix);
      const dx=projection.x*x,dy=-projection.y*y;
      const mag=Math.max(Math.abs(dx)/(x-78),Math.abs(dy)/(y-172));
      if(!behind&&mag<=1)return [x+dx,y+dy,false];
      if(!priority)return null;
      if(mag<1e-6)return [x,h-172,true];
      return [x+dx/mag,y+dy/mag,true];
    }
    c.save();c.shadowColor='#020810';c.shadowBlur=3;
    if(opts.markers!==false){
      for(const m of marks){
        if(m.selected||m.home)continue;
        const q=project(m.pos,false);
        if(!q||Math.hypot(q[0]-x,q[1]-y)<34)continue;
        glyph(m.type,q[0],q[1],m.type==='fighter'?5:8,m.colour);
      }
    }
    const returning=b.assist==='dock';
    const seeking=b.assist==='salvage';
    let mark;
    if(returning)mark=marks.find(m=>m.home);
    else if(seeking)mark=marks.find(m=>m.cmd==='salvage:'+b.wreckTarget)??
      marks.filter(m=>m.type==='salvage').sort((a,d)=>distance(b.player.pos,a.pos)-distance(b.player.pos,d.pos))[0];
    else if(selected)mark=marks.find(m=>m.selected);
    else mark=marks.find(m=>m.home);
    if(mark){
      const lock=mark.selected&&selected?.systems[b.subsystem];
      // Lead to the entry side before pointing through the aperture.
      // Do not move the actual gate marker or the tactical contact.
      const outer=mark.home&&dock&&(dock.stage==='route'||dock.stage==='clear'||dock.axial<=0);
      const pos=lock?reticle(b,selected):outer?dock.marker:mark.pos;
      const [a,d,edge]=project(pos,true);
      const colour=lock?amber:outer?ice:mark.colour;
      if(edge){
        const angle=Math.atan2(d-y,a-x);
        c.save();c.translate(a,d);c.rotate(angle);
        line([12,0,-7,-8,-3,0,-7,8],colour,1,true);
        c.restore();
      }else{
        bracket(a,d,lock?13:23,colour);
        if(lock)ring(a,d,5,colour,1.5);
      }
      const desc=lock?unitName(b.subsystem):outer?'OUTER MARKER':mark.name.toUpperCase();
      const captionY=Math.abs(a-x)<134&&Math.abs(d-36-y)<24?d+36:d-36;
      text(desc+'  '+range(distance(b.player.pos,pos)),clamp(a,124,w-124),captionY,15,colour,'center',222);
    }
    ring(x,y,13,'#eaffffd4',1.5);
    for(const i of [-1,1])bar(x+18*i-4,y-1,8,2,ice);
    bar(x-1,y-1,3,3,white);c.restore();
  }
  function playerPanel(b){
    const s=b.player,heavy=s.hull!=='fighter',hp=s.hp/s.maxHp;
    panel(18,18,289,96,vital(hp));
    text(label(s).toUpperCase(),34,43,20,white,'left',164);
    text(b.career?'CAREER':'ACADEMY',290,43,14,ice,'right');
    text('HULL   '+pct(hp),34,70,15,vital(hp));
    text('CELL   '+Math.floor(s.energy)+' / '+s.maxEnergy,291,70,14,ice,'right');
    meter(34,90,105,hp,vital(hp),6);meter(158,90,133,s.energy/s.maxEnergy,ice,6);

    const y=h-(heavy?178:128), x=34;
    panel(18,y,302,heavy?123:73,ice);
    if(heavy){
      text('SHIELDS   '+s.shieldMode.toUpperCase(),x,y+20,15,white);
      const field=s.deflectUntil>b.tick?'DEFLECTING':s.deflectReady>b.tick?
        Math.ceil((s.deflectReady-b.tick)/120)+'s':'READY';
      text(field,304,y+20,14,s.deflectUntil>b.tick?amber:mint,'right');
      s.shields.forEach((value,i)=>{
        const a=x+139*(i%2),d=y+43+26*Math.floor(i/2),f=value/s.shieldMax;
        text(SECTORS[i].toUpperCase(),a,d,13,s.shieldMode===SECTORS[i]?amber:dim);
        text(pct(f),a+125,d,13,vital(f),'right');
        meter(a,d+9,125,f,vital(f));
      });
    }else{
      const f=s.shields[0]/s.shieldMax;
      text('SHIELD',x,y+22,15,dim);text(pct(f),x+105,y+22,15,vital(f),'right');
      meter(x,y+43,105,f,vital(f),6);
      text('BOOST',x+143,y+22,15,dim);text(pct(s.fuel/100),304,y+22,15,ice,'right');
      meter(x+143,y+43,127,s.fuel/100,ice,6);
    }
  }
  function targetPanel(b){
    const docking=b.assist==='dock',target=docking?null:threat(b),x=w-307;
    panel(x,18,289,96,target?red:ice);
    if(!target){
      text(docking?'DOCK GUIDANCE':'NO TARGET',x+16,43,19,docking?mint:dim);
      text(homeName(b).toUpperCase(),x+16,71,14,mint);
      text(range(distance(b.player.pos,b.gate)),w-34,71,14,mint,'right');
      text(b.home.hp>0?bearing(b.player,b.gate):'OFFLINE',x+16,94,14);
      return;
    }
    const system=target.systems[b.subsystem];
    const pos=reticle(b,target),dist=distance(b.player.pos,pos);
    const inc=system?system.hp/system.max:target.hp/target.maxHp;
    text(callsign(target).toUpperCase(),x+16,42,18,red,'left',165);
    text(range(dist),w-34,42,15,white,'right');
    text(system?unitName(b.subsystem):'HULL',x+16,67,15,system?amber:dim,'left',76);
    text(inc?pct(inc):'OFF',x+138,67,14,vital(inc),'right');
    text(bearing(b.player,pos),w-34,67,14,white,'right');
    meter(x+16,89,130,inc,vital(inc));
    const f=Math.min(...target.shields)/target.shieldMax;
    text('LOW SH '+pct(f),w-34,91,13,vital(f),'right');
  }
  function helm(b){
    const s=b.player,x=w/2,y=h-125;
    panel(x-237,y,474,70,s.boosting?amber:ice);
    text(Math.round(s.speed)+' m/s',x-220,y+22,20,s.boosting?amber:white);
    text(s.precision?'FINE 100':'THR '+pct(s.throttle),x-220,y+47,14,s.precision?mint:dim);
    meter(x-146,y+44,40,s.throttle,ice);
    text(s.battery.toUpperCase(),x,y+21,18,amber,'center');
    text('RANGE '+range(BATTERIES[s.battery].range),x,y+47,14,dim,'center');
    text('TORPEDO ×'+s.ammo,x+221,y+21,16,s.ammo?white:red,'right');
    text('BOOST '+pct(s.fuel/100),x+221,y+47,14,ice,'right');
  }
  function approachPanel(b,d,pad){
    const assisted=b.assist==='dock', heavy=b.player.hull!=='fighter';
    const x=34,r=291,y=126;
    const warn=d.recent||d.reason==='berth'||d.reason==='closed';
    const clearing=!b.cleared&&!warn;
    const colour=warn?d.reason==='cancel'?amber:red:assisted?mint:d.reason?amber:mint;
    const phase=d.recent&&d.reason!=='cancel'?'REJECTED':assisted?'AUTO':'MANUAL';
    const closing=d.closing>0, valid=closing&&d.closing<=200;
    // Indicate the measured quantity used by the crossing rule. The
    // speedometer at the foot of the HUD instead shows total speed.
    panel(18,y,289,155,colour);
    text(homeName(b).toUpperCase(),x,y+19,15,white);
    text(phase,r,y+19,14,colour,'right');
    text(clearing?'Launch range  '+Math.floor(400-d.clearance)+' / 400 m':d.message,x,y+42,15,colour,'left',257);
    if(clearing)meter(x,y+56,257,1-d.clearance/400,ice,3);
    else bar(x,y+55,257,1,border);
    text(closing?'CLOSING':d.closing<0?'OUTBOUND':'STOPPED',x,y+72,13,dim);
    const departing=clearing||d.stage==='route';
    text(Math.ceil(Math.abs(d.closing))+(departing?'':' / 200')+' m/s',r,y+72,14,
      departing?white:valid?mint:amber,'right');
    if(departing){
      text('OUTER MARKER',x,y+92,13,dim);
      text(bearing(b.player,d.marker),r,y+92,14,ice,'right');
    }else{
      text('APPROACH',x,y+92,13,dim);
      text((b.player.speed?d.approach.toFixed(1)+'°':'—')+' / <45°',r,y+92,14,
        closing&&d.drift<d.closing?mint:amber,'right');
    }
    text('OFFSET',x,y+112,13,dim);
    text(d.offset.toFixed(1)+' / <'+d.limit.toFixed(1)+' m',r,y+112,14,d.offset<d.limit?mint:amber,'right');
    text((pad?'L3':key('dock'))+(assisted?' CANCEL':' AUTO DOCK'),x,y+137,14,ice,'left',122);
    if(heavy&&!assisted)text('HOLD '+(pad?'LB+RB':key('brake'))+' FINE',r,y+137,14,
      b.player.precision?mint:ice,'right',128);
    else text(range(distance(b.player.pos,b.gate)),r,y+137,14,mint,'right');
  }
  function wingPanel(b,marks){
    const p=b.player,heavy=p.hull!=='fighter';
    const x=w-320,y=h-(heavy?178:128);
    const losses=Object.values(p.systems).filter(v=>v.hp===0);
    panel(x,y,302,heavy?123:73,losses.length?red:mint);
    text('WING   '+b.wing.toUpperCase(),x+16,y+21,15,mint,'left',188);
    const wing=b.ships.find(s=>s.wingman&&live(s));
    const state=wing?(wing.returning?'INBOUND':'#'+number(wing)+' '+pct(wing.hp/wing.maxHp)):'NO ESCORT';
    text(state,w-34,y+21,13,wing?vital(wing.hp/wing.maxHp):dim,'right');
    if(heavy){
      const turrets=p.turrets.map(m=>{
        if(p.systems[m.id]?.hp===0)return '×';
        const target=find(b,m.target);
        return target?number(target):'–';
      });
      text('TURRETS   '+p.mode.toUpperCase(),x+16,y+48,14,dim);
      text(turrets.join(' '),w-34,y+48,14,white,'right');
      const units=Object.values(p.systems);
      text('SYSTEMS',x+16,y+73,13,dim);
      if(losses.length)text(losses.map(m=>unitName(m.id)).join(' · ')+' OFF',w-34,y+73,13,red,'right',194);
      else units.forEach((u,i)=>meter(x+95+i*178/units.length,y+71,175/units.length-3,u.hp/u.max,vital(u.hp/u.max)));
    }
    const row=y+(heavy?100:48);
    text('HOSTILE  '+marks.filter(m=>m.enemy).length,x+16,row,14,red);
    text('UNION  '+marks.filter(m=>m.ship&&!m.enemy&&m.type!=='berth').length,x+123,row,14,ice);
    text('LOOT  '+b.salvage.length,w-34,row,14,amber,'right');
  }
  function navPanel(b,pad){
    const x=w/2,goal=b.assist==='dock'?'DOCKING':b.assist==='attack'?'PURSUIT':
      b.assist==='salvage'?'RECOVERY':'MANUAL';
    const objective=b.objective||b.scenario;
    panel(x-288,18,576,68,amber);
    text(b.world.toUpperCase()+'   /   '+b.difficulty.toUpperCase(),x-271,38,14,ice);
    text(goal,x+271,38,14,b.assist?amber:dim,'right');
    text(objective,x-271,63,16,white,'left',540);
    if((b.tick-b.player.lastHit)<18){
      const alpha=(18-(b.tick-b.player.lastHit))/18;
      bar(0,0,5,h,'rgba(255,60,80,'+alpha+')');bar(w-5,0,5,h,'rgba(255,60,80,'+alpha+')');
    }
    const event=b.log.findLast(e=>b.tick-e.tick<270&&
      (e.type==='salvage'||e.type==='disabled'||e.type==='arrival'||e.type==='destroyed'));
    if(event){
      const s=b.ships.find(ship=>ship.id===event.id);
      const message=event.type==='salvage'?'SALVAGE RECOVERED':event.type==='arrival'?'CONVOY SAFE':
        (s?callsign(s):event.id).toUpperCase()+'   /   '+
          (event.type==='disabled'?unitName(event.system)+' OFFLINE':'DESTROYED');
      const colour=s&&friend(s)&&event.type!=='arrival'?red:amber;
      panel(x-169,97,338,34,colour);text(message,x,115,14,colour,'center',314);
    }
    const heavy=b.player.hull!=='fighter';
    const tag=heavy?'    '+key('battery')+' Battery    '+key('turret')+' Turrets    '+key('shield')+' Shield    '+key('brake')+' Fine':'';
    const help=pad?'VIEW  Tactical orders     →  Target     ↑  Subsystem     ↓  Wing     R3  Approach     L3  Dock     RT  Fire     X  Torpedo'+
      (heavy?'     LB+RB  Fine':''):
      [key('map')+' Orders',key('target')+' Target',key('subsystem')+' System',key('wing')+' Wing',key('assistFleet')+' Approach',
        key('salvage')+' Salvage',key('dock')+' Dock',key('fire')+' Fire',key('secondary')+' Torpedo'].join('    ')+tag;
    bar(0,h-39,w,39,glass);bar(0,h-39,w,1,border);
    text(help,x,h-19,15,ice,'center',w-32);
  }
  function draw(b,camera){
    setup();
    const marks=contacts(b);
    const pad=document.body?.classList.contains('pad-active');
    const info=dockingInfo(b);
    const show=b.assist==='dock'||info.recent||info.reason==='berth'||!b.assist&&
      (!b.cleared||b.player.precision||distance(b.player.pos,b.gate)<1400&&(info.closing>0||!threat(b)));
    sights(b,camera,marks,show?info:null);
    playerPanel(b);targetPanel(b);
    wingPanel(b,marks);helm(b);navPanel(b,pad);
    if(show)approachPanel(b,info,pad);
  }

  // The order grid and contact chart share one focus list. Pad and keyboard
  // can reach co-located targets even if their glyphs overlap on screen.
  function actionButton(x,y,width,height,cmd,name,badge,colour=ice){
    const selected=focus===buttons.length;
    buttons.push({x,y,width,height,cmd});
    bar(x,y,width,height,selected?colour:'#122e42');
    bar(x,y,3,height,colour);
    text(name,x+12,y+height/2,15,selected?deep:white,'left',width-(badge?62:24));
    if(badge)text(badge,x+width-10,y+height/2,14,selected?deep:colour,'right',38);
  }
  function mapOrders(b,x,y,width){
    const heavy=b.player.hull!=='fighter';
    const col=(width-10)/2;
    text('HELM   /   SELECT AN ORDER TO RESUME',x,y+9,15,ice);
    const commands=['resume','target','subsystem','assistFleet','dock','salvage'];
    if(heavy)commands.push('battery','shield','turret','wing');
    commands.forEach((name,i)=>{
      const cancel=name==='dock'&&b.assist==='dock'||name==='assistFleet'&&b.assist==='attack';
      const title=cancel?'Cancel assist':displayName(name);
      actionButton(x+(i%2)*(col+10),y+27+Math.floor(i/2)*38,col,32,name==='resume'?null:name,title,
        name==='resume'?'':key(name),name==='dock'?mint:name==='salvage'?amber:ice);
    });
    const top=y+38+Math.ceil(commands.length/2)*38;
    text('SQUADRON   /   '+b.wing.toUpperCase(),x,top+9,15,mint);
    WING_ORDERS.forEach((name,i)=>{
      actionButton(x+(i%2)*(col+10),top+27+Math.floor(i/2)*35,col,30,'wing:'+name,name.toUpperCase(),
        b.wing===name?'●':'',mint);
    });
    const base=top+216;
    const hangar=b.carrier.hangar;
    const deck=!live(b.carrier)?'LOST':b.carrier.systems.launch?.hp===0?'BAY DISABLED':'STATION KEEPING';
    text('DAWN ARK    /    '+deck,x,base,14,dim);
    text('Ready '+hangar.available.length+'   Flying '+hangar.airborne.length+'   Inbound '+
      hangar.recovery.length+'   Lost '+hangar.destroyed.length,x,base+23,14,white);
    const guard=find(b,b.protect);
    text('GUARD   '+(guard?callsign(guard).toUpperCase():'UNAVAILABLE'),x,base+48,14,ice,'left',width-160);
    text('SALVAGE   '+b.salvage.length,x+width,base+48,14,amber,'right');
    if(heavy){
      text('Green slip · enter from marker at ≤200 m/s and <45°',x,base+76,14,mint,'left',width);
    }else{
      const target=threat(b);
      text('LOCK   '+(target?callsign(target).toUpperCase():'NONE')+
        (b.subsystem?'   /   '+unitName(b.subsystem):''),x,base+82,15,red);
      text('Enter '+homeName(b)+' straight on at 200 m/s or less.',x,base+109,14,dim,'left',width);
    }
  }
  function chart(b,x,y,width,height){
    const marker=dockingInfo(b).marker;
    const marks=contacts(b),positions=[b.player.pos,marker,...marks.map(m=>m.pos)];
    if(b.convoy?.end)positions.push(b.convoy.end);
    const extents=k=>{
      const values=positions.map(p=>p[k]),min=Math.min(...values),max=Math.max(...values);
      return [(min+max)/2,max-min];
    };
    const [cx,dx]=extents(0),[cz,dz]=extents(2);
    const factor=Math.min((width-100)/Math.max(800,dx),(height-95)/Math.max(800,dz));
    const project=p=>[x+width/2+(p[0]-cx)*factor,y+height/2+(p[2]-cz)*factor];
    panel(x,y,width,height,ice,'#081d30');
    const spacing=factor*(factor>.15?500:factor>.045?1000:5000);
    for(let i=x+width/2%spacing;i<x+width;i+=spacing)bar(i,y+2,1,height-4,'#14354b');
    for(let i=y+height/2%spacing;i<y+height;i+=spacing)bar(x+2,i,width-4,1,'#14354b');
    text('N ↑    GRID '+range(spacing/factor),x+15,y+19,13,dim);
    text('ALT   '+range(b.player.pos[1]),x+width-15,y+19,13,ice,'right');
    const [a,d]=project(b.player.pos);
    const [mx,my]=project(marker),[gx,gy]=project(b.gate);
    // Both fixed bays face north. Point from the outer marker towards
    // the assigned gate, without creating an extra selectable contact.
    ring(mx,my,5,mint);
    line([mx,my,gx,gy],mint,1.3);
    if(gy-my>34)line([mx-5,my+12,mx,my+18,mx+5,my+12],mint,2);
    const [e,f]=project(point(b.player,[0,0,-300]));
    line([a,d,e,f],white,2);
    const t=threat(b);
    if(t)line([a,d,...project(t.pos)],'#b34a67',1.6);
    if(b.convoy&&live(b.convoy)&&b.convoy.end){
      line([...project(b.convoy.pos),...project(b.convoy.end)],amber,2);
      ring(...project(b.convoy.end),10,amber);
    }
    const labels=[[a-13,d+12,a+13,d+26]];
    let detail;
    for(const m of marks){
      const [px,py]=project(m.pos);
      const selected=focus===buttons.length;
      buttons.push({x:px-12,y:py-12,width:24,height:24,cmd:m.cmd});
      const radius=m.type==='fighter'?6:9;
      glyph(m.type,px,py,radius,m.colour);
      if(m.selected)ring(px,py,15,red);
      if(selected){bracket(px,py,20,white);detail=m;}
      if(m.ship&&m.type!=='fighter'){
        // Leave crowded contacts unlabelled if neither side is free.
        // Pointer and keyboard focus still resolve their full identities.
        for(const side of [1,-1]){
          const l=side===1?px+14:px-119;
          if(l<x+5||l+105>x+width-5||labels.some(([a,d,e,f])=>l<e&&l+105>a&&py-8<f&&py+8>d))continue;
          labels.push([l,py-8,l+105,py+8]);
          text(m.type==='packet'?'CONVOY':m.name.toUpperCase(),l,py,12,m.colour,'left',105);
          break;
        }
      }
    }
    ring(a,d,6,white,3);
    text('YOU',a,d+18,13,white,'center');
    const action=detail?.enemy?'TARGET':detail?.home?'DOCK':detail?.type==='salvage'?'RECOVER':'GUARD';
    if(detail){
      const hp=detail.ship?'   '+pct(detail.ship.hp/detail.ship.maxHp)+' HULL':'';
      text(action+'   /   '+detail.name.toUpperCase()+'    '+range(distance(b.player.pos,detail.pos))+
        '    '+bearing(b.player,detail.pos)+hp,x+14,y+height-18,15,detail.colour,'left',width-26);
    }else text('Pick a hostile to target, ally to guard or wreck to recover.',x+15,y+height-18,14,dim,'left',width-30);
    const icons=[['fighter','Fighter',ice],['capital','Heavy',red],['ark','Carrier',mint],
      ['berth','Slip',ice],['packet','Convoy',amber],['salvage','Wreck',amber]];
    icons.forEach(([type,name,colour],i)=>{
      const px=x+12+i*width/icons.length;
      glyph(type,px,y+height+22,7,colour);text(name,px+15,y+height+22,13,dim);
    });
  }
  function paint(){
    setup();buttons=[];
    const b=paused;
    const width=Math.min(1480,w-68),left=(w-width)/2,top=(h-654)/2;
    const side=Math.min(482,width*.4),chartWidth=width-side-34;
    bar(0,0,w,h,'rgba(3,13,26,.96)');
    text('FLEET   /   TACTICAL',left,top+20,25);
    text('PAUSED   ·   '+b.world.toUpperCase(),left+width,top+20,16,amber,'right');
    text(b.objective,left,top+50,16,ice,'left',width-30);
    mapOrders(b,left+chartWidth+34,top+80,side);
    chart(b,left,top+80,chartWidth,497);
    bar(left,top+623,width,1,border);
    text('↑ ↓  Move     ← →  Step     ENTER / A  Send and resume     ESC / Back  Pause menu',left,top+645,15,white);
  }
  function hit(event){
    const r=canvas.getBoundingClientRect();
    const x=(event.clientX-r.left)*w/r.width,y=(event.clientY-r.top)*h/r.height;
    return buttons.findIndex(b=>x>=b.x&&x<b.x+b.width&&y>=b.y&&y<b.y+b.height);
  }
  let press=null;
  function down(event){
    if(event.button!==0||press)return;
    const index=hit(event);
    if(index<0)return;
    focus=index;
    press={id:event.pointerId,index};
    canvas.setPointerCapture?.(event.pointerId);
    paint();
  }
  function release(event){
    if(!press||press.id!==event.pointerId)return;
    const selected=press.index;
    press=null;
    if(event.type==='pointerup'&&hit(event)===selected)onOrder(buttons[selected].cmd);
  }
  function move(event){
    if(press)return;
    const index=hit(event);
    canvas.style.cursor=index<0?'default':'pointer';
    if(index>=0&&index!==focus){focus=index;paint();}
  }
  function step(delta){
    focus=(focus+delta+buttons.length)%buttons.length;
    paint();
  }
  function keyboard(event){
    if(event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey||event.code===opts.keys.map)return;
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[event.code];
    if(delta)step(delta);
    else if(event.code==='Enter'&&!event.repeat)onOrder(buttons[focus].cmd);
    else return;
    event.preventDefault();
    event.stopPropagation(); // A rebound Enter must not also fire upon resume.
  }
  function padMap({nav,horizontal,pressed}){
    if(!paused)return;
    if(nav||horizontal)step(nav?2*nav:horizontal);
    else if(pressed.has('use'))onOrder(buttons[focus].cmd);
  }
  const handlers={pointerdown:down,pointerup:release,pointercancel:release,lostpointercapture:release,pointermove:move};
  function map(b){
    if(b!==paused){
      closeMap();
      paused=b;focus=0;
      canvas.style.pointerEvents='auto';canvas.style.touchAction='none';
      canvas.setAttribute('aria-label','Fleet chart. Arrows move selection. Enter sends the order and resumes flight.');
      for(const [event,fn] of Object.entries(handlers))canvas.addEventListener(event,fn);
      document.addEventListener('keydown',keyboard);
    }
    paint();
  }
  function closeMap(){
    if(!paused)return;
    for(const [event,fn] of Object.entries(handlers))canvas.removeEventListener(event,fn);
    document.removeEventListener('keydown',keyboard);
    if(press&&canvas.hasPointerCapture?.(press.id))canvas.releasePointerCapture(press.id);
    press=paused=null;buttons=[];
    canvas.style.cursor=canvas.style.pointerEvents=canvas.style.touchAction='';
    canvas.setAttribute('aria-label','Flight instruments');
  }
  return {draw,map,closeMap,padMap};
}
