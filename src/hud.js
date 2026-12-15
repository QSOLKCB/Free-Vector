import { merchantTraffic } from './merchant-traffic.js';
import { COMMODITIES } from './network.js';
import { MATERIALS } from './industry.js';
import { prospectHud } from './prospect-hud.js';
import { directedLane } from './orbital-layout.js';
import { WORLDS } from './worlds.js';
import { PLANETS } from './planets.js';
import { shortKey } from './controls.js';
import { airReport, CEILING } from './atmosphere.js';
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { OPERATIONS } from './sorties.js';
import {
  contactColor, pickupColor, weaponSlot, lockReadout, focusTarget, combatNotice,
  trafficGlyph, hostile, hostileColor, civilianColor, affiliation, incomingContact, objectivePriority, depthMarker, onStation,
} from './combat-instruments.js';
import { depthClearance } from './depths.js';
import { boxSweep } from './hull.js';
import { REGIONS } from './atlas.js';
import { tacticalChart, course, degrees, range } from './chart.js';
import { HZ, LIMITS } from './sim.js';

const ice='#8af9ff', white='#fcffff', amber='#ffbe56', dark='rgba(3,17,27,.78)';
const pad=n=>String(Math.floor(n)).padStart(2,'0');
export function instruments(canvas) {
  const c=canvas.getContext('2d');
  const {map,closeMap,padMap}=tacticalChart(canvas,c,setup,text,path,circle);
  let w,h,x,y,hit,damage,warn,kill,notice,down,pickup,hitId,reject;
  function reset(){closeMap();hit=damage=warn=kill=-500;notice=down=pickup=hitId=reject=null;}
  reset();
  function setup(chart=false) {
    const density=Math.min(devicePixelRatio,2);
    const scale=Math.min(1.6,Math.max(chart?0:.63,Math.min(innerHeight/760,innerWidth/1160)));
    if(canvas.width!==Math.round(innerWidth*density)||canvas.height!==Math.round(innerHeight*density)){
      canvas.width=Math.round(innerWidth*density);canvas.height=Math.round(innerHeight*density);
    }
    w=innerWidth/scale; h=innerHeight/scale; x=w/2;y=h/2;
    c.setTransform(density*scale,0,0,density*scale,0,0);
    c.clearRect(0,0,w,h);
    c.lineJoin='round';c.textBaseline='middle';
    return {w,h};
  }
  function text(t,a,b,size=14,color=white,align='left',width){
    c.font='bold '+size+'px monospace';
    c.textAlign=align;
    c.fillStyle=color;
    c.shadowColor='#03101c';c.shadowBlur=4;
    if(width)c.fillText(t,a,b,width);else c.fillText(t,a,b);
    c.shadowBlur=0;
  }
  function path(points,color,width=1,fill=false){
    c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(fill){c.fillStyle=color;c.fill();}
    else{c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  function circle(a,b,r,color,width=1,fill=false){
    c.beginPath();c.arc(a,b,r,0,Math.PI*2);
    if(fill){c.fillStyle=color;c.fill();}
    else{c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  function box(a,b,width,height){
    path([a,b,a+width,b,a+width,b+height-10,a+width-10,b+height,a,b+height],dark,1,true);
    path([a,b,a+width,b], '#b0eef698',1.5);
  }
  function bar(name,v,a,b,color){
    text(name,a,b,13);text(Math.ceil(v)+'%',a+173,b,14,color,'right');
    for(let i=0;i<16;i++){
      c.fillStyle='#385063';c.fillRect(a+i*11,b+12,9,5);
      c.fillStyle=color;c.fillRect(a+i*11,b+12,9*Math.max(0,Math.min(1,v*.16-i)),5);
    }
  }
  function canopy(combat,fit){
    for(const sign of [-1,1]){
      c.save();
      if(sign===1){c.translate(w,0);c.scale(-1,1);}
      const frame=[0,h*.13,w*.067,h*.63,w*.19,h*.91,w*.375,h*.96,w*.418,h,0,h];
      path(frame,'#0a1521',1,true);
      path(frame,'#455866',8);
      path(frame,'#263142',4);
      path([0,h*.34,w*.052,h*.65,w*.172,h*.926,w*.33,h*.973],'#354958',6);
      path([w*.082,h*.685,w*.127,h*.787],'#8ce8f1',2);
      path([w*.165,h*.88,w*.198,h*.934,w*.316,h*.968],'#c87551',3);
      for(let i=0;i<7;i++) path([w*(.22+i*.015),h*.963+i*3,w*(.212+i*.015),h*.983+i*3],'#273b4d',7);
      c.restore();
    }
    path([x-224,h,x-149,h-53,x+149,h-53,x+224,h],'#0a1724',1,true);
    path([x-224,h,x-149,h-53,x+149,h-53,x+224,h],'#667a84',4);
    if(combat){
      const primary=weaponSlot(combat,combat.primary);
      text((fit?fit.name.toUpperCase():'K  /  07')+'   •   '+primary.name+'   '+primary.ammo,x,h-25,15,ice,'center',314);
    }else text('K  /  07     •     PULSE   ∞',x,h-25,15,ice,'center');
  }
  function event(e,tick){
    if(e.type==='hit'&&!e.ally){hit=tick;hitId=e.id;}
    if(e.type==='deflect')reject={tick,message:'DEFLECTED  /  FIELD ACTIVE'};
    if(e.type==='unavailable'||e.type==='counter') reject={tick,message:e.name.toUpperCase()};
    if(e.type==='pickup') pickup=combatNotice(e,tick);
    if(e.type==='destroy'&&e.name) down=combatNotice(e,tick);
    if(e.type==='destroy') kill=tick;
    if(e.type==='impact') damage=tick;
    if(e.type==='discover'||e.type==='checkpoint')
      notice={tick,message:(e.type==='discover'?'FOUND   ':'PASSED   ')+e.name.toUpperCase()};
  }
  function operation(g,guidance,focus,region,opts) {
    const a=g.combat;
    const card=guidance?121:76;
    box(27,26,264,card);
    const title=g.mode==='living'?'Free flight':g.living?.title||OPERATIONS[g.mode]?.[0]||'Free flight';
    const prefix=g.under&&g.living.stage?g.living.stage+'/5  ·  ':'';
    const caption=g.career?PLANETS[g.career.planet].name+' · '+(g.orbit?.practice?'practice':g.career.mission?.kind??'freelance'):prefix+title;
    text(caption.toUpperCase(),42,47,16,white,'left',232);
    if(g.under?.inside){
      const u=g.under,f=u.facilities[u.near];
      text(f.rooms[u.node].name.toUpperCase(),42,74,14,ice,'left',158);
      text(u.assist.toUpperCase(),275,74,12,amber,'right');
    }else if(g.mode==='arcade'||g.under&&g.living.stage)text('STAGE  '+g.living.stage+'/5',42,74,14,ice);
    else if(g.living?.scenario==='survival')text('WAVE  '+g.living.wave,42,74,14,ice);
    else if(g.career)text('KILLS  '+a.airKills,42,74,14,ice,'left',92);
    else if(a.total)text('TARGETS  '+a.destroyed+'/'+a.total,42,74,14,ice);
    else text('SITES   '+g.discovered.length,42,74,14,ice);
    if(!g.under?.inside)text(g.route.length?'GATES  '+g.progress+' / '+g.route.length:region.toUpperCase(),275,74,13,ice,'right',122);
    if(guidance){
      const {bearing,distance}=course(g.pos,guidance.pos);
      const color=g.waypoint?ice:guidance.ally?civilianColor:amber;
      path([42,90,275,90],'#bdedff45');
      text((guidance.node&&guidance!==g.waypoint?'VIA   ':g.waypoint?'MARK   ':guidance.ally?'ALLY   ':'')+guidance.name.toUpperCase(),42,108,14,color,'left',230);
      text('BRG  '+bearing,42,131,13);
      text(distance,275,131,13,white,'right');
    }
    let top=card+35;
    if(focus){
      const locked=a.lock>=1;
      const lockColor=locked?pickupColor:ice;
      const armed=hostile(focus)||focus.rangeField;
      const tint=g.tick-hit<16&&hitId===focus.id?white:armed?hostileColor:contactColor;
      const extra=armed?(focus.maxShield?46:23):0;
      box(27,top,264,82+extra);
      text(focus.name.toUpperCase(),42,top+20,14,tint,'left',155);
      text(range(Math.hypot(...g.pos.map((v,i)=>focus.pos[i]-v))),275,top+20,13,white,'right');
      if(armed){
        text(affiliation(focus),42,top+42,13,hostileColor,'left',162);
        text(focus.shielded?'IMMUNE':(focus.state??'watch').toUpperCase(),275,top+42,13,white,'right',65);
        if(focus.maxShield){
          text('SHIELD '+focus.shield+' / '+focus.maxShield,42,top+65,13,ice);
          c.fillStyle='#385063';c.fillRect(166,top+62,109,5);
          c.fillStyle=ice;c.fillRect(166,top+62,109*focus.shield/focus.maxShield,5);
        }
        top+=extra;
      }
      text(focus.shielded?'FIELD ACTIVE':'HP '+focus.hp+' / '+focus.maxHp,42,top+46,14,focus.shielded?amber:white);
      text(lockReadout(a),275,top+46,14,lockColor,'right');
      for(const [start,fraction,color] of [[42,focus.hp/focus.maxHp,tint],[166,a.lock,lockColor]]){
        c.fillStyle='#385063';c.fillRect(start,top+60,109,5);
        c.fillStyle=color;c.fillRect(start,top+60,109*fraction,5);
      }
      top+=90;
    }
    if(g.career?.thermal){
      box(27,top,264,30);
      text(g.career.thermal.toUpperCase(),42,top+16,14,amber,"left",231);
      top+=36;
    }
    if(g.career&&!g.career.mission){
      const {receipt,signal,wreck}=g.career;
      const hint=shortKey(opts.keys?.port??'KeyN');
      const signalNow=signal??wreck;
      box(27,top,264,signalNow?80:30);
      text('['+hint+'] NEXT GATE',42,top+16,13,ice,'left',120);
      text('FLY IN TO DOCK',275,top+16,12,white,'right');
      if(signalNow){
        const {bearing,distance}=course(g.pos,signalNow.pos);
        const name=signal?signal.kind+' · '+signal.name:'Wreck salvage';
        text(name.toUpperCase(),42,top+41,14,amber,'left',231);
        const dy=Math.round(signalNow.pos[1]-g.pos[1]);
        text('BRG '+bearing+'   '+(dy>0?'+':'')+dy+' M',42,top+63,13,white);
        text(distance,275,top+63,13,white,'right');
      }
      top+=signalNow?86:36;
      if(receipt&&g.tick-receipt.tick<3*HZ){
        box(27,top,264,30);
        text(receipt.label.toUpperCase(),42,top+16,14,pickupColor,'left',231);
        top+=36;
      }
    }
    for(const item of [pickup,down,notice]){
      if(!item||g.tick-item.tick>=2*HZ)continue;
      box(27,top,264,30);
      text(item.message,42,top+16,14,item.color||amber,'left',231);
      top+=36;
    }
    return top;
  }

  function loadout(g,opts,altitude) {
    const a=g.combat;
    const show=opts.secondaryHUD!==false;
    const weapon=weaponSlot(a,a.primary);
    const count=a.unlocked.length-1,extended=count>7;
    const right=w-42,left=w-286,top=h-(show?193:166)-(extended?27:0);
    box(left,top,259,h-26-top);
    text(Math.round(g.speed),left+15,top+26,25);
    text('M/S',left+78,top+30,13,ice);
    text('THR '+Math.round(g.throttle*100)+'%',right,top+29,14,white,'right');
    text('ALT '+Math.round(g.pos[1])+' M',left+15,top+52,14);
    text((g.under?.inside?'FLOOR ':'AGL ')+Math.round(altitude)+' M',right,top+52,14,altitude<36?amber:white,'right');
    path([left+15,top+68,right,top+68],'#bdedff55');
    function row(slot,y,label){
      const color=slot.empty?contactColor:slot.tint;
      text(label,left+15,y,12,ice);
      text(slot.name,left+48,y,label==='PRI'?15:13,slot.empty?contactColor:white,'left',150);
      text(slot.ammo,right,y,slot.id===1?23:17,color,'right');
    }
    row(weapon,top+87,'PRI');
    if(show)row(weaponSlot(a,a.secondary),top+114,'SEC');
    if(extended){
      const capacity=g.fit?.energy??120;
      const pct=a.energy/capacity;
      text('CELL  '+Math.floor(a.energy)+' / '+capacity,left+15,h-78,13,ice);
      c.fillStyle='#385063';c.fillRect(right-96,h-81,96,6);
      c.fillStyle=ice;c.fillRect(right-96,h-81,96*pct,6);
    }
    // Dim keys are unavailable. Red indicates an empty magazine.
    const stride=extended?18:33,width=stride-(extended?1:3);
    for(let i=1;i<=count;i++){
      const px=left+15+(i-1)*stride;
      const selected=i===a.primary;
      const available=a.unlocked[i];
      const empty=i!==1&&available&&!a.ammo[i];
      c.fillStyle=selected?weapon.tint:available?'#305562':'#162e3a';
      c.fillRect(px,h-58,width,21);
      text(String(i),px+width/2,h-47,extended?11:14,selected?'#071525':empty?contactColor:available?white:'#9aadb1','center');
      if(show&&i===a.secondary)path([px,h-35,px+width,h-35],ice,2.5);
    }
    if(reject&&g.tick-reject.tick<1.5*HZ){
      box(left,top-34,259,27);
      text(reject.message,left+15,top-20,13,amber,'left',228);
    }else if(([5,11].includes(a.primary)||show&&[5,11].includes(a.secondary))&&!focusTarget(a)){
      box(right-138,top-34,153,27);
      text((a.primary===11||show&&a.secondary===11?'CHORUS':'HUNTER')+'  /  NO LOCK',right,top-20,12,amber,'right');
    }
    const boosts=[['GUARD',a.guardUntil,'#98c9ff'],['POWER',a.powerUntil,'#e0afff']];
    for(const [i,[name,until,color]] of boosts.entries())if(until>g.tick){
      const start=27+i*106;
      const y=h-(g.atmosphere?286:a.maxHull?213:171);
      box(start,y,100,31);
      text(name+' '+Math.ceil((until-g.tick)/HZ)+'s',start+10,y+17,13,color);
    }
  }

  // Two short ripples trace the shield at the edge of the canopy. They are
  // driven by the impact tick, so hiding the panel never queues an animation.
  function shieldRipple(age){
    c.save();
    c.globalAlpha=.72*(1-age/48);
    for(const sign of [-1,1]){
      for(const band of [0,1]){
        const points=[];
        for(let i=-12;i<=12;i++){
          const phase=i*.97-age*.21;
          const dent=(age*1.55+band*12+7*Math.sin(phase))*(1-i*i/144);
          points.push(x+sign*(x-dent),y+i*h*.030);
        }
        path(points,band?'#80eeff':'#ff9974',band?2:5);
      }
    }
    c.restore();
  }

  function trafficPanel(g,counts,nearest,forward) {
    const left=w-239,right=w-42;
    box(left,177,212,nearest?83:60);
    text(g.combat.density.toUpperCase(),left+14,195,14,white);
    text('6 KM',right,195,13,ice,'right');
    trafficGlyph(path,left+15,219,5,true);
    text((g.network&&g.pos[1]>=16000?'HOSTILE ':'DOMINION ')+pad(counts.hostile),left+26,219,13,hostileColor);
    trafficGlyph(path,left+122,219,4,false);
    text('UNION '+pad(counts.cargo),right,219,13,civilianColor,'right');
    if(nearest){
      const {bearing,distance}=course(g.pos,nearest.pos);
      text((nearest.pirate?'PIRATE':nearest.role||nearest.kind).toUpperCase(),left+14,243,13,white,'left',87);
      text(bearing+'  '+distance,right,243,13,white,'right');
    }
    const alert=incomingContact(g,forward);
    let top=nearest?269:246;
    if(alert){
      const {bearing,distance}=course(g.pos,alert.pos);
      box(left,top,212,54);
      path([left,top,left+212,top],hostileColor,3);
      text('INCOMING  /  '+alert.kind.toUpperCase(),left+14,top+17,15,hostileColor);
      text('BRG  '+bearing,left+14,top+39,13);
      text(distance,right,top+39,13,white,'right');
      top+=63;
    }
    const escort=g.combat.allies?.find(t=>t.kind==='cargo'&&onStation(g,t));
    if(escort){
      const hull=100*(escort.hp-escort.shield)/(escort.maxHp-escort.maxShield);
      box(left,top,212,96);
      text(escort.name.toUpperCase(),left+14,top+17,14,civilianColor,'left',178);
      bar('ESCORT SHIELD',100*escort.shield/escort.maxShield,left+14,top+40,ice);
      bar('ESCORT HULL',hull,left+14,top+69,hull<35?hostileColor:white);
    }
  }

  function mission(g,hazard,cockpit){
    const {radio,score,bonusWon,scenario,phase}=g.living;
    const boss=g.under?.boss;
    const activeBoss=boss&&boss.phase!=='dead';
    const bonus=g.under&&(hazard||activeBoss)?null:g.living.bonus;
    let objective=g.living.objective;
    if(g.orbit&&!g.career.mission){
      const descending=g.pos[1]>=9000&&g.pos[1]<16400&&g.orbit.domain!=='orbit'&&
        new Vector3(0,0,-1).applyQuaternion(new Quaternion().fromArray(g.q)).y<-.2;
      const leg=g.career;
      if(descending&&!leg.dock.orbital)objective='Re-entry · '+leg.dock.name+' · '+leg.dock.pos[1]+' m';
      else if(g.orbit.practice)objective='Practice · fly through '+leg.dock.name;
      else if(leg.dock.orbital&&leg.to!==leg.from)objective='Ascent · '+leg.pending+' cr at '+leg.dock.name;
    }
    if(g.network&&g.pos[1]>=16000){
      const {from,to,cleared,dock,signal}=g.career;
      const route=g.networkOrigins.includes(from)&&dock.orbital&&from!==to?
        directedLane(g.network,from,to):null;
      if(!g.career.mission)objective=dock.name+' · '+g.career.pending+' cr pending';
      if(g.lane)objective='Sling · '+range(g.lane.length-g.lane.distance)+' · steer to release';
      else if(g.laneNotice&&g.tick-g.laneNotice.tick<240)objective=g.laneNotice.reason;
      else if(cleared&&route&&route.start.reduce((s,n,i)=>s+(n-g.pos[i])*route.normal[i],0)>0&&
        new Vector3(...route.start).distanceTo(new Vector3(...g.pos))<2900){
        objective='Hold boost through the blue lane aperture';
      }
      if(g.career.scanWarning||signal?.kind==='survey'&&g.network.sites.includes(signal))
        objective='Survey pass · slow to 500 m/s or less';
    }
    if(g.ruleset===5&&(['ground','guardian','firestorm'].includes(scenario)||phase==='assault')){
      const remaining=g.combat.total-g.combat.destroyed;
      objective=remaining?objective+' · '+remaining+' left':'Clear · stay airborne';
    }
    if(g.mode==='arcade'||g.under&&g.living.stage){
      box(x+124,26,146,39);
      text('SCORE',x+136,46,13,ice);
      text(String(score).padStart(6,'0'),x+258,46,17,white,'right');
    }
    const deadline=g.under&&g.living.deadline;
    if(deadline||g.remaining>0){
      const secs=Math.max(0,Math.ceil(deadline?(deadline-g.tick)/HZ:g.remaining));
      box(x-233,26,109,39);
      text(pad(secs/60)+':'+pad(secs%60),x-179,46,18,secs<11?hostileColor:white,'center');
    }
    if((!hazard||g.under)&&objective){
      const width=Math.min(496,Math.max(222,Math.max(objective.length,bonus?bonus.length+8:0)*9+42));
      box(x-width/2,75,width,bonus?56:34);
      text(objective.toUpperCase(),x,93,15,white,'center',width-28);
      if(bonus)text('BONUS   '+(bonusWon?'SECURED':bonus.toUpperCase()),x,115,13,bonusWon?pickupColor:amber,'center',width-28);
    }
    if(activeBoss&&!hazard){
      const alive=ids=>ids.filter(id=>g.combat.objects.some(t=>t.id===id&&t.hp>0)).length;
      const exposed=!g.combat.objects.find(t=>t.id===boss.id)?.shielded;
      const reserve=exposed?'FIELD DOWN':'GUARDS  '+alive(boss.guards)+'/2';
      const state=boss.phase==='shielded'?'FIELD ACTIVE   /   '+alive(boss.nodes)+' LINKS':
        boss.phase==='critical'?reserve+'   /   '+(boss.kind==='inferno'?'SURGE IN '+Math.ceil(g.under.surge/HZ)+'s':'FINAL DEFENCE'):'FIELD DOWN  /  EXPOSED';
      box(x-174,112,348,28);
      text(state,x,126,13,exposed?pickupColor:amber,'center',325);
    }
    if(radio&&radio.until>g.tick){
      const width=Math.min(744,Math.max(260,w-590));
      const pa=['evacuate','lockdown'].includes(radio.code);
      const alert=pa||radio.code==='mayday'||radio.code==='warning';
      const tint=alert?hostileColor:ice;
      const lines=[];
      for(const word of radio.text.split(' ')){
        const i=lines.length-1;
        if(i<0||lines[i].length+word.length+1>(width-38)/10)lines.push(word);
        else lines[i]+=' '+word;
      }
      const top=h-(cockpit?106:65)-lines.length*21;
      box(x-width/2,top,width,39+lines.length*21);
      path([x-width/2,top,x-width/2,top+39+lines.length*21],tint,4);
      text(radio.speaker.toUpperCase()+'   /   '+(pa?'FACILITY PA':alert?'PRIORITY':'UNION COMMS'),x-width/2+18,top+17,13,tint);
      for(const [i,line] of lines.entries())
        text(line,x-width/2+18,top+41+i*21,17,white,'left',width-34);
    }
  }

  function manifest(g,camera,opts){
    const rows=merchantTraffic(g);
    if(!rows.length)return;
    const t=rows.find(t=>t.watch)||rows.find(t=>t.to===g.career.to)||rows[0];
    const loss=t.phase==='lost';
    const tint=loss?hostileColor:t.threat&&!t.protectedRun?amber:pickupColor;
    const risk=t.threat&&!t.protectedRun;
    const guidance=loss?'Convoy lost · dock to record the loss':
      t.phase==='moored'?'Moored · dock to settle':
      t.protectedRun?'Escort confirmed · dock at destination':
      t.watch?(g.career.guard?'Stay in lane':'Boost straight through both rings')+' · '+(t.remaining/HZ).toFixed(1)+' s':
      risk?'Route hazard · unprotected':t.phase+' · '+range(new Vector3(...g.pos).distanceTo(new Vector3(...t.pos)));
    box(x-246,117,492,64);
    text(('Merchant  '+t.qty+' × '+(COMMODITIES[t.good]??MATERIALS[t.good]).name+'  →  '+t.destination).toUpperCase(),x,131,14,tint,'center',468);
    text(guidance.toUpperCase(),x,150,13,white,'center',464);
    text(t.id,x,169,12,ice,'center',464);
    if(opts.markers===false)return;
    for(const row of rows){
      const p=new Vector3(...row.pos).project(camera);
      if(p.z<0||p.z>1)continue;
      const u=x*(1+p.x),v=y*(1-p.y);
      if(u<96||u>w-96||v<192||v>h-130||Math.hypot(u-x,v-y)<51)continue;
      const colour=row.phase==='lost'?hostileColor:pickupColor;
      trafficGlyph(path,u,v,8,false);
      text((row.phase==='lost'?'LOSS  ':'BONDED  ')+row.qty+' × '+(COMMODITIES[row.good]??MATERIALS[row.good]).name,u,v-22,13,colour,'center',180);
    }
  }

  function identify(camera,target){
    const focal=y/Math.tan(camera.fov*Math.PI/360);
    for(const p of camera.userData.contacts??[]){
      if(p.id===target?.id)continue;
      const u=x*(1+p.x),v=y*(1-p.y)-Math.max(16,p.size*focal*.64+8);
      if(v<80||v>h-94||Math.hypot(x-u,y-v)<50)continue;
      const r=p.team==='cargo'?5:7;
      if(p.team==='cargo')trafficGlyph(path,u,v,r,false);
      else{
        const enemy=p.team==='dominion';
        const dy=enemy?-5:5;
        const glyph=[u-r,v+dy,u,v,u+r,v+dy];
        path(glyph,'#03121e',4);
        path(glyph,enemy?hostileColor:ice,2.5);
      }
    }
  }

  function draw(g,camera,cockpit,opts,fps) {
    setup();
    const [px,py,pz]=g.pos;
    const combat=g.combat;
    const traffic=combat?.density&&combat.density!=='peaceful';
    // Camera recoil must not affect closure calculations or the radar heading.
    const orientation=traffic?new Quaternion().fromArray(g.q):camera.quaternion;
    const forward=new Vector3(0,0,-1).applyQuaternion(orientation);
    const heading=Math.atan2(forward.x,-forward.z);
    const altitude=g.under?depthClearance(g):py-g.terrain.height(px,pz);
    const pending=g.targets.filter(t=>t.hp);
    const route=g.route||[],next=route[g.progress];
    const region=g.orbit&&py>=CEILING?'High frontier':(WORLDS[g.worldId]?.regions??REGIONS)[g.terrain.region?.(px,pz)]||'Cinder Reach';
    const focus=focusTarget(combat);
    const objective=combat?objectivePriority(g):next||pending[0];
    const guidance=depthMarker(g,objective);
    const target=guidance||focus;
    const nav=target&&!target.hp;
    const color=g.waypoint?ice:objective?.ally?civilianColor:!objective&&hostile(focus)?hostileColor:amber;
    const active=target&&(opts.markers!==false||g.waypoint);
    if(cockpit) canopy(combat,g.fit);
    if(g.boosting&&opts.motion&&!opts.reducedMotion&&opts.effects&&opts.particles!==false){
      for(let i=0;i<48;i++){
        const a=i*2.4,r=.72+.52*((i*17+g.tick)%64)/64;
        const u=x*Math.cos(a),v=y*Math.sin(a);
        path([x+u*r,y+v*r,x+u*(r+.15),y+v*(r+.15)],'#c5faff67',1.5);
      }
    }
    const hot=g.tick-damage;
    if(hot<48&&opts.effects&&opts.flashes!==false&&!opts.reducedMotion){
      c.strokeStyle='rgba(255,65,20,'+(.68-hot/75)+')';c.lineWidth=42;c.strokeRect(0,0,w,h);
      if(combat&&opts.motion)shieldRipple(hot);
    }
    // Show the next live objective. Direction remains well defined on a return pass.
    if(g.living&&opts.markers!==false)identify(camera,target);
    if(g.captain?.merchant)manifest(g,camera,opts);
    if(active){
      const point=new Vector3().fromArray(target.pos);
      const title=nav||combat?target.name.toUpperCase():'D'+pad(target.id);
      const distance=point.distanceTo(new Vector3(px,py,pz));
      const body=point.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
      point.project(camera);
      const u=x*(1+point.x),v=y*(1-point.y);
      if(body.z<0&&u>70&&u<w-70&&v>95&&v<h-108){
        const radius=target.radius||12;
        const r=Math.min(114,Math.max(32,10+radius*y/(-body.z*Math.tan(camera.fov*Math.PI/360))));
        for(const a of [-1,1])for(const b of [-1,1]){
          if(combat&&Math.hypot(u+a*r-x,v+b*r-y)<36)continue;
          const corner=[u+a*(r-12),v+b*r,u+a*r,v+b*r,u+a*r,v+b*(r-12)];
          path(corner,'#251e1f9c',4);path(corner,color,2);
        }
        // The nav panel already lists the destination and bearing. Keep
        // long landmark names away from the gunsight.
        const label=nav||combat?range(distance):title+'   '+range(distance);
        const baseline=Math.max(78,v-r-16);
        if(!combat||Math.abs(u-x)>65||Math.abs(baseline-y)>35)
          text(label,u,baseline,14,white,'center');
        if(!nav&&!combat)for(let i=0;i<3;i++){
          c.fillStyle=i<target.hp?amber:dark;
          c.fillRect(u-20+14*i,v+r+7,12,4);
        }
      }else{
        const angle=Math.atan2(-body.y,body.x);
        c.save();c.translate(x,y);c.rotate(angle);c.translate(126,0);
        path([15,0,-10,-11,-5,0,-10,11],color,1,true);
        c.restore();
        if(!nav&&!combat)text(title+'  '+range(distance),x,y+164,15,color,'center');
      }
    }
    if(focus&&opts.markers!==false){
      const p=new Vector3().fromArray(focus.pos).project(camera);
      if(p.z>=-1&&p.z<=1){
        const u=x*(1+p.x),v=y*(1-p.y);
        const tint=combat.lock>=1?pickupColor:hostile(focus)?hostileColor:contactColor;
        for(const sign of [-1,1]){
          if(Math.hypot(u+sign*30-x,v-y)<29)continue;
          const chevron=[u+sign*34,v-7,u+sign*26,v,u+sign*34,v+7];
          path(chevron,'#081a27',4);path(chevron,tint,2);
        }
      }
    }
    c.save();
    c.translate(x,y);
    for(let i=0;i<4;i++){
      path([11,0,23,0],'#00101a99',4);
      path([11,0,23,0],white,2);
      if(g.tick-hit<18)path([12,12,20,20],amber,3);
      c.rotate(Math.PI/2);
    }
    circle(0,0,3,'#03202e',2);circle(0,0,2,white,1,true);
    c.restore();
    const training=g.mode==='training';
    let fpsY;
    if(combat)fpsY=operation(g,guidance,focus,region,opts)+15;
    else{
      if(g.tick-kill<88) text('DRONE DOWN',x,y+97,17,amber,'center');
      const scanning=g.mode==='survey'||g.mode==='impact';
      const card=nav?145:g.visited?94:68;
      box(27,26,250,card);
      const count=training?'DRONES   '+(5-pending.length)+' / 5':next?
        (scanning?'SCANS':'GATES')+'   '+g.progress+' / '+route.length:'FREE FLIGHT';
      text(count,42,46,15,ice);
      if(g.remaining>0){
        const secs=Math.ceil(g.remaining);
        text(pad(secs/60)+':'+pad(secs%60),261,46,16,white,'right');
      }
      text(region.toUpperCase(),42,73,17);
      if(g.visited)text('REGIONS  '+g.visited.length+'/5     SITES  '+g.discovered.length,42,99,13,ice);
      if(nav){
        const {distance,bearing}=course(g.pos,target.pos);
        text((g.waypoint?'MARK   ':'')+target.name.toUpperCase(),42,126,14,color);
        text('BRG '+bearing+'    '+distance,42,150,14);
      }
      if(notice&&g.tick-notice.tick<2*HZ){
        box(27,card+35,250,34);
        text(notice.message,42,card+53,13,amber);
      }
      fpsY=card+86;
    }
    box(x-109,26,218,39);
    text('HDG   '+degrees(heading),x,46,16,white,'center');
    for(let n=1;n<=4;n++){
      for(const s of [-1,1])path([x+s*(55+n*10),42,x+s*(55+n*10),n%2?49:53],ice,1.5);
    }
    if(g.atmosphere){
      const air=airReport(g), classic=air.handling==='classic-v1';
      const label={surface:'LOW AIR',cloud:'IN CLOUD',above:'ABOVE DECK',upper:'UPPER AIR',near:'NEAR SPACE',orbit:'LOCAL ORBIT'}[air.band];
      const climb=Math.round(forward.y*g.speed);
      const speed=g.lane?'SLING 800':classic||g.orbit&&py>=CEILING?Math.round(g.boosting?air.boost:air.max)+' M/S':'FV-004';
      const top=h-174-(combat?.maxHull?42:0);
      box(27,top,206,35);
      if(g.under?.inside){
        text(g.under.facilities[g.under.near].name.toUpperCase(),42,top+18,13,ice,'left',177);
      }else{
        text(label,42,top+18,13,air.band==='cloud'?amber:ice);
        text(speed,218,top+18,13,white,'right');
      }
      // Show vertical separation on a moving combat contact, or climb rate
      // when navigating. Keep the gunsight and the centre warning strip free.
      const delta=target?Math.round(target.pos[1]-py):climb;
      const rel=target?'Δ ALT ':'V/S ';
      box(27,top-33,206,28);
      text(rel+(delta>0?'+':'')+delta+(target?' M':' M/S'),42,top-19,13,white);
      if(g.under?.inside&&target&&Math.abs(delta)>100)text(delta>0?'ASCEND':'DIVE',218,top-19,12,amber,'right');
      else if(g.orbit&&py>=CEILING){
        const elevation=Math.round(Math.asin(Math.max(-1,Math.min(1,forward.y)))*180/Math.PI);
        text((elevation>0?'+':'')+elevation+'°',218,top-19,12,ice,'right');
      }
      else if(classic)text(g.boosting?'BOOST':'CLASSIC',218,top-19,12,amber,'right');
    }
    const cx=w-100,cy=98;
    circle(cx,cy,67,dark,1,true);
    circle(cx,cy,67,'#aae6efaa',1.5);
    circle(cx,cy,37,'#85e3ed4b');
    path([cx-55,cy,cx+55,cy],'#85e3ed42');
    path([cx-36,cy-54,cx,cy,cx+36,cy-54],'#85e3ed6a');
    const scan=g.fit?.sensor??1;
    function radar(pos,size,tint,limit=false,shape='dot'){
      const dx=pos[0]-px,dz=pos[2]-pz,theta=Math.atan2(dx,-dz)-heading;
      let d=Math.hypot(dx,dz)/(training?48:100*scan);
      if(limit&&d>60)return;
      // Give close passes more space on the traffic scope. The reference
      // circle spans 2 km and the rim 6 km before the scanner multiplier.
      if(traffic)d=d<=20?d*1.85:37+(d-20)*23/40;
      const x=cx+Math.min(60,d)*Math.sin(theta),y=cy-Math.min(60,d)*Math.cos(theta);
      if(shape==='plus'){
        path([x-size,y,x+size,y],tint,2);
        path([x,y-size,x,y+size],tint,2);
      }else if(shape==='dot')circle(x,y,size,tint,1,true);
      else if(shape==='ring')circle(x,y,size,tint,2);
      else trafficGlyph(path,x,y,size,shape==='hostile');
      return true;
    }
    if(!training)for(const site of g.sites||[]){
      if(Math.abs(site.x-px)<=6000*scan&&Math.abs(site.z-pz)<=6000*scan)
        radar(site.pos,2.5,g.discovered.includes(site.id)?'#7bf0a9':'#c9d6d9',true);
    }
    for(const t of pending)radar(t.pos,t===target?5:3,t===target?amber:'#ff7747');
    if(combat){
      for(const obj of combat.objects)if(obj.hp>0&&!hostile(obj))radar(obj.pos,3,contactColor,true);
      for(const p of combat.pickups)if(!p.taken)radar(p.pos,4,pickupColor,true,'plus');
      if(g.career?.signal)radar(g.career.signal.pos,8,amber,true,'ring');
      if(traffic){
        let nearest,closest=Infinity;
        const counts={hostile:0,cargo:0};
        for(const f of combat.freighters)if(radar(f.pos,4,civilianColor,true,'cargo'))counts.cargo++;
        for(const t of combat.allies??[]){
          if(onStation(g,t)&&radar(t.pos,t.kind==='cargo'?5:3,civilianColor,true,'cargo'))counts.cargo++;
        }
        for(const t of combat.objects){
          if(!t.hp||!hostile(t)||!radar(t.pos,5,hostileColor,true,'hostile'))continue;
          counts.hostile++;
          const d=(t.pos[0]-px)**2+(t.pos[1]-py)**2+(t.pos[2]-pz)**2;
          if(d<closest){closest=d;nearest=t;}
        }
        trafficPanel(g,counts,nearest,forward);
      }
      if(focus)radar(focus.pos,hostile(focus)?8:4,combat.lock>=1?pickupColor:contactColor,false,hostile(focus)?'ring':'dot');
      if(objective){
        const ring=hostile(objective)||objective.ally;
        radar(objective.pos,ring?10:5,objective.ally?ice:amber,false,ring?'ring':'dot');
      }
    }else if(next)radar(next.pos,5,amber);
    if(g.prospect&&opts.markers!==false){
      for(const seam of g.prospect.sites){
        if(Math.abs(seam.pos[1]-py)<6000*scan)radar(seam.pos,4,seam.scanned?'#81ffd2':'#ffd184',true,'ring');
      }
      if(g.prospect.fragment)radar(g.prospect.fragment.pos,5,'#81ffd2',true,'plus');
    }
    if(g.waypoint)radar(g.waypoint.pos,traffic?9:5,ice,false,traffic?'ring':'dot');
    path([cx,cy-9,cx-6,cy+7,cx,cy+4,cx+6,cy+7],ice,1,true);
    const hullRow=combat?.maxHull?42:0;
    box(27,h-132-hullRow,206,106+hullRow);
    const maxShield=g.fit?.shield??100;
    bar(maxShield>100?'SHIELD  '+maxShield:'SHIELD',100*g.shield/maxShield,43,h-111-hullRow,ice);
    if(hullRow){
      const hull=100*combat.hull/combat.maxHull;
      bar('HULL',hull,43,h-111,hull<35?hostileColor:white);
    }
    bar(g.overheat?'COOLING':'BURNER',g.fuel,43,h-69,amber);
    if(combat)loadout(g,opts,altitude);
    else{
      box(w-240,h-132,213,106);
      text(Math.round(g.speed),w-222,h-105,26,white);
      text('M/S',w-157,h-102,14,ice);
      text('THR '+Math.round(g.throttle*100)+'%',w-42,h-103,14,white,'right');
      text('ALT '+Math.round(py)+' M',w-222,h-73,14);
      text('AGL '+Math.round(altitude)+' M',w-42,h-73,14,altitude<36?amber:white,'right');
      text('PULSE CANNON    ∞',w-222,h-46,15,ice);
    }
    if(opts.fps)text(Math.round(fps)+' FPS',29,fpsY);
    const margin=Math.min((g.terrain.extent||LIMITS.extent)-Math.max(Math.abs(px),Math.abs(pz)),(g.orbit?.ceiling??(g.atmosphere?CEILING:LIMITS.ceiling))-py);
    const ahead=g.pos.map((n,i)=>n+forward.getComponent(i)*g.speed*1.4);
    const surge=g.under?.surge<=180&&g.under.surge>0&&g.under.node==='arena';
    const hazard=surge?'THERMAL SURGE  /  STAY ABOVE 480 M':g.under?.warning|| (g.orbit&&g.orbit.ceiling-py<Math.max(1750,g.speed*5)?'30 KM LIMIT  /  PITCH DOWN':
      margin<Math.max(750,g.speed*(g.orbit?5:3))?'BOUNDARY  /  TURN BACK':
      g.boxes&&boxSweep(g.boxes,g.pos,ahead,10)!==null?(g.under?.inside?'WALL  /  BREAK AWAY':'STRUCTURE  /  EVADE'):
      (altitude<36||g.terrain.sweep(g.pos,ahead,LIMITS.clearance)!==null)?'TERRAIN  /  PULL UP':'');
    if(g.living)mission(g,hazard,cockpit);
    if(g.prospect&&!g.under?.inside)prospectHud(g,camera,opts,{x,y,box,text,path,range});
    if(hazard){
      const half=g.under?194:124,top=g.under?112:81;
      box(x-half,top,half*2,36);
      text(hazard,x,top+18,16,amber,'center',half*2-20);
      if(g.tick-warn>HZ&&(!g.under?.warning||surge)){warn=g.tick;return true;}
    }
    return false;
  }
  return {draw,map,closeMap,padMap,event,reset};
}
