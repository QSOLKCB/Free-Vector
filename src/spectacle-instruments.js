// SPDX-License-Identifier: Apache-2.0
import {presentation} from './presentation.js';
import {dockingInfo} from './capital.js';
import {SECTORS} from './capital-combat.js';

const unit=n=>Math.min(1,Math.max(0,n));
const amber='#ffc675',ice='#82ecff',red='#ff856d',mint='#8cfbd0';

export function readGlass(state,kind){
  const ship=state.player??state, reactor=ship.systems?.reactor;
  const sectors=ship.shields,low=sectors?Math.min(...sectors):ship.shield??100;
  const shield=unit(low/(ship.shieldMax||100));
  const sector=sectors?.length>1?SECTORS[sectors.indexOf(low)]:null;
  let approach;
  if(kind==='jump'&&!state.site&&state.phase!=='transit')approach=state.info;
  if(kind==='fleet'&&state.home&&(state.assist==='dock'||ship.precision))
    approach=dockingInfo(state);
  const guided=approach&&Number.isFinite(approach.offset)&&approach.limit>0;
  const power=reactor?reactor.hp/reactor.max:ship.energy/(ship.maxEnergy||1);
  return {
    shield,sector,hot:!!ship.overheat,boost:!!ship.boosting,
    core:unit(Number.isFinite(power)?power:(ship.fuel??100)/100),
    bus:reactor?'CORE':Number.isFinite(power)?'CELL':'BURN',
    approach:guided?(approach.clearance>0?'CLEAR':approach.offset>=approach.limit?'OFFSET':'AXIS'):null,
    offset:guided?unit(approach.offset/approach.limit):0
  };
}

// Only the physical edge rails move. Neither the camera nor the central sight
// is moved here. The labelled approach panel remains the admission authority.
export function instruments(canvas,state,kind,opts,cockpit){
  const q=presentation(opts);
  if(!q.feedback||canvas.hidden||canvas.width<440||canvas.height<315)return;
  const g=readGlass(state,kind);
  const warn=g.shield<.25;
  if(!cockpit&&!warn&&!g.hot&&!g.approach)return;
  const c=canvas.getContext('2d'),scale=Math.min(canvas.width/960,canvas.height/540,2.5);
  const h=canvas.height/scale,w=canvas.width/scale;
  const dy=cockpit&&q.shake&&g.boost?.86*Math.sin(state.tick*.39):0;
  c.save();
  c.setTransform(scale,0,0,scale,0,0);
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  c.font='bold 10px monospace';c.textAlign='center';c.textBaseline='middle';
  for(const side of [-1,1]){
    const port=side<0;
    const name=port?(g.sector??'FIELD').toUpperCase():g.hot?'HOT':g.approach??g.bus;
    const value=port?g.shield:g.approach?1-g.offset:g.core;
    const alert=port?warn:g.hot||g.approach==='OFFSET'||!g.approach&&g.core<.25;
    const ink=alert?red:g.approach==='CLEAR'&&!port?amber:port?ice:mint;
    if(!cockpit&&!alert&&(port||!g.approach))continue;
    c.save();
    c.translate(port?0:w,h*.55+side*dy);
    c.rotate(side*Math.PI*.5);
    const k=c.createLinearGradient(0,0,0,20);
    k.addColorStop(0,'#030a12');k.addColorStop(.72,'#122a37ed');k.addColorStop(1,'#06131bda');
    c.beginPath();c.moveTo(-116,0);c.lineTo(-96,16);c.lineTo(-37,16);
    c.lineTo(-31,20);c.lineTo(31,20);c.lineTo(37,16);c.lineTo(96,16);c.lineTo(116,0);
    c.closePath();c.fillStyle=k;c.fill();c.strokeStyle=ink+'83';c.lineWidth=.85;c.stroke();
    c.fillStyle=ink;c.fillText(name,0,10,55);
    for(let i=0;i<10;i++){
      c.fillStyle=i<Math.round(value*10)?ink:'#334c57';
      for(const d of [-1,1])c.fillRect(d*(39+i*5.5)-1.75,5,3.5,i%5?5:8);
    }
    c.restore();
  }
  c.restore();
}
