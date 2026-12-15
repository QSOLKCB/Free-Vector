// SPDX-License-Identifier: Apache-2.0
// Observe one live or paused flight. Sending an order only changes the next
// flight input. No marker, button or position calculation can admit a jump.
import {Vector3,Quaternion} from '../vendor/three/three.core.min.js';
import {COMMODITIES} from './network.js';
import {SYSTEMS} from './stellar.js';
import {shortKey} from './controls.js';
import {CAPTAIN_HULLS} from './fleet.js';
import {HULLS} from './capital-hulls.js';

const white='#f6fbff',blue='#8be7ff',mint='#76ffd0',gold='#ffd580',pink='#ff8c9d',purple='#d8acff';
const ink='#071022',slate='#a8bfd7',border='#385872';
const bound=(x,a,b)=>Math.min(b,Math.max(a,x));
const range=d=>d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m';
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const known=(b,id)=>b.known.includes(id)||b.discoveries.includes(id);
const degrees=r=>Math.round(r*180/Math.PI);
const stationLabel=b=>b.heavy?'Heavy mooring':'Station';
const route=b=>SYSTEMS[b.from].name+'   →   '+SYSTEMS[b.to].name;
function bearing(p,target){
  const v=new Vector3().fromArray(target).sub(new Vector3().fromArray(p.pos));
  v.applyQuaternion(new Quaternion().fromArray(p.q).conjugate());
  const yaw=degrees(Math.atan2(v.x,-v.z)),pitch=degrees(Math.atan2(v.y,Math.hypot(v.x,v.z)));
  return (yaw<0?'L ':'R ')+Math.abs(yaw)+'°   '+(pitch<0?'↓ ':'↑ ')+Math.abs(pitch)+'°';
}

export function jumpHud(canvas,opts,onOrder,key=name=>shortKey(opts.keys[name])){
  const c=canvas.getContext('2d');
  let w,h,paused,focus=0,buttons=[],press=null;
  function setup(){
    const ratio=Math.min(devicePixelRatio,2);
    const scale=Math.min(1.7,innerWidth/1200,innerHeight/680);
    w=innerWidth/scale;h=innerHeight/scale;
    const width=Math.round(innerWidth*ratio),height=Math.round(innerHeight*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    c.setTransform(scale*ratio,0,0,scale*ratio,0,0);
    c.clearRect(0,0,w,h);
    c.textBaseline='middle';c.lineJoin='round';
  }
  function text(str,x,y,size=15,tone=white,align='left',width=w){
    c.font='bold '+size+'px monospace';c.fillStyle=tone;c.textAlign=align;
    c.fillText(str,x,y,width);
  }
  function fill(x,y,a,d,colour){
    c.fillStyle=colour;c.fillRect(x,y,a,d);
  }
  function path(xy,colour,width=1,solid=false){
    c.beginPath();
    for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    if(solid){c.fillStyle=colour;c.fill();}
    else{c.strokeStyle=colour;c.lineWidth=width;c.stroke();}
  }
  function circle(x,y,r,colour,width=1){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=colour;c.lineWidth=width;c.stroke();
  }
  function panel(x,y,a,d,colour=blue){
    const xy=[x+11,y,x+a,y,x+a,y+d-11,x+a-11,y+d,x,y+d,x,y+11,x+11,y];
    path(xy,'rgba(5,14,32,.86)',1,true);path(xy,border);
    path([x,y+29,x,y+11,x+11,y,x+64,y],colour,2.7);
  }
  function symbol(kind,x,y,r,tone){
    if(kind==='gate'){
      const poly=[];
      for(let i=0;i<=6;i++)poly.push(x+Math.cos(i*Math.PI/3)*r,y+Math.sin(i*Math.PI/3)*r);
      path(poly,tone,2);
    }else if(kind==='port')circle(x,y,r,tone,2);
    else if(kind==='enemy')path([x-r,y-r,x+r,y-r,x,y+r,x-r,y-r],tone,2);
    else if(kind==='convoy')path([x-r,y-r*.65,x+r,y-r*.65,x+r,y+r*.65,x-r,y+r*.65,x-r,y-r*.65],tone,1.5);
    else path([x-r,y,x,y-r,x+r,y,x,y+r,x-r,y],tone,1.8);
    fill(x-1,y-1,2,2,tone);
  }
  function marks(b){
    const s=SYSTEMS[b.system];
    const list=[
      ...s.gates.map(g=>({pos:g.pos,name:'Gate · '+SYSTEMS[g.to].name,kind:'gate',
        tone:b.phase==='departure'&&g.id===b.gate.id?purple:slate})),
      {name:s.station.name,pos:s.station.pos,kind:'port',tone:mint},
      ...s.sites.map(site=>({name:site.name,pos:site.pos,kind:'signal',id:site.id,
        tone:known(b,site.id)?mint:gold}))
    ];
    if(b.convoy?.hp>0&&!b.convoy.retired)list.push({name:b.manifest?'Bonded · '+b.manifest.qty+' × '+COMMODITIES[b.manifest.good].name:'Convoy',pos:b.convoy.pos,kind:'convoy',tone:blue});
    if(b.raider?.hp>0)list.push({name:'Raider',pos:b.raider.pos,kind:'enemy',tone:pink});
    return list;
  }
  function markers(b,camera){
    const mid=w/2,base=h/2,vector=new Vector3();
    const aim=b.info.marker;
    function projection(p){
      vector.fromArray(p).applyMatrix4(camera.matrixWorldInverse);
      const behind=vector.z>=0;
      if(!behind)vector.applyMatrix4(camera.projectionMatrix);
      const dx=vector.x*mid,dy=-vector.y*base;
      const m=Math.max(Math.abs(dx)/(mid-55),Math.abs(dy)/(base-210));
      if(!behind&&m<1)return [mid+dx,base+dy,false];
      return m<1e-6?[mid,h-210,true]:[mid+dx/m,base+dy/m,true];
    }
    c.save();c.shadowColor=ink;c.shadowBlur=4;
    if(opts.markers!==false){
      for(const mark of marks(b)){
        if(distance(mark.pos,aim)<30)continue;
        const [x,y,edge]=projection(mark.pos);
        if(!edge&&Math.hypot(x-mid,y-base)>42){
          symbol(mark.kind,x,y,mark.kind==='enemy'?10:6,mark.tone);
          if(mark.kind==='enemy'||mark.kind==='convoy')
            text(mark.name,x,y-21,13,mark.tone,'center');
        }
      }
    }
    const [x,y,edge]=projection(aim);
    const tone=b.phase==='departure'?purple:b.site?gold:mint;
    if(edge){
      c.save();c.translate(x,y);c.rotate(Math.atan2(y-base,x-mid));
      path([12,0,-6,-9,-3,0,-6,9],tone,1,true);c.restore();
    }else for(const i of [-1,1])for(const j of [-1,1])
      path([x+11*i,y+23*j,x+23*i,y+23*j,x+23*i,y+11*j],tone,2.4);
    // A large chase arm displaces the marker below the centre sight.
    // Keep the range off the reticle and out of the instrument panels.
    let label=y<248?y+40:y-40;
    if(Math.abs(label-base)<25&&Math.abs(x-mid)<175)label=base-32;
    text(b.info.target+'  '+range(b.info.range),bound(x,167,w-167),label,15,tone,'center',304);
    circle(mid,base,10,white,1.5);
    fill(mid-1,base-1,2,2,white);
    for(const i of [-1,1])fill(mid+17*i-4,base-1,8,2,blue);
    c.restore();
  }
  function instruments(b){
    const p=b.player,a=b.info,current=SYSTEMS[b.system],departure=b.phase==='departure';
    const alert=!!a.reason,arrival=b.phase==='arrival'&&b.tick-b.arrivalTick<480;
    const tone=alert?pink:a.ready?mint:blue;
    panel(22,22,298,117,current.color);
    text(current.name.toUpperCase()+'   /   '+current.body,40,47,19,white,'left',259);
    text(current.security.toUpperCase()+'   ·   '+b.difficulty.toUpperCase(),40,76,14,current.color);
    fill(40,92,260,1,border);
    text(route(b),40,114,16,white,'left',181);
    text(b.gate.cost+' CR',300,114,15,gold,'right');

    const mid=w/2,x=w-318;
    panel(mid-259,22,518,77,tone);
    const title=arrival?'ARRIVED   /   '+current.name.toUpperCase():
      departure?'JUMP GATE   /   '+SYSTEMS[b.to].name.toUpperCase():
      b.site?'SURVEY   /   '+a.target.toUpperCase():stationLabel(b).toUpperCase()+'   /   '+current.station.name;
    text(title,mid-240,45,16,arrival?mint:purple,'left',349);
    text(b.assist?'AUTO':'MANUAL',mid+240,45,15,b.assist?mint:gold,'right');
    text(a.message,mid-240,76,16,alert?pink:white,'left',482);

    panel(x,22,296,171,tone);
    const clearing=!departure&&!b.samples.released;
    text(departure?'GATE APPROACH':clearing?'EXIT CORRIDOR':b.site?'SURVEY BEARING':'DOCK APPROACH',x+16,45,16,tone);
    text(range(a.range),w-40,45,15,white,'right');
    const row=(name,value,y,colour=white)=>{
      text(name,x+16,y,14,slate);text(value,w-40,y,15,colour,'right',163);
    };
    row('BEARING',bearing(p,a.marker),73);
    if(clearing){
      row('CLEAR BY',Math.ceil(a.clearance)+' m',100,gold);
      row('SPEED',Math.round(p.speed)+' m/s',127);
      const site=current.sites.find(s=>s.id===b.site);
      row('NEXT',site?.name??current.station.name,154,site?gold:mint);
    }else if(!departure&&b.site){
      row('SIGNAL',a.target,100,gold);
      row('DISCOVERIES',b.discoveries.length,127);
      row('NEXT',current.station.name,154,mint);
    }else{
      const speed=departure?p.speed:a.closing;
      row(departure?'SPEED':'CLOSING',Math.round(speed)+' / '+a.maxSpeed+' m/s',100,
        speed>0&&speed<=a.maxSpeed?mint:pink);
      row('APPROACH',a.approach.toFixed(1)+'° / <'+a.maxAngle+'°',127,
        a.approach<a.maxAngle?mint:gold);
      if(a.clearance>0)row('CLEAR BY',Math.ceil(a.clearance)+' m',154,gold);
      else row('OFFSET',a.offset.toFixed(1)+' / <'+a.limit.toFixed(1)+' m',154,a.offset<a.limit?mint:gold);
    }
    fill(x+16,175,261,3,border);
    const extent=bound(1-a.range/5000,0,1);
    fill(x+16,175,261*extent,3,tone);

    const hp=bound(p.hp/p.maxHp,0,1),colour=hp>.56?mint:hp>.24?gold:pink;
    const bottom=h-153;
    panel(22,bottom,298,94,colour);
    const model=b.heavy?HULLS[p.hull].name:CAPTAIN_HULLS[p.airframe].name;
    text(model.toUpperCase(),40,bottom+24,17,white,'left',160);
    text(Math.round(p.speed)+' m/s',302,bottom+24,17,blue,'right');
    text('HULL  '+Math.ceil(hp*100)+'%',40,bottom+54,14,colour);
    text(p.precision?'FINE 100':'THR   '+Math.round(p.throttle*100)+'%',302,bottom+54,14,gold,'right');
    fill(40,bottom+72,116,5,border);fill(40,bottom+72,116*hp,5,colour);
    fill(181,bottom+72,121,5,border);fill(181,bottom+72,121*bound(p.throttle,0,1),5,gold);
    panel(x,bottom,296,94,blue);
    text('SURVEYS   /   '+b.discoveries.length+' new',x+16,bottom+22,15,gold);
    const lot=b.manifest;
    const label=lot?lot.qty+' × '+COMMODITIES[lot.good].name:'Convoy';
    text(label,x+16,bottom+49,14,slate,'left',155);
    const escort=b.convoy?.hp>0;
    const status=lot?.moored?'Moored':escort?range(distance(p.pos,b.convoy.pos)):
      lot?(departure?'Through gate':'Lost'):'Off scope';
    text(status,w-40,bottom+49,15,blue,'right',103);
    if(lot){
      panel(mid-231,110,462,52,blue);
      const title=lot.hull==='titan'?'Titan':'Longhaul';
      text('MERCHANT   /   '+title+'   ·   '+lot.value+' CR HELD   →   '+SYSTEMS[b.to].station.name,
        mid,126,13,blue,'center',444);
      text(lot.id,mid,146,12,white,'center',440);
    }
    const hostile=b.raider?.hp>0;
    text('Contacts',x+16,bottom+73,14,slate);
    text(hostile?'Raider   '+range(distance(p.pos,b.raider.pos)):'Clear',w-40,bottom+73,15,hostile?pink:mint,'right');
  }
  function draw(b,camera){
    setup();
    const pad=document.body.classList.contains('pad-active');
    const mid=w/2;
    if(b.phase==='transit'){
      const ratio=bound((b.tick-b.transitTick)/b.transitDuration,0,1);
      panel(mid-245,35,490,101,purple);
      text('IN TRANSIT   /   '+route(b).toUpperCase(),mid,64,20,white,'center',442);
      text('Approaching '+SYSTEMS[b.to].star,mid,92,16,purple,'center',442);
      fill(mid-215,112,430,5,border);fill(mid-215,112,430*ratio,5,mint);
      return;
    }
    markers(b,camera);instruments(b);
    fill(0,h-40,w,40,'rgba(4,12,26,.94)');fill(0,h-40,w,1,border);
    const assist=b.assist?'Manual':'Engage guide';
    const help=pad?'VIEW  Chart     L3  '+assist+'     Y  Camera     LT  Boost     RT  Fire     LB + RB  Fine     MENU  Pause':
      [key('map')+'  Chart',key('dock')+'  '+assist,key('camera')+'  Camera',
        key('boost')+'  Boost',key('fire')+'  Fire',key('brake')+'  Fine','ESC  Pause'].join('     ');
    text(help,mid,h-19,15,blue,'center',w-32);
  }

  // One list owns focus for keyboard, controller and pointer. A marker and
  // the matching list entry send the same order, including an explicit null
  // to clear the survey bearing and resume the physical station approach.
  function chart(){
    setup();
    const b=paused,s=SYSTEMS[b.system],p=b.player;
    const width=Math.min(1480,w-72),left=(w-width)/2,top=(h-638)/2;
    const right=left+width-407,area=right-left-28,level=top+90,height=457;
    fill(0,0,w,h,'rgba(3,10,23,.96)');
    text('LOCAL ORBIT   /   '+s.name.toUpperCase()+'   ·   '+s.body,left,top+23,24);
    text('PAUSED    /    '+route(b)+'    ·    '+b.gate.cost+' CR',left+width,top+23,16,gold,'right');
    text(b.info.message,left,top+58,16,blue,'left',area);
    text('Guidance '+(b.assist?'on':'off')+'   /   '+b.info.target,right,top+58,15,mint,'left',400);
    panel(left,level,area,height,s.color);
    for(let i=0;i<9;i++)fill(left+area*(i+.5)/9,level+10,1,height-20,'#182844');
    for(let i=0;i<6;i++)fill(left+12,level+height*(i+.5)/6,area-24,1,'#182844');
    const visible=marks(b);
    const positions=[p.pos,...visible.map(m=>m.pos),...s.rocks.map(a=>a.pos)];
    const [x0,x1,z0,z1]=[0,2].flatMap(k=>[Math.min(...positions.map(a=>a[k])),Math.max(...positions.map(a=>a[k]))]);
    const scale=Math.min((area-126)/(x1-x0),(height-116)/(z1-z0));
    const at=a=>[left+area/2+(a[0]-(x0+x1)/2)*scale,level+height/2+(a[2]-(z0+z1)/2)*scale];
    const [x,y]=at(p.pos);
    for(const rock of s.rocks){
      const [u,v]=at(rock.pos);
      circle(u,v,Math.max(3,scale*rock.radius),gold,1);
    }
    for(const g of s.gates){
      path([...at(s.station.pos),...at(g.pos)],'#506180',1.4);
    }
    c.setLineDash([6,6]);
    path([x,y,...at(b.info.marker)],mint,2);c.setLineDash([]);
    text('N ↑   /   '+range(80/scale),left+16,level+21,13,blue);
    fill(left+16,level+33,80,2,blue);
    buttons=[];
    function button(y,cmd,label,badge,colour=blue,marker){
      const index=buttons.length;
      buttons.push({x:right,y,wd:407,ht:43,cmd,marker});
      const hover=focus===index;
      fill(right,y,407,43,hover?colour:'#122441');fill(right,y,4,43,colour);
      text(label,right+14,y+22,15,hover?ink:white,'left',244);
      text(badge,right+392,y+22,14,hover?ink:colour,'right',125);
    }
    button(level,{},'Resume flight','NO ORDER');
    if(b.phase!=='transit')button(level+51,{dock:true},b.assist?'Cancel guidance':'Engage guidance',key('dock')+' / L3',mint);
    if(b.phase==='arrival'){
      button(level+102,{site:null},s.station.name,stationLabel(b),mint,at(s.station.pos));
      text('SIGNAL   /   SELECT A BEARING',right,level+174,14,gold);
      s.sites.forEach((site,i)=>{
        const found=known(b,site.id);
        button(level+198+i*53,{site:site.id},site.name,found?'LOGGED':site.kind.toUpperCase(),
          found?mint:gold,at(site.pos));
      });
    }else{
      text('CONNECTED DESTINATION',right,level+145,15,purple);
      text(SYSTEMS[b.to].star+'   /   '+SYSTEMS[b.to].station.name,right,level+178,19,white,'left',401);
      text('Passage fixed at departure.',right,level+232,16,slate);
      text('Cross the violet gate from the yard.',right,level+264,16,slate);
      text('Choose survey signals on arrival.',right,level+296,16,slate);
      text('Amber circles mark solid rocks.',right,level+368,16,gold);
    }
    const selected=buttons[focus];
    for(const m of visible){
      const [u,v]=at(m.pos),active=selected?.marker?.[0]===u&&selected.marker[1]===v;
      if(active)circle(u,v,19,white,2);
      symbol(m.kind,u,v,8,m.tone);
      if(m.kind==='gate'||m.kind==='port'||active||m.kind==='enemy'||m.id===b.site){
        text(m.name,bound(u,left+78,left+area-78),v-22,13,m.tone,'center',151);
      }
    }
    circle(x,y,5,white,3);text('YOU',x,y+17,12,white,'center');
    text('Amber   Rocks      ◇   Signals      ○   Dock      ⬡   Gate      ▭   Convoy',left+12,level+height-18,14,slate,'left',area-24);
    const selectedTarget=selected?.cmd.site===null?s.station:s.sites.find(site=>site.id===selected?.cmd.site);
    if(selectedTarget){
      text(selectedTarget.name+'   /   '+range(distance(p.pos,selectedTarget.pos))+'    '+bearing(p,selectedTarget.pos)+
        '    ΔY '+Math.round(selectedTarget.pos[1]-p.pos[1])+' m',left,top+574,16,white);
    }else text('Select a bearing or send a guidance order to resume flight.',left,top+574,15,white);
    fill(left,top+599,width,1,border);
    text('↑ ↓  Choose      ENTER / A  Send and resume       ESC / Back  Pause menu',left,top+624,15,blue);
  }
  function hit(event){
    const r=canvas.getBoundingClientRect();
    const x=(event.clientX-r.left)*w/r.width,y=(event.clientY-r.top)*h/r.height;
    return buttons.findIndex(a=>(x>=a.x&&x<a.x+a.wd&&y>=a.y&&y<a.y+a.ht)||
      (a.marker&&Math.hypot(x-a.marker[0],y-a.marker[1])<=15));
  }
  function down(event){
    if(press||event.button!==0)return;
    const index=hit(event);
    if(index<0)return;
    focus=index;press={id:event.pointerId,index};
    canvas.setPointerCapture?.(event.pointerId);chart();
  }
  function release(event){
    if(press?.id!==event.pointerId||!press)return;
    const index=press.index;
    press=null;
    if(event.type==='pointerup'&&hit(event)===index)onOrder(buttons[index].cmd);
  }
  function move(event){
    if(press)return;
    const index=hit(event);
    canvas.style.cursor=index<0?'default':'pointer';
    if(index>=0&&index!==focus){focus=index;chart();}
  }
  function step(delta){
    focus=(focus+delta+buttons.length)%buttons.length;
    chart();
  }
  function keyboard(e){
    if(!paused||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.code===opts.keys.map)return;
    const delta={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.code];
    if(delta)step(delta);
    else if(e.code==='Enter'&&!e.repeat)onOrder(buttons[focus].cmd);
    else if(e.code===opts.keys.dock&&!e.repeat&&paused.phase!=='transit')onOrder({dock:true});
    else return;
    e.preventDefault();e.stopPropagation();
  }
  function padMap({pressed,nav,horizontal}){
    if(!paused)return;
    if(nav||horizontal)step(nav||horizontal);
    else if(pressed.has('use'))onOrder(buttons[focus].cmd);
    else if(pressed.has('port')&&paused.phase!=='transit')onOrder({dock:true});
  }
  const handlers={pointerdown:down,pointermove:move,pointerup:release,pointercancel:release,lostpointercapture:release};
  function map(b){
    if(b!==paused){
      closeMap();
      paused=b;focus=0;
      canvas.style.pointerEvents='auto';canvas.style.touchAction='none';
      canvas.setAttribute('aria-label','Jump corridor. Use arrow keys and Enter to send a navigation order.');
      for(const [name,handler] of Object.entries(handlers))canvas.addEventListener(name,handler);
      document.addEventListener('keydown',keyboard);
    }
    chart();
  }
  function closeMap(){
    if(!paused)return;
    for(const [name,handler] of Object.entries(handlers))canvas.removeEventListener(name,handler);
    document.removeEventListener('keydown',keyboard);
    if(press&&canvas.hasPointerCapture?.(press.id))canvas.releasePointerCapture(press.id);
    press=paused=null;buttons=[];
    canvas.style.cursor=canvas.style.pointerEvents=canvas.style.touchAction='';
    canvas.setAttribute('aria-label','Flight instruments');
  }
  return {draw,map,closeMap,padMap};
}
