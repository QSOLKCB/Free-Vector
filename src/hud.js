import { Vector3 } from '../vendor/three/three.core.min.js';
import { boxSweep } from './hull.js';
import { REGIONS } from './atlas.js';
import { tacticalChart, course, degrees, range } from './chart.js';
import { HZ, LIMITS } from './sim.js';

const ice='#8af9ff', white='#fcffff', amber='#ffbe56', dark='rgba(3,17,27,.78)';
const pad=n=>String(Math.floor(n)).padStart(2,'0');
export function instruments(canvas) {
  const c=canvas.getContext('2d');
  const {map,closeMap}=tacticalChart(canvas,c,setup,text,path,circle);
  let w,h,x,y,hit,damage,warn,kill,notice;
  function reset(){closeMap();hit=damage=warn=kill=-500;notice=null;}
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
  function text(t,a,b,size=14,color=white,align='left'){
    c.font='bold '+size+'px monospace';
    c.textAlign=align;
    c.fillStyle=color;
    c.shadowColor='#03101c';c.shadowBlur=4;
    c.fillText(t,a,b);c.shadowBlur=0;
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
  function canopy(){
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
    text('K  /  07     •     PULSE   ∞',x,h-25,15,ice,'center');
  }
  function event(e,tick){
    if(e.type==='hit') hit=tick;
    if(e.type==='destroy') kill=tick;
    if(e.type==='impact') damage=tick;
    if(e.type==='discover'||e.type==='checkpoint')
      notice={tick,message:(e.type==='discover'?'FOUND   ':'PASSED   ')+e.name.toUpperCase()};
  }
  function draw(g,camera,cockpit,opts,fps) {
    setup();
    const [px,py,pz]=g.pos;
    const forward=new Vector3(0,0,-1).applyQuaternion(camera.quaternion);
    const heading=Math.atan2(forward.x,-forward.z);
    const altitude=py-g.terrain.height(px,pz);
    const pending=g.targets.filter(t=>t.hp);
    const route=g.route||[],next=route[g.progress];
    const region=REGIONS[g.terrain.region?.(px,pz)]||'Cinder Reach';
    const target=g.waypoint||next||pending[0];
    const nav=target&&!target.hp, color=g.waypoint?ice:amber;
    const active=target&&(opts.markers!==false||g.waypoint);
    if(cockpit) canopy();
    if(g.boosting&&opts.motion&&opts.effects){
      for(let i=0;i<48;i++){
        const a=i*2.4,r=.72+.52*((i*17+g.tick)%64)/64;
        const u=x*Math.cos(a),v=y*Math.sin(a);
        path([x+u*r,y+v*r,x+u*(r+.15),y+v*(r+.15)],'#c5faff67',1.5);
      }
    }
    const hot=g.tick-damage;
    if(hot<48&&opts.effects){
      c.strokeStyle='rgba(255,65,20,'+(.68-hot/75)+')';c.lineWidth=42;c.strokeRect(0,0,w,h);
    }
    // Show the next live objective. Direction remains well defined on a return pass.
    if(active){
      const point=new Vector3().fromArray(target.pos);
      const title=nav?target.name.toUpperCase():'D'+pad(target.id);
      const distance=point.distanceTo(new Vector3(px,py,pz));
      const body=point.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
      point.project(camera);
      const u=x*(1+point.x),v=y*(1-point.y);
      if(body.z<0&&u>70&&u<w-70&&v>95&&v<h-108){
        const radius=target.radius||12;
        const r=Math.min(114,Math.max(32,10+radius*y/(-body.z*Math.tan(camera.fov*Math.PI/360))));
        for(const a of [-1,1])for(const b of [-1,1]){
          const corner=[u+a*(r-12),v+b*r,u+a*r,v+b*r,u+a*r,v+b*(r-12)];
          path(corner,'#251e1f9c',4);path(corner,color,2);
        }
        // The nav panel already lists the destination and bearing. Keep
        // long landmark names away from the gunsight.
        const label=nav?range(distance):title+'   '+range(distance);
        text(label,u,Math.max(78,v-r-16),14,white,'center');
        if(!nav)for(let i=0;i<3;i++){
          c.fillStyle=i<target.hp?amber:dark;
          c.fillRect(u-20+14*i,v+r+7,12,4);
        }
      }else{
        const angle=Math.atan2(-body.y,body.x);
        c.save();c.translate(x,y);c.rotate(angle);c.translate(126,0);
        path([15,0,-10,-11,-5,0,-10,11],color,1,true);
        c.restore();
        if(!nav)text(title+'  '+range(distance),x,y+164,15,color,'center');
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
    if(g.tick-kill<88) text('DRONE DOWN',x,y+97,17,amber,'center');
    const training=g.mode==='training',scanning=g.mode==='survey'||g.mode==='impact';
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
    box(x-109,26,218,39);
    text('HDG   '+degrees(heading),x,46,16,white,'center');
    for(let n=1;n<=4;n++){
      for(const s of [-1,1])path([x+s*(55+n*10),42,x+s*(55+n*10),n%2?49:53],ice,1.5);
    }
    const cx=w-100,cy=98;
    circle(cx,cy,67,dark,1,true);
    circle(cx,cy,67,'#aae6efaa',1.5);
    circle(cx,cy,37,'#85e3ed4b');
    path([cx-55,cy,cx+55,cy],'#85e3ed42');
    path([cx-36,cy-54,cx,cy,cx+36,cy-54],'#85e3ed6a');
    function radar(pos,size,tint,limit=false){
      const dx=pos[0]-px,dz=pos[2]-pz,theta=Math.atan2(dx,-dz)-heading;
      const d=Math.hypot(dx,dz)/(training?48:100);
      if(limit&&d>60)return;
      circle(cx+Math.min(60,d)*Math.sin(theta),cy-Math.min(60,d)*Math.cos(theta),size,tint,1,true);
    }
    if(!training)for(const site of g.sites||[]){
      if(Math.abs(site.x-px)<=6000&&Math.abs(site.z-pz)<=6000)
        radar(site.pos,2.5,g.discovered.includes(site.id)?'#7bf0a9':'#c9d6d9',true);
    }
    for(const t of pending)radar(t.pos,t===target?5:3,t===target?amber:'#ff7747');
    if(next)radar(next.pos,5,amber);
    if(g.waypoint)radar(g.waypoint.pos,5,ice);
    path([cx,cy-9,cx-6,cy+7,cx,cy+4,cx+6,cy+7],ice,1,true);
    box(27,h-132,206,106);
    bar('SHIELD',g.shield,43,h-111,ice);
    bar(g.overheat?'COOLING':'BURNER',g.fuel,43,h-69,amber);
    box(w-240,h-132,213,106);
    text(Math.round(g.speed),w-222,h-105,26,white);
    text('M/S',w-157,h-102,14,ice);
    text('THR '+Math.round(g.throttle*100)+'%',w-42,h-103,14,white,'right');
    text('ALT '+Math.round(py)+' M',w-222,h-73,14);
    text('AGL '+Math.round(altitude)+' M',w-42,h-73,14,altitude<36?amber:white,'right');
    text('PULSE CANNON    ∞',w-222,h-46,15,ice);
    if(opts.fps)text(Math.round(fps)+' FPS',29,card+86);
    const margin=Math.min((g.terrain.extent||LIMITS.extent)-Math.max(Math.abs(px),Math.abs(pz)),LIMITS.ceiling-py);
    const ahead=g.pos.map((n,i)=>n+forward.getComponent(i)*g.speed*1.4);
    const hazard=margin<Math.max(750,g.speed*3)?'BOUNDARY  /  TURN BACK':
      g.boxes&&boxSweep(g.boxes,g.pos,ahead,10)!==null?'STRUCTURE  /  EVADE':
      (altitude<36||g.terrain.sweep(g.pos,ahead,LIMITS.clearance)!==null)?'TERRAIN  /  PULL UP':'';
    if(hazard){
      box(x-124,81,248,36);
      text(hazard,x,99,16,amber,'center');
      if(g.tick-warn>HZ){warn=g.tick;return true;}
    }
    return false;
  }
  return {draw,map,closeMap,event,reset};
}
