// Living Free Flight. A dispatch is a new sortie with a never-reused serial.
// Off-screen flights depart permanently. No reset-on-return sector spawns.
import { CEILING, CLOUD_BASE, CLOUD_TOP, UPPER } from './atmosphere.js';
import { spawn } from './squadron.js';
import { freight } from './freight.js';
import { obstacle } from './expedition.js';
import { cache } from './sorties.js';

export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const limits={frontier:[4,15,2],hostile:[8,10,3],warzone:[12,7,4]};
const regions={
  rift:['raid','ambush','patrol'],iron:['scramble','fleet','raid'],
  verdant:['raid','escort','patrol'],glass:['interception','salvage','ambush'],
  ash:['scramble','fleet','patrol']
};

// Regional leads alternate within the same density, altitude and recovery
// budget. Keep upper flights, recovery probes and guardians unchanged.
const patrols={
  iskra:['scout','interceptor','scout'],vesper:['interceptor','interceptor','scout'],
  aurelia:['scout','heavy','interceptor'],pelagos:['scout','scout','interceptor'],
  brimstone:['heavy','interceptor','heavy'],noctis:['interceptor','heavy','interceptor']
};
export function call(g,speaker,code,text,seconds=4){
  const r={speaker,text,code,until:g.tick+seconds*120};
  g.living.radio=r;
  g.events.push({...r,type:'radio',pos:g.pos.slice()});
}

// Put the approach on a visible bearing. At a ridge, shorten the approach
// or try a rising approach. The final vehicle clearance check is in spawn.
export function ahead(g,nose,range,side=0,lift=0){
  const planar=Math.hypot(nose.x,nose.z),n=planar||1,bound=g.terrain.extent-120;
  const top=g.atmosphere?CEILING-120:3620;
  const vertical=g.atmosphere&&planar<1e-6;
  const rightX=vertical?1:-nose.z/n, rightZ=vertical?0:nose.x/n;
  const clamp=x=>Math.max(-bound,Math.min(x,bound));
  const [x,y,z]=g.pos;
  let p;
  for(const scale of [1,.78,.55]){
    const d=range*scale;
    if(g.atmosphere){
      // A steep climb can consume all available headroom. Bend the approach
      // inward near the top rather than materialise craft on the pilot.
      const headroom=top-y, bend=nose.y>.7&&headroom<d*.5?d*.75:0;
      p=[clamp(x+d*nose.x+side*rightX),Math.max(150,Math.min(top,y+d*nose.y+lift)),
        clamp(z+d*nose.z+side*rightZ+(z>0?-bend:bend))];
    }else{
      p=[clamp(x+d*nose.x-side*nose.z/n),Math.max(150,Math.min(top,y+d*nose.y+lift)),
        clamp(z+d*nose.z+side*nose.x/n)];
    }
    p[1]=Math.max(p[1],g.terrain.height(p[0],p[2])+90);
    if(obstacle(g,g.pos,p)===null)return p;
  }
  p[1]=Math.max(p[1],y+270);
  if(g.atmosphere)p[1]=Math.min(top,p[1]);
  return p;
}

function retire(g){
  const c=g.combat;
  function retained(t){
    if(t.depth||!t.air||((t.hp||g.tick-t.deadTick<360)&&distance(t.pos,g.pos)<7800&&!t.arrived))return true;
    if(c.focus===t.id){c.focus=null;c.lock=0;}
    delete g.encounters[t.id];
    return false;
  }
  c.objects=c.objects.filter(retained);
  c.allies=c.allies.filter(retained);
}

function dispatch(g,nose,clearAhead){
  const c=g.combat,l=g.living;
  const region=g.terrain.region(g.pos[0],g.pos[2]);
  const [cap,seconds,size]=limits[c.density];
  const threats=c.objects.filter(t=>t.hp&&t.air);
  const pressing=threats.filter(t=>distance(g.pos,t.pos)<1950).length;
  const weak=g.shield<28||c.hull<48;
  const busy=pressing>=size||threats.length>=cap;
  const nearTown=g.sites.some(s=>['settlement','pad'].includes(s.kind)&&distance(s.pos,g.pos)<3000);
  const wave=++l.wave;
  const hash=(Math.imul(g.seed^wave,2654435761)>>>0);
  const y=g.pos[1], cloud=g.atmosphere&&y>=CLOUD_BASE&&y<CLOUD_TOP;
  const high=g.atmosphere&&y>=UPPER;
  const deck=cloud?['ambush','raid','patrol']:high?['interception','fleet','salvage']:regions[region];
  let type=deck[(wave-1+g.seed%3)%3];
  if(wave===1)type=cloud?'ambush':!high&&region==='verdant'?'raid':'interception';
  // Hull damage lasts the whole flight. Give one quiet interval, then
  // restart with a single scout and supplies once the sky is clear.
  else if(clearAhead&&!weak&&pressing>=size&&threats.length<cap)type='probe';
  else if(busy||weak&&(pressing||l.dispatch!=='assistance'))type='assistance';
  else if(weak)type='probe';
  else if(wave%6===0)type='guardian';
  else if(l.request&&wave%2===0)type='reinforce';
  else if(nearTown&&!cloud)type=region==='iron'?'scramble':'escort';
  l.request=false;
  l.dispatch=type;
  const delay=cloud?Math.min(seconds,10):high?Math.min(seconds,11):seconds;
  l.next=g.tick+(delay+(weak?4:busy?2:0))*120;
  if(g.atmosphere){
    l.dispatchAltitude=y;
    l.dispatchTick=g.tick;
  }
  const squad='wing:v1:'+g.seed+'/'+(patrols[g.worldId]?g.worldId+'/':'')+region+'/'+wave;
  const wing=(kind,slot,ally,pos,order)=>spawn(g,{kind,slot,ally,pos,order,
    squad:squad+(ally?'/U':'/D'),id:squad+(ally?'/U':'/D')+slot});
  const rescue=type==='raid'||type==='escort';
  const range=type==='probe'&&g.atmosphere?1250:cloud?(wave===1?760:1160):high?(wave===1?1250:1850):
    wave===1?1040:Math.min(2850,1460+g.speed*1.9);
  if(rescue){
    const pos=ahead(g,nose,range+380,430,110);
    const dest=g.sites.filter(s=>s.kind==='settlement'||s.kind==='pad')
      .sort((a,b)=>distance(pos,a.pos)-distance(pos,b.pos))[0];
    const ship=spawn(g,{id:squad+'/cargo',kind:'cargo',name:region==='iron'?'Ore tender':'Union mail',
      pos,order:'transit',destination:[dest.x,dest.ground+650,dest.z],
      originId:'route:v1:'+region,destinationId:dest.identity});
    if(ship)call(g,'Mara','mayday','Freight lane under attack. Can you cover us?');
  }
  if(type==='salvage'||weak){
    if(c.pickups.some(p=>p.relief&&p.id===g.waypoint?.pickup))g.waypoint=null;
    c.pickups=c.pickups.filter(p=>!p.relief);
    cache(c,squad,weak?'shield':'power',ahead(g,nose,470));
    c.pickups.at(-1).relief=true;
  }
  if(type==='assistance'||rescue||type==='fleet'||wave===1||nearTown){
    const count=type==='fleet'||type==='assistance'?2:1;
    for(let i=0;i<count;i++)
      wing('interceptor',i,true,ahead(g,nose,630+i*280,(i?1:-1)*(high?825:370),95),rescue?'escort':'patrol');
    if(!rescue&&type==='assistance')call(g,'Kite','station',weak?'Covering your retreat. Take the shield cell.':'Union patrol on station. Watch the ridge.');
  }
  if(type==='assistance')return;
  const local=patrols[g.worldId];
  const lead=type==='probe'?'scout':type==='guardian'?'guardian':high?'interceptor':
    local?local[(wave-1)%local.length]:region==='ash'?'heavy':
    region==='glass'||type==='interception'&&wave>1?'interceptor':'scout';
  // A second flight crosses the approach in Warzone. Altitude and speed
  // affect the first point, the region selects the remaining formation.
  const count=Math.min(cap-threats.length,weak||type==='probe'?1:size+(type==='fleet'?1:0));
  for(let i=0;i<count;i++){
    const kind=i===0?lead:high&&i===1?'heavy':i===1&&region!=='iron'?'interceptor':i===2?'heavy':'scout';
    const side=(i%2?1:-1)*Math.ceil(i/2)*(type==='ambush'?465:230);
    const lift=i&&(high||cloud)?(i%2?-1:1)*(high?370:165):i*45;
    const pos=ahead(g,nose,range+i*245,side,lift+(hash%35)-17);
    wing(kind,i,false,pos,rescue?'raid':type==='fleet'?'patrol':'intercept');
  }
  if(!rescue)call(g,'Kite','contact',type==='guardian'?'Warden on your nose. Keep moving.':
    type==='reinforce'?'Their reinforcements just arrived.':cloud?'Contacts in the cloud. Watch both flanks.':
    high?'High patrol. Check above and below.':'Contact ahead. Dominion flight crossing.');
}

export function freeSky(g,nose){
  const c=g.combat,l=g.living;
  c.freighters=freight(g);
  if(g.tick%60===0)retire(g);
  // A fast vertical transit can leave the last encounter kilometres away.
  // A new request still passes through the ordinary pressure and cap checks.
  let transit=false,clearAhead=false;
  if(g.atmosphere&&g.tick%60===0&&g.tick-l.dispatchTick>=480){
    transit=Math.abs(g.pos[1]-l.dispatchAltitude)>=2100;
    clearAhead=!c.objects.some(t=>{
      if(!t.air||!t.hp)return false;
      const d=distance(g.pos,t.pos);
      const dot=(t.pos[0]-g.pos[0])*nose.x+(t.pos[1]-g.pos[1])*nose.y+(t.pos[2]-g.pos[2])*nose.z;
      return d<2600&&dot>d*.8;
    });
  }
  const catchup=clearAhead&&g.tick-l.dispatchTick>=Math.max(6,limits[c.density][1]*.66)*120;
  if(g.tick>=l.next||transit||catchup)dispatch(g,nose,clearAhead);
  // Independent fighting pair on the edge of the launch corridor, with
  // live bolts and damage even if the pilot heads the other way.
  if(g.tick===0){
    const squad='border:v1:'+g.seed;
    for(const ally of [true,false])spawn(g,{id:squad+'/'+ally,kind:ally?'interceptor':'scout',
      pos:ahead(g,nose,ally?2250:3250,-2100,590),ally,order:'patrol'});
  }
}
