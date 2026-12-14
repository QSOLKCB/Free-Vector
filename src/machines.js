// Closed machine solids. Every tick translates each rigid leaf linearly from
// its previous position. The render pass reads the same final bounds.
const kinds={rift:'lift',iron:'piston',ash:'turbine',glass:'conduit',verdant:'shutter'};
const periods={rift:840,iron:630,ash:510,glass:720,verdant:960};
const axes={rift:1,iron:0,ash:0,glass:1,verdant:1};
const span=[240,200];
const gap=82;

export function installMachinery(g){
  const u=g.under, boxes=[...g.boxes];
  for(const f of Object.values(u.facilities)){
    for(const key of ['gate','escape']){
      const pos=f.nodes[key], axis=key==='gate'?axes[f.id]:1-axes[f.id];
      const role=key==='gate'?kinds[f.id]:'shutter';
      const travel=span[axis]-gap;
      for(const sign of [-1,1]){
        const min=[pos[0]-240,pos[1]-200,pos[2]-25];
        const max=[pos[0]+240,pos[1]+200,pos[2]+25];
        const site=['machine',f.id,key,sign].join('/');
        if(sign===1)min[axis]=pos[axis]+gap;
        else max[axis]=pos[axis]-gap;
        const envelope={min:[...min],max:[...max]};
        if(sign===1)envelope.max[axis]+=travel;
        else envelope.min[axis]-=travel;
        const b={min,max,site,facility:f.id,role,axis,key,sign,travel,envelope,
          delta:[0,0,0],period:periods[f.id],phase:(g.seed%211)+(key==='gate'?0:134)};
        u.hazards.push(b);
        boxes.push(b);
      }
    }
  }
  if(['industry','beneath','navigation'].includes(u.scenario)){
    const f=u.facilities[u.region];
    const [x,y,z]=f.nodes.gate,site='shutter:'+f.id;
    boxes.push({min:[x-240,y-200,z+210],max:[x+240,y+200,z+230],facility:f.id,site,role:'barrier'});
    g.combat.objects.push({id:site,site,name:'Security shutter',kind:'relay',faction:'faction:v1:dominion',
      pos:[x,y,z+220],radius:10,required:true,hp:4,maxHp:4,deadTick:null});
    g.combat.total++;
  }
  g.boxes=Object.freeze(boxes);
  advanceMachines(g);
}

export function advanceMachines(g){
  const u=g.under;
  u.warning='';
  if(u.alarm&&u.alarmAt===undefined)u.alarmAt=g.tick;
  for(const b of u.hazards){
    const f=u.facilities[b.facility],p=f.nodes[b.key],i=b.axis;
    const phase=(g.tick+b.phase)*2*Math.PI/b.period;
    // On alarm the outboard shutters retract and the entry pair closes
    // down to the safe bypass. Never snap a leaf across a moving craft.
    const opening=.5+.5*Math.cos(phase);
    const alarm=u.alarm&&u.region===f.id;
    const target=alarm?Number(b.key==='escape'):opening;
    const lo=p[i]+(b.sign===1?gap:-span[i])+b.sign*b.travel*target;
    const delta=lo-b.min[i];
    const step=g.tick?Math.max(-1.2,Math.min(1.2,delta)):delta;
    b.min[i]+=step;
    b.max[i]=b.min[i]+b.travel;
    b.delta[i]=g.tick?step:0;
    if(b.sign===-1||u.near!==f.id)continue;
    const d=Math.hypot(g.pos[0]-p[0],g.pos[1]-p[1],g.pos[2]-p[2]);
    if(d<1250&&(!alarm||b.key==='gate')){
      u.warning=b.role.toUpperCase()+(step<0?' CLOSING':' TRANSIT')+' · HOLD CENTRE';
      if(g.tick>=(b.warnAt??0)){
        b.warnAt=g.tick+540;
        g.events.push({type:'warning',name:u.warning,pos:p.slice()});
      }
    }
  }
  const gate=g.combat.objects.find(t=>t.id==='shutter:'+u.region);
  if(gate?.hp&&Math.hypot(...g.pos.map((v,i)=>v-gate.pos[i]))<1620){
    u.warning='SECURITY SHUTTER · FIRE TO OPEN';
  }
  if(u.surge>0&&u.surge<420)u.warning='HEAT SURGE · CLIMB ABOVE CORE';
  if(u.alarm&&(g.tick-u.alarmAt)%107===0){
    const f=u.facilities[u.region];
    const p=f.nodes[(g.tick-u.alarmAt)%214?'arena':'escape'];
    const pos=[p[0]+(g.tick%2?1:-1)*168,p[1]-102,p[2]+96];
    g.events.push({type:'blast',kind:'power',id:'vent/'+g.tick,pos,radius:36,ground:p[1]-140});
  }
}
