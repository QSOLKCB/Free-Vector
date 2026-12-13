import { Vector3, Quaternion } from '../vendor/three/three.core.min.js';
import { HZ, LIMITS } from './sim.js';

const ice='#8af9ff', white='#fcffff', amber='#ffbe56', dark='rgba(3,17,27,.78)';
const pad=n=>String(Math.floor(n)).padStart(2,'0');
export function instruments(canvas) {
  const c=canvas.getContext('2d');
  let w,h,x,y,hit,damage,warn,kill;
  function reset(){hit=damage=warn=kill=-500;}
  reset();
  function setup() {
    const density=Math.min(devicePixelRatio,2);
    const scale=Math.min(1.6,Math.max(.63,Math.min(innerHeight/760,innerWidth/1160)));
    if(canvas.width!==Math.round(innerWidth*density)||canvas.height!==Math.round(innerHeight*density)){
      canvas.width=Math.round(innerWidth*density);canvas.height=Math.round(innerHeight*density);
    }
    w=innerWidth/scale; h=innerHeight/scale; x=w/2;y=h/2;
    c.setTransform(density*scale,0,0,density*scale,0,0);
    c.clearRect(0,0,w,h);
    c.lineJoin='round';c.textBaseline='middle';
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
  }
  function draw(g,camera,cockpit,opts,fps) {
    setup();
    const [px,py,pz]=g.pos;
    const forward=new Vector3(0,0,-1).applyQuaternion(camera.quaternion);
    const heading=Math.atan2(forward.x,-forward.z);
    const altitude=py-g.terrain.height(px,pz);
    const pending=g.targets.filter(t=>t.hp);
    const target=pending[0];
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
    if(target){
      const point=new Vector3().fromArray(target.pos);
      const distance=point.distanceTo(new Vector3(px,py,pz));
      const body=point.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
      point.project(camera);
      const u=x*(1+point.x),v=y*(1-point.y);
      if(body.z<0&&u>70&&u<w-70&&v>95&&v<h-108){
        const r=Math.min(114,Math.max(32,10+target.radius*y/(-body.z*Math.tan(camera.fov*Math.PI/360))));
        for(const a of [-1,1])for(const b of [-1,1]){
          const corner=[u+a*(r-12),v+b*r,u+a*r,v+b*r,u+a*r,v+b*(r-12)];
          path(corner,'#251e1f9c',4);path(corner,amber,2);
        }
        const dist=distance>1500?(distance/1000).toFixed(2)+' KM':Math.round(distance)+' M';
        text('D'+pad(target.id)+'   '+dist,u,v-r-16,14,white,'center');
        for(let i=0;i<3;i++){
          c.fillStyle=i<target.hp?amber:dark;
          c.fillRect(u-20+14*i,v+r+7,12,4);
        }
      }else{
        const angle=Math.atan2(-body.y,body.x);
        c.save();c.translate(x,y);c.rotate(angle);c.translate(126,0);
        path([15,0,-10,-11,-5,0,-10,11],amber,1,true);
        c.restore();
        text('D'+pad(target.id)+'  '+(distance/1000).toFixed(1)+' KM',x,y+164,15,amber,'center');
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
    box(27,26,226,68);
    text(g.mode==='free'?'FREE FLIGHT':'DRONES    '+(5-pending.length)+' / 5',42,46,15,ice);
    const secs=Math.ceil(g.remaining);
    text(g.mode==='free'?'CINDER REACH':pad(secs/60)+':'+pad(secs%60)+'   REMAINING',42,75,18);
    box(x-109,26,218,39);
    text('HDG   '+String(Math.round((heading*180/Math.PI+360)%360)%360).padStart(3,'0')+'°',x,46,16,white,'center');
    for(let n=1;n<=4;n++){
      for(const s of [-1,1])path([x+s*(55+n*10),42,x+s*(55+n*10),n%2?49:53],ice,1.5);
    }
    const cx=w-100,cy=98;
    circle(cx,cy,67,dark,1,true);
    circle(cx,cy,67,'#aae6efaa',1.5);
    circle(cx,cy,37,'#85e3ed4b');
    path([cx-55,cy,cx+55,cy],'#85e3ed42');
    path([cx-36,cy-54,cx,cy,cx+36,cy-54],'#85e3ed6a');
    path([cx,cy-9,cx-6,cy+7,cx,cy+4,cx+6,cy+7],ice,1,true);
    for(const t of pending){
      const dx=t.pos[0]-px,dz=t.pos[2]-pz,theta=Math.atan2(dx,-dz)-heading;
      const d=Math.min(60,Math.hypot(dx,dz)/48);
      circle(cx+d*Math.sin(theta),cy-d*Math.cos(theta),t===target?5:3,t===target?amber:'#ff7747',1,true);
    }
    box(27,h-132,206,106);
    bar('SHIELD',g.shield,43,h-111,ice);
    bar(g.overheat?'COOLING':'BURNER',g.fuel,43,h-69,amber);
    box(w-240,h-132,213,106);
    text(Math.round(g.speed),w-222,h-105,26,white);
    text('M/S',w-157,h-102,14,ice);
    text('THR '+Math.round(g.throttle*100)+'%',w-42,h-103,14,white,'right');
    text('ALT   '+Math.round(altitude)+' M',w-222,h-73,15);
    text('PULSE CANNON    ∞',w-222,h-46,15,ice);
    if(opts.fps)text(Math.round(fps)+' FPS',29,116);
    const margin=Math.min(LIMITS.extent-Math.max(Math.abs(px),Math.abs(pz)),LIMITS.ceiling-py);
    const ahead=g.pos.map((n,i)=>n+forward.getComponent(i)*g.speed*1.4);
    const hazard=margin<Math.max(750,g.speed*3)?'BOUNDARY  /  TURN BACK':
      (altitude<36||g.terrain.sweep(g.pos,ahead,LIMITS.clearance)!==null)?'TERRAIN  /  PULL UP':'';
    if(hazard){
      box(x-124,81,248,36);
      text(hazard,x,99,16,amber,'center');
      if(g.tick-warn>HZ){warn=g.tick;return true;}
    }
    return false;
  }
  function map(g){
    setup();
    c.fillStyle='rgba(1,11,17,.88)';c.fillRect(0,0,w,h);
    const side=Math.min(w*.85,h*.78),s=side/18000;
    c.save();c.translate(x,y);
    for(let j=-90;j<90;j++)for(let i=-90;i<90;i++){
      const z=g.terrain.height(i*100,j*100);
      c.fillStyle=z<=0?'#20819b':'hsl(197 24% '+(14+z/28)+'%)';
      c.fillRect(i*100*s,j*100*s,100*s+1,100*s+1);
    }
    for(const t of g.targets){
      if(!t.hp) continue;
      const u=t.pos[0]*s,v=t.pos[2]*s;
      circle(u,v,6,amber,1,true);text('D'+pad(t.id),u+14,v,14);
    }
    const dir=new Vector3(0,0,-1).applyQuaternion(new Quaternion().fromArray(g.q));
    c.translate(g.pos[0]*s,g.pos[2]*s);c.rotate(Math.atan2(dir.x,-dir.z));
    path([0,-14,-9,9,0,5,9,9],ice,1,true);c.restore();
    text('CINDER REACH   /   NORTH UP   /   18 KM',x,y-side/2-33,18,white,'center');
    text('FLIGHT PAUSED   •   ESC FOR MENU',x,y+side/2+34,15,ice,'center');
  }
  return {draw,map,event,reset};
}
