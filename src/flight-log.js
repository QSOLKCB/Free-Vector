// Sortie-local inputs are the save format. Rebuild collision indices, actors,
// timers and consequences by playing those inputs through the same simulation.
import { createGame, step } from './sim.js';
import { MISSIONS } from './under-missions.js';
const format='free-vector.underworld.v1';
const keys=['pitch','yaw','roll','dx','dy','throttle','fire','secondary','boost','select',
  'selectSecondary','cycle','cycleSecondary','level','assist'];
const duration=120*60*45, maxRuns=60000;
const storageKey='fv.005.story';
export const chapters=Object.keys(MISSIONS).filter(k=>MISSIONS[k].group==='story');
export const stages=Object.keys(MISSIONS).filter(k=>MISSIONS[k].group==='arcade');

export function beginRecord(g,options){
  return {format,seed:g.seed,options:{...options,profile:g.profile},runs:[],duration:0};
}

export function recordInput(tape,g,input){
  if(!tape||tape.full)return;
  const values=keys.map(k=>input[k]??(k==='assist'?true:0));
  // The map is a pilot input too. A waypoint can alter assisted steering.
  const wp=g.waypoint?JSON.stringify(g.waypoint):'';
  const last=tape.runs.at(-1);
  if(tape.duration>=duration||tape.runs.length>=maxRuns){tape.full=true;return;}
  if(last&&last[2]===wp&&values.every((n,i)=>n===last[1][i]))last[0]++;
  else tape.runs.push([1,values,wp]);
  tape.duration++;
}

function fingerprint(g){
  return JSON.stringify([g.tick,g.pos,g.q,g.speed,g.shield,g.combat.hull,g.combat.ammo,g.under.log,
    g.combat.objects.map(t=>[t.id,t.hp]),g.living.phase,g.living.score,g.status]);
}
export function recording(g,tape){
  if(!tape||tape.full||g.tick!==tape.duration)return null;
  return JSON.stringify({...tape,signature:fingerprint(g)});
}

export function replayRecord(source,checkpoint=false){
  const t=JSON.parse(source);
  if(t.format!==format||!Number.isInteger(t.seed)||t.seed!==(t.seed>>>0)||
      !Number.isSafeInteger(t.duration)||t.duration<1||t.duration>duration||
      !Array.isArray(t.runs)||t.runs.length>maxRuns||t.full||
      (checkpoint&&!chapters.includes(t.options.scenario)))throw Error('Unknown flight record');
  const g=createGame(t.seed,'underworld',t.options);
  for(const [count,values,wp] of t.runs){
    if(!Number.isInteger(count)||count<=0||count+g.tick>t.duration||
        !Array.isArray(values)||values.length!==keys.length||typeof wp!=='string'||
        values.some(v=>typeof v!=='boolean'&&!Number.isFinite(v)))throw Error('Invalid flight input');
    const input=Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
    for(let i=0;i<count;i++){
      if(g.status!=='flying')throw Error('Flight already settled');
      g.waypoint=wp?JSON.parse(wp):null;
      step(g,input);
    }
  }
  if(g.tick!==t.duration||fingerprint(g)!==t.signature||
     (checkpoint&&(g.status!=='flying'||g.under.checkpoint!==g.tick)))
    throw Error('Checkpoint could not be reproduced');
  delete t.signature;
  return {game:g,tape:t};
}

// Score uses a maximum. Story uses a prefix of unique episode IDs. A practice
// flight or an out-of-order win cannot grant any later chapter.
export function journal(storage=()=>globalThis.localStorage){
  let complete=[],best=0,save=null;
  try{
    const j=JSON.parse(storage().getItem(storageKey));
    if(j?.format===format){
      if(Array.isArray(j.complete)&&j.complete.every((s,i)=>s===chapters[i]))complete=j.complete;
      if(Number.isSafeInteger(j.best)&&j.best>0)best=j.best;
      if(typeof j.save==='string'&&j.save.length<4000000)save=j.save;
    }
  }catch{}
  function persist(){
    try{storage().setItem(storageKey,JSON.stringify({format,complete,best,save}));return true;}
    catch{return false;}
  }
  return {
    state:()=>({complete:[...complete],best,save}),
    checkpoint(g,tape){
      if(g.status!=='flying'||g.under?.checkpoint!==g.tick||
         g.under.scenario!==chapters[complete.length]||tape?.options.practice)return false;
      const next=recording(g,tape);
      if(!next)return false;
      save=next;
      return persist();
    },
    record(g,practice=false){
      if(!g.under||g.status!=='won'||practice)return;
      const key=g.under.scenario;
      if(chapters.includes(key)&&key===chapters[complete.length]){
        complete.push(key);
        save=null;
        return persist()?'Chapter logged':'Chapter logged for this session';
      }
      if(stages.includes(key)&&Number.isSafeInteger(g.living.score)&&g.living.score>best){
        best=g.living.score;
        return persist()?'New episode best':'Episode best for this session';
      }
    }
  };
}
