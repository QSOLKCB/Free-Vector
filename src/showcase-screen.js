// SPDX-License-Identifier: Apache-2.0
import {createShowcase,SCENES} from './showcase.js';
import {depthClearance} from './depths.js';
import {windLevel} from './atmosphere.js';
import {HZ} from './sim.js';
import {instruments} from './spectacle-instruments.js';

const $=id=>document.getElementById(id);
const number=scene=>String(SCENES.indexOf(scene)+1).padStart(2,'0');
export function showcaseMenu(panel,start,home,key){
  panel('instant','Showcase    /    Flight recorder','The Spectacle',
    'Ten automated flights. No progress or rewards. '+key('camera')+' changes view, '+key('hud')+' hides the overlay. Pause to change scenes.',
    [...SCENES.map(s=>[number(s)+'   '+s.title,()=>start(s.id),'scene-'+s.id]),['Main menu',home]]);
  $('actions').classList.add('courses','quick','fleet-courses','reels');
  for(const s of SCENES){
    const label=document.createElement('small');
    label.textContent=s.brief;
    $('scene-'+s.id).append(label);
  }
}

export function screening(id,{audio,view,hud,clock,opts,key}){
  const reel=createShowcase(id);
  const {state:g,kind,scene}=reel;
  function advance(){
    if(reel.done)return;
    reel.step();
    if(kind==='surface'){
      for(const e of g.events){
        view.event(e,g.tick,g,opts);
        audio.cue(e.type,e,g);
      }
    }else{
      view.stream(g,kind,opts);
      if(kind==='fleet')audio.fleet(g);
      else audio.jump(g);
    }
  }
  function legend(cockpit){
    const canvas=$('hud');
    if(canvas.hidden)return;
    const w=innerWidth,h=innerHeight,d=Math.min(2,devicePixelRatio);
    if(canvas.width!==Math.floor(w*d))canvas.width=w*d;
    if(canvas.height!==Math.floor(h*d))canvas.height=h*d;
    const c=canvas.getContext('2d');
    c.setTransform(d,0,0,d,0,0);
    c.clearRect(0,0,w,h);
    instruments(canvas,g,kind,opts,cockpit);
    const x=w*.04,y=h-54,len=w-2*x;
    c.fillStyle='#041323de';c.fillRect(x,y,len,34);
    c.font='bold 13px monospace';c.textBaseline='middle';c.textAlign='left';
    c.fillStyle='#9deaff';c.fillText(number(scene)+' / '+scene.title.toUpperCase(),x+13,y+17,len*.56);
    c.textAlign='right';c.fillStyle='#fff3da';
    c.fillText(w<630?'ESC   PAUSE':key('camera')+'  VIEW    '+key('hud')+'  CLEAN    ESC  PAUSE',w-x-13,y+17,len*.41);
    c.fillStyle='#ff794a';c.fillRect(x,y-2,len*g.tick/scene.ticks,2);
  }
  function draw(dt,cockpit){
    clock.advance(dt,advance);
    if(kind==='surface'){
      const [x,y,z]=g.pos;
      audio.update(g.speed,g.boosting,g.under?depthClearance(g):y-g.terrain.height(x,z),
        g,g.profile,g.atmosphere?windLevel(y):1);
      view.draw(g,opts,false,g.tick/HZ,cockpit);
    }else{
      audio.ship(g,kind);
      if(kind==='jump')view.drawPassage(g,opts,cockpit);
      else view.drawFleet(g,opts,cockpit);
    }
    legend(cockpit);
    return reel.done;
  }
  function snapshot(){
    const p=g.player??g;
    return {id,kind,tick:g.tick,seed:reel.seed,status:g.status,pos:p.pos.slice(),q:p.q.slice(),
      quality:opts.quality,audio:audio.stats(),stats:kind==='surface'?view.stats():
        kind==='fleet'?view.fleetStats():view.passageStats()};
  }
  return {id,scene,draw,snapshot,next:SCENES[(SCENES.indexOf(scene)+1)%SCENES.length].id};
}
