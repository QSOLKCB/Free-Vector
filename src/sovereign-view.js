// SPDX-License-Identifier: Apache-2.0
// Dispatch instruments observe the live flight. Neither the readouts nor the
// radio can file a record. Only the independently replayed tape can do so.
import {Vector3} from '../vendor/three/three.core.min.js';
import {SYSTEMS} from './stellar.js';
import {shortKey} from './controls.js';
import {dockingInfo} from './capital.js';
import {MAX_TICKS} from './sovereign-flight.js';
import {point,unrotate} from './carrier.js';
import {HULLS} from './capital-hulls.js';
import {CAPTAIN_HULLS} from './fleet.js';
import {SECTORS} from './capital-combat.js';

const sky='#83ecff', mint='#79ffd0', gold='#ffc069', red='#ff8290', white='#edfbff';
const ink='#031320', line='#456477', dim='#b0c9d7', panel='#071927ed';
const tau=Math.PI*2;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const pct=ratio=>Math.ceil(clamp(ratio)*100)+'%';
const range=d=>d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m';
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const distance=(a,b)=>Math.hypot(...sub(a,b));
const live=ship=>ship.hp>0&&!ship.retired;
const hullName=p=>CAPTAIN_HULLS[p.airframe]?.name??HULLS[p.hull].name;
const health=f=>f>.62?mint:f>.3?gold:red;
const pair=n=>String(n).padStart(2,'0');
const clock=t=>pair(Math.floor(t/7200))+':'+pair(Math.floor(t/120)%60);
const targetOf=b=>b.ships.find(ship=>ship.id===b.target&&live(ship));

export function flightTelemetry({flight:s,operation,practice}){
  const {tick,status,stage,hold,objective,goal,steps,events,guide,reason,surface}=s;
  const {player:ship}=s.battle;
  return {mode:'campaign',op:operation.id,practice,system:operation.system,tick,status,stage,hold,
    objective,goal,steps,events,guide,reason,surface,ship,pos:ship.pos,q:ship.q,speed:ship.speed};
}

// The onboard receiver keys a short call sign for each relay. Its three
// notes identify the chapter and handoff. The text is the full transmission.
// Use the normal radio level, mute, pause and maximum active voice count.
const calls=new WeakMap();
export function dispatchCall(audio,chapter,stage){
  if(!audio.active||!audio.radio||audio.voices.size>=20)return;
  const c=audio.context,key=chapter*4+stage;
  let bank=calls.get(c);
  if(!bank)calls.set(c,bank=new Map());
  if(!bank.has(key)){
    const rate=24000,buffer=c.createBuffer(1,rate*.65,rate),out=buffer.getChannelData(0);
    let seed=17,phase=0;
    const notes=[440+chapter*22,660+stage*33,880-chapter*22];
    for(let i=0;i<out.length;i++){
      const t=i/rate,beat=Math.min(2,Math.floor(t/.14)),age=t-.14*beat;
      phase+=tau*(notes[beat]+24*Math.exp(-40*age))/rate;
      const amp=Math.min(1,age*95)*Math.exp(-12*age);
      seed=Math.imul(1664525,seed)+1013904223>>>0;
      const wash=(seed/4294967296-.5)*.025;
      out[i]=amp*(.134*Math.sin(phase)+.05*Math.sin(2.01*phase)+wash);
    }
    bank.set(key,buffer);
  }
  const voice=c.createBufferSource();
  voice.buffer=bank.get(key);
  voice.connect(audio.radio);
  audio.voices.add(voice);
  voice.onended=()=>{voice.disconnect();audio.voices.delete(voice);};
  voice.start();
}

// Return a point in safe display coordinates for a visible marker, or a
// cue along its bearing. Avoid mirroring signs for targets behind the pilot.
export function projectSignal(pos,camera,w,h,margin){
  const p=new Vector3(...pos).applyMatrix4(camera.matrixWorldInverse);
  const behind=p.z>=0;
  if(!behind)p.applyMatrix4(camera.projectionMatrix);
  const x=p.x*w/2,y=-p.y*h/2;
  const r=Math.max(Math.abs(x)/(w/2-42),Math.abs(y)/(h/2-margin));
  if(!behind&&r<=1)return [w/2+x,h/2+y,false];
  if(r<1e-6)return [w-42,h/2,true];
  return [w/2+x/r,h/2+y/r,true];
}

export function campaignDisplay(canvas,opts){
  const ctx=canvas.getContext('2d');
  const key=name=>shortKey(opts.keys[name]);
  let w,h,narrow;
  const cue=new WeakMap();
  function sound(audio,s,op){
    if(cue.get(s)!==s.stage){
      cue.set(s,s.stage);
      dispatchCall(audio,op.chapter,s.stage);
    }
    if(audio.fleet)return audio.fleet(s.battle);
    for(const e of s.battle.events){
      if(e.type==='fire'&&e.id!==s.battle.player.id)continue;
      audio.cue(e.type==='destroyed'?'destroy':e.type==='salvage'?'pickup':e.type==='disabled'?'impact':e.type,e);
    }
  }
  function setup(){
    const ratio=Math.min(devicePixelRatio,2);
    const scale=Math.min(1.85,Math.max(innerWidth/1250,Math.min(.9,innerWidth/540)),innerHeight/680);
    w=innerWidth/scale;h=innerHeight/scale;
    narrow=w<1050;
    const width=Math.round(innerWidth*ratio),height=Math.round(innerHeight*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    ctx.setTransform(scale*ratio,0,0,scale*ratio,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.textBaseline='middle';ctx.lineJoin='round';
  }
  function text(str,x,y,size=14,c=white,align='left',limit=w,face='monospace'){
    ctx.textAlign=align;ctx.fillStyle=c;ctx.font='bold '+size+'px '+face;
    ctx.fillText(str,x,y,limit);
  }
  function rect(x,y,W,H,c){ctx.fillStyle=c;ctx.fillRect(x,y,W,H);}
  function path(points,c,filled=false,width=1.5){
    ctx.beginPath();
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
    if(filled){ctx.fillStyle=c;ctx.fill();}
    else{ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke();}
  }
  function arc(x,y,r,c,width=1,start=0,stop=tau){
    ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=width;
    ctx.arc(x,y,r,start,stop);ctx.stroke();
  }
  function glass(x,y,W,H,c){
    const right=x+W,bottom=y+H;
    const shape=[x,y,right,y,right,bottom-13,right-13,bottom,x,bottom,x,y];
    path(shape,panel,true);path(shape,line,false,1);
    rect(x,y,4,H,c);
    for(let i=0;i<3;i++)rect(right-10-i*6,y+6,3,3,c);
  }
  function meter(x,y,W,f,c){
    rect(x,y,W,5,line);
    rect(x,y,W*clamp(f),5,c);
  }
  function brackets(x,y,r,colour){
    for(const i of [1,-1])for(const j of [1,-1])
      path([x+i*r*.42,y+j*r,x+i*r,y+j*r,x+i*r,y+j*.42*r],colour,false,2);
  }
  function signal(goal,s,camera,colour,dock){
    const b=s.battle,p=b.player;
    const outer=dock&&(dock.axial<=0||dock.stage==='route'||dock.stage==='clear');
    const marker=outer?dock.marker:goal.pos;
    const selected=targetOf(b);
    const module=selected?.systems[b.subsystem];
    const [x,y,edge]=projectSignal(marker,camera,w,h,narrow?Math.min(310,h*.36):204);
    ctx.save();ctx.shadowColor=ink;ctx.shadowBlur=3;
    if(opts.markers!==false){
      for(const ship of b.ships){
        if(ship===p||!live(ship)||ship===selected)continue;
        const [a,d,hidden]=projectSignal(ship.pos,camera,w,h,162);
        if(hidden||Math.hypot(a-x,d-y)<38)continue;
        const c=ship.side==='hostile'?red:ship===b.convoy?gold:sky;
        path([a-6,d-2,a,d+3,a+6,d-2],c,false,2);
      }
    }
    if(selected){
      const at=module?point(selected,module.pos):selected.pos;
      const [a,d,hidden]=projectSignal(at,camera,w,h,162);
      if(!hidden){
        brackets(a,d,14,red);
        if(module)arc(a,d,6,gold,1.7);
      }
    }
    ctx.save();ctx.translate(x,y);
    if(edge){
      ctx.rotate(Math.atan2(y-h/2,x-w/2));
      path([15,0,-8,-10,-4,0,-8,10],colour,true);
    }else{
      brackets(0,0,32,colour);
      arc(0,0,25,colour+'a0',1);
      if(s.hold>0)arc(0,0,25,mint,5,-tau/4,clamp(s.hold)*tau-tau/4);
    }
    ctx.restore();
    const mark=outer?'Outer fix':goal.name;
    const labelY=clamp(Math.abs(y-47-h/2)<25?y+47:y-47,143,h-(narrow?315:203));
    const a=clamp(x,141,w-141);
    rect(a-126,labelY-12,252,24,'#051322dd');
    text(mark+'  /  '+range(distance(p.pos,marker)),a,labelY,14,colour,'center',238);
    for(const i of [-1,1])rect(w/2+19*i-5,h/2-1,10,2,white);
    arc(w/2,h/2,8,white,1.5);
    rect(w/2-1.5,h/2-1.5,3,3,white);
    ctx.restore();
  }
  function dispatch(s,op,practice,dock){
    const {battle:b,goal:g,guide}=s;
    const body=SYSTEMS[op.system].body;
    const left=narrow?w*.42:Math.min(430,w*.34),right=w-left-50;
    glass(16,16,left,102,practice?sky:gold);
    text((practice?'ARCHIVE':'CH '+pair(op.chapter))+'  /  '+op.id.toUpperCase()+'  /  '+body.toUpperCase(),34,37,14,gold,'left',left-48);
    text(op.title,34,65,23,white,'left',left-32,'sans-serif');
    text(s.surface?'SURFACE':SYSTEMS[op.system].name.toUpperCase()+' ORBIT',34,97,13,dim,'left',left*.52);
    const leftTicks=Math.max(0,MAX_TICKS-s.tick);
    text('T−'+clock(Math.ceil(leftTicks/120)*120),left,97,15,leftTicks<3600?red:white,'right');
    if(s.surface&&!narrow){
      const altitude=Math.floor(b.player.pos[1]);
      text('ALT '+altitude+' m',left-82,97,13,altitude<110?red:dim,'right');
    }
    const X=left+34;
    glass(X,16,right,102,guide?mint:sky);
    text(guide?'GUIDANCE':'MANUAL',X+16,37,14,guide?mint:sky);
    const count=s.steps.length;
    const thickness=Math.min(64,(right-155)/count);
    for(let i=0;i<count;i++){
      const k=X+right-34-(count-i)*thickness;
      rect(k,35,thickness-5,5,i<s.stage?mint:i===s.stage?gold:line);
    }
    const dist=distance(b.player.pos,g.pos);
    const slow=g.maxSpeed&&b.player.speed>g.maxSpeed;
    const inside=dist<=g.radius;
    const denied=!dock&&s.tick<s.deniedUntil;
    const subtitle=denied?'Recovery locked · finish '+g.name:dock?dock.message:
      g.task.replace('R selects',key('subsystem')+' selects');
    text(subtitle,X+16,65,18,denied||dock?.recent?red:white,'left',right-30,'sans-serif');
    const status=dock?'Close '+Math.round(dock.closing)+' / 200 m/s  ·  Offset '+Math.ceil(dock.offset)+' / '+Math.floor(dock.limit)+' m':
      (inside&&slow?(guide?'Braking':'Slow down')+'  ·  ':'')+range(dist)+'  /  '+range(g.radius)+(g.maxSpeed?'  ·  Limit '+g.maxSpeed+' m/s':'')+
      (s.hold>0?'  ·  Hold '+pct(s.hold):'');
    text(status,X+16,96,14,inside&&slow&&!dock&&!guide?red:gold,'left',right-30);
    if(s.hold>0)meter(X+5,113,right-24,s.hold,mint);
  }
  function caption(s,op){
    const line=op.radio[s.stage]??('Control · Recover at '+s.goal.name+'. Only the dock can sign the handoff.');
    const split=line.indexOf(' · ');
    const speaker=split<0?'Uplink':line.slice(0,split);
    const script=split<0?line:line.slice(split+3);
    const W=narrow?w-32:Math.min(w-612,602);
    const x=(w-W)/2,y=h-(narrow?293:146);
    glass(x,y,W,94,sky);
    text('RX   /   '+speaker.toUpperCase(),x+17,y+20,14,sky,'left',W-164);
    const animated=opts.motion&&!opts.reducedMotion;
    for(let i=0;i<21;i++){
      const level=2+12*Math.sin(i*7.2+(animated?s.tick/32:0))**4;
      rect(x+W-129+i*4,y+20-level/2,2,level,sky);
    }
    // Keep all words visible even if the translated line is wider than
    // the free span between the helm and the traffic plot.
    const words=script.split(' ');
    let cut=0;
    while(cut<words.length-1&&words.slice(0,cut).join(' ').length<script.length/2)cut++;
    const lines=script.length<42?[script]:[words.slice(0,cut).join(' '),words.slice(cut).join(' ')];
    for(let i=0;i<lines.length;i++)
      text(lines[i],x+17,y+(lines.length===1?58:47)+i*22,16,white,'left',W-34,'sans-serif');
  }
  function helm(s){
    const p=s.battle.player;
    const x=33,y=h-187;
    const heavy=p.hull!=='fighter';
    const W=narrow?w*.5-24:270;
    glass(16,y,W,138,sky);
    text(hullName(p).toUpperCase(),x,y+20,14,sky,'left',W-50);
    text(Math.round(p.speed)+' m/s',x,y+47,22,white);
    text(p.precision?'FINE':p.boosting?'BOOST':'THR '+pct(p.throttle),x+W-34,y+47,14,dim,'right');
    text('HULL '+pct(p.hp/p.maxHp),x,y+75,14,health(p.hp/p.maxHp));
    text('CELL '+Math.floor(p.energy),x+W-34,y+75,14,sky,'right');
    meter(x,y+90,W-34,p.hp/p.maxHp,health(p.hp/p.maxHp));
    if(heavy){
      const bar=(W-34)/6;
      p.shields.forEach((v,i)=>{
        const shield=SECTORS[i];
        text(shield.slice(0,3).toUpperCase(),x+i*bar,y+110,11,shield===p.shieldMode?gold:dim);
        meter(x+i*bar,y+120,bar-5,v/p.shieldMax,health(v/p.shieldMax));
      });
    }else{
      text('SHIELD',x,y+116,13,dim);
      const f=p.shields[0]/p.shieldMax;
      meter(x+65,y+113,W-148,f,health(f));
      text(pct(f),x+W-34,y+116,13,health(f),'right');
    }
  }
  function scope(s){
    const b=s.battle,p=b.player,g=s.goal;
    const x=w-85,y=h-118,W=narrow?w*.5-24:270;
    glass(w-W-16,y-69,W,138,sky);
    const X=w-W;
    const ship=targetOf(b);
    const danger=b.ships.filter(a=>a.side==='hostile'&&live(a)).length;
    const wing=b.ships.find(a=>a.wingman&&live(a));
    const cap=W-150;
    text('RADAR / 4 KM',X,y-46,13,sky,'left',cap);
    text(danger?danger+' HOSTILE':'CLEAR',X,y-22,14,danger?red:mint,'left',cap);
    text(s.wing?'WING · '+(wing?pct(wing.hp/wing.maxHp):b.wing.toUpperCase()):'SOLO',X,y+3,13,dim,'left',cap);
    text(p.battery.toUpperCase()+' / T '+p.ammo,X,y+27,13,white,'left',cap);
    text('FUEL '+pct(p.fuel/100),X,y+46,13,dim,'left',cap);
    for(const r of [27,53])arc(x,y,r,line,1);
    path([x-53,y,x+53,y],line,false,1);path([x,y-53,x,y+53],line,false,1);
    path([x-40,y-35,x,y,x+40,y-35],'#8be3ff4a',false,1);
    function dot(pos,c,isGoal){
      const [a,alt,z]=unrotate(p.q,sub(pos,p.pos));
      const k=50/Math.max(4000,Math.hypot(a,z));
      const dx=x+a*k,dy=y+z*k,lift=clamp(alt*k,-9,9);
      path([dx,dy,dx,dy-lift],c,false,1);
      if(isGoal)brackets(dx,dy-lift,6,gold);
      else rect(dx-2.5,dy-lift-2.5,5,5,c);
    }
    for(const a of b.ships)if(a!==p&&live(a))dot(a.pos,a.side==='hostile'?red:a===b.convoy?gold:sky);
    dot(g.pos,gold,true);
    path([x,y-6,x-4,y+5,x+4,y+5],white,true);
    if(ship||b.convoy){
      const focus=ship??b.convoy;
      const module=ship?.systems[b.subsystem];
      const f=module?module.hp/module.max:focus.hp/focus.maxHp;
      const tint=ship?red:gold;
      const label=ship?hullName(ship)+'  /  '+(module?b.subsystem:'Hull'):s.escort?'Hauler clear':'Hauler';
      glass(w-284,128,268,48,tint);
      text(label,w-269,146,14,white,'left',178);
      text(pct(f),w-35,146,14,tint,'right');
      meter(w-269,159,232,f,tint);
    }
  }
  function draw(s,op,camera,practice){
    setup();
    const dock=s.goal.kind==='extract'?dockingInfo(s.battle):null;
    signal(s.goal,s,camera,dock?mint:s.hold>0?mint:gold,dock);
    dispatch(s,op,practice,dock);
    caption(s,op);
    helm(s);scope(s);
    const pad=document.body.classList.contains('pad-active');
    const prompts=pad?'R3 Guidance   ·   L3 Recovery   ·   Y Camera   ·   VIEW Orders   ·   START Pause':
      key('assistFleet')+' Guidance   ·   '+key('dock')+' Recovery   ·   '+key('camera')+' Camera   ·   '+key('map')+' Orders   ·   ESC Pause';
    rect(0,h-36,w,36,'#031422e6');
    text(prompts,w/2,h-18,14,white,'center',w-24);
  }
  return {draw,sound};
}
