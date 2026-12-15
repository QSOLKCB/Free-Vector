// SPDX-License-Identifier: Apache-2.0
// Local cockpit synthesis. The gate's field drives a proximity transducer.
// All cues share the player's effects level, limiter and pause/dispose path.
import {combatPosition} from './audio.js';

const listeners=new WeakMap();
const clips=new WeakMap();

// Integrate the chirp frequency so the phase stays continuous. The voices
// are deterministic and mono until positioned in the listener's frame.
function synth(context,kind){
  let bank=clips.get(context);
  if(!bank)clips.set(context,bank=new Map());
  if(bank.has(kind))return bank.get(kind);
  const [seconds,f0,f1,ratio,amount]={
    pulse:[.54,119,156,2.01,.24], jump:[1.48,102,920,1.503,.32],
    arrival:[1.17,438,146,2.49,.26], survey:[.7,392,588,1.5,.22],
    deny:[.29,152,87,3.01,.18], impact:[.22,145,42,1.24,.35],
    beam:[.19,822,226,1.4,.17]
  }[kind];
  const rate=24000,buffer=context.createBuffer(1,Math.ceil(rate*seconds),rate);
  const samples=buffer.getChannelData(0);
  let phase=0;
  for(let i=0;i<samples.length;i++){
    const t=i/samples.length,f=f0+(f1-f0)*t*t;
    phase+=2*Math.PI*f/rate;
    const swell=Math.sin(Math.PI*t);
    const body=.59*Math.sin(phase)+.26*Math.sin(phase*ratio)+.15*Math.sin(phase*.5);
    samples[i]=body*amount*swell*swell;
  }
  bank.set(kind,buffer);
  return buffer;
}

function play(audio,kind,ship,point){
  if(audio.voices.size>=20)return;
  const c=audio.context,voice=c.createBufferSource(),gain=c.createGain(),pan=c.createStereoPanner();
  const position=combatPosition(ship,point);
  voice.buffer=synth(c,kind);
  gain.gain.value=position.level;
  pan.pan.value=position.pan;
  voice.connect(gain).connect(pan).connect(audio.fx);
  audio.voices.add(voice);
  voice.onended=()=>{
    voice.disconnect();gain.disconnect();pan.disconnect();audio.voices.delete(voice);
  };
  voice.start();
}

export function jumpSound(audio,b){
  if(!audio.active||!audio.context)return;
  let last=listeners.get(b);
  if(!last)listeners.set(b,last={tick:-1,pulse:-1,combat:-1,phase:'departure',finds:0});
  if(b.tick<=last.tick)return;
  const p=b.player;
  // Sample persistent changes instead of requiring an exact rendered tick.
  if(last.phase!==b.phase)play(audio,b.phase==='transit'?'jump':'arrival',p,p.pos);
  if(b.discoveries.length>last.finds)play(audio,'survey',p,p.pos);
  if(b.phase==='departure'&&b.tick>=last.pulse){
    play(audio,'pulse',p,b.gate.pos);
    const range=Math.hypot(...b.gate.pos.map((v,i)=>v-p.pos[i]));
    last.pulse=b.tick+Math.round(72+Math.min(range/23,180));
  }
  if(b.info.reason&&b.info.reason!==last.reason&&b.phase!=='transit')
    play(audio,'deny',p,p.pos);
  if(b.tick>=last.combat){
    const hit=b.effects.find(e=>e.tick>last.tick);
    if(hit){
      play(audio,hit.type==='shot'?'beam':'impact',p,hit.pos);
      last.combat=b.tick+15;
    }
  }
  last.tick=b.tick;last.phase=b.phase;last.finds=b.discoveries.length;last.reason=b.info.reason;
}
